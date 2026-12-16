const ChatNavTravel=(()=>{
 function logical(el,reverse){
   const max=Math.max(0,el.scrollHeight-el.clientHeight);
   return {max,y:Math.max(0,Math.min(max,reverse?max+el.scrollTop:el.scrollTop))};
 }
 function combine(rows,newRows,direction){
   return ChatNavAdapter.merge(rows,newRows,direction);
 }
 async function walk({el,reverse,read,stop,wait,dir,hit,edge=false,limit=800}){
   let stable=0;
   for(let i=0;i<limit&&!stop();i++){
     read(dir);
     if(hit())return 'found';
     const {max,y}=logical(el,reverse);
     const target=dir<0?0:max;
     if(Math.abs(y-target)<2){
       if(++stable>=6)return 'edge';
       await wait(180);continue;
     }
     stable=0;
     const next=edge?target:y+dir*Math.min(Math.abs(target-y),Math.max(100,el.clientHeight*.76));
     el.scrollTo({top:reverse?next-max:next,behavior:'instant'});
     await wait(edge?180:80);
   }
   return 'stopped';
 }

 function trackPosition(index, threshold=115) {
   let active;
   for (const row of index.rows) {
     const node=index.nodes.get(row.id);
     if (!node) continue;
     if (active===undefined || node.getBoundingClientRect().top<=threshold) active=row.id;
   }
   return active ?? index.active;
 }

 function createNavigator(index, {scan, onStart, report, beforeLand, onLand}) {
   let generation=0,busy=false;
   function stop(){generation++;busy=false}
   function container(){
     let p=index.nodes.values().next().value?.parentElement;
     while(p){
       if(p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY))return p;
       p=p.parentElement;
     }
     return document.querySelector('.thread-scroll-container')||document.scrollingElement||document.documentElement;
   }
   async function travel(id){
     stop();const token=generation;
     busy=true;onStart();
     const el=container(),reverse=getComputedStyle(el).flexDirection==='column-reverse';
     const saved=el.scrollTop,anchor=[...index.nodes].find(([,n])=>n.getBoundingClientRect().bottom>80);
     const offset=anchor?.[1].getBoundingClientRect().top;
     const cancelled=()=>token!==generation||index.path!==location.pathname||!el.isConnected;
     const wait=ms=>new Promise(r=>setTimeout(r,ms));
     const read=d=>{scan(d);report(id?'질문을 찾는 중…':'전체 질문 탐색 중 · '+index.rows.length+'개');};
     const hit=()=>id!=null&&index.nodes.get(id)?.isConnected;
     const run=(dir,edge=false)=>walk({el,reverse,read,stop:cancelled,wait,dir,hit,edge});
     const idx=k=>index.rows.findIndex(x=>x.id===k);
     let found=false,finished=false;
     try{
       if(id!=null){
         const dir=idx(id)<idx(index.nodes.keys().next().value)?-1:1;
         // Coordinates are hints. Only a remounted matching ID completes the jump.
         const hint=index.offsets.get(id);
         if(Number.isFinite(hint)){
           el.scrollTo({top:hint,behavior:'instant'});
           for(const delay of [50,100,180]){
             await wait(delay);
             if(cancelled())return;
             read(dir);
             if(hit()){found=true;land(id);return}
           }
         }
         const end=idx(id)===0||idx(id)===index.rows.length-1;
         await run(dir,end);
         if(!cancelled()&&!hit())await run(-dir);
         if(!cancelled()&&hit()){found=true;land(id);return}
       }else{
         const top=await run(-1);
         if(!cancelled()&&top==='edge')finished=(await run(1))==='edge';
       }
     }finally{
       if(!cancelled()&&!found){
         el.scrollTo({top:saved,behavior:'instant'});
         await wait(160);
         if(!cancelled()){
           scan();
           const origin=anchor&&index.nodes.get(anchor[0]);
           if(origin)el.scrollBy({top:origin.getBoundingClientRect().top-offset,behavior:'instant'});
           report(id?'질문 위치를 확인하지 못했습니다. 다시 선택해 주세요.':finished?'탐색 종료 · '+index.rows.length+'개 확인':'탐색 시간 초과 · 일부 질문만 확인');
         }
       }
       if(token===generation)busy=false;
     }
   }
   function land(id){
     const el=index.nodes.get(id);
     beforeLand();
     el.scrollIntoView({block:'start',behavior:'instant'});
     let sc=el.parentElement;
     while(sc&&!(sc.scrollHeight>sc.clientHeight&&/auto|scroll/.test(getComputedStyle(sc).overflowY)))sc=sc.parentElement;
     const delta=el.getBoundingClientRect().top-Math.max(80,(sc?.getBoundingClientRect().top||0)+16);
     (sc||window).scrollBy({top:delta,behavior:'instant'});
     onLand();
   }

   return {stop, container, travel, land, get busy(){return busy}};
 }
 return {logical,combine,walk,trackPosition,createNavigator};
})();
if(typeof module!=='undefined')module.exports=ChatNavTravel;
