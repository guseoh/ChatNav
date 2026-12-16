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
   const nodes=index.mounted || [...index.nodes];
   if(!nodes.length)return index.active;
   let lo=0,hi=nodes.length;
   while(lo<hi){
     const mid=(lo+hi)>>>1;
     if(nodes[mid][1].getBoundingClientRect().top<=threshold)lo=mid+1;
     else hi=mid;
   }
   return nodes[Math.max(0,lo-1)][0];
 }

 function createNavigator(index, {scan, onStart, report, beforeLand, onLand}) {
   let generation=0,busy=false;
   function stop(){generation++;busy=false}
   function container(target=index.nodes.values().next().value){
     let p=target?.parentElement;
     while(p){
       if(p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY))return p;
       p=p.parentElement;
     }
     return document.querySelector('.thread-scroll-container')||document.scrollingElement||document.documentElement;
   }
   // A turn wrapper can survive while its message bubble is virtualized.
   function anchorFor(id){
     if(typeof id!=='string'||!globalThis.CSS?.escape)return null;
     const key=CSS.escape(id);
     const wrapper=document.querySelector('[data-turn-key="'+key+'"],[data-turn-id="'+key+'"],[data-message-id="'+key+'"],[data-message-role="user"][id="'+key+'"]');
     if(wrapper)return wrapper;
     const order=index.rows.find(row=>row.id===id)?.order;
     if(!Number.isSafeInteger(order))return null;
     return document.querySelector('[data-testid="conversation-turn-'+order+'"]');
   }
   async function travel(id){
     stop();const token=generation;
     busy=true;onStart();
     const mounted=index.nodes.get(id);
     const anchorNode=id!=null&&!mounted?.isConnected?anchorFor(id):null;
     const el=container(anchorNode||mounted),reverse=getComputedStyle(el).flexDirection==='column-reverse';
     if(id!=null){
       const start=el.scrollTop;
       const valid=()=>token===generation&&index.path===location.pathname&&el.isConnected;
       const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
       let ok=false;
       try{
         if(!index.nodes.get(id)?.isConnected){
           const hint=anchorNode?el.scrollTop+anchorNode.getBoundingClientRect().top-topEdge(el):index.offsets.get(id);
           if(!Number.isFinite(hint))return false;
           const dir=hint<start?-1:1;
           el.scrollTo({top:hint,behavior:'instant'});
           // Observe remounts via the panel observer, avoiding repeated full scans.
           const delays=typeof MutationObserver==='undefined'?[60,220]:[70,120,150,150,200,220];
           for(const delay of delays){
             await wait(delay);
             if(!valid())return false;
             if(!index.nodes.get(id)?.isConnected&&(delay===delays[0]||delay===delays.at(-1)))scan(dir);
             if(index.nodes.get(id)?.isConnected)break;
           }
         }
         if(!valid()||!index.nodes.get(id)?.isConnected)return false;
         beforeLand();
         for(let attempt=0;attempt<2;attempt++){
           const target=index.nodes.get(id);
           if(!target?.isConnected||container(target)!==el)return false;
           align(el,target);
           await wait(attempt?90:48);
           if(!valid())return false;
           if(!target.isConnected)scan();
           const live=index.nodes.get(id);
           if(!live?.isConnected||container(live)!==el)return false;
           const rect=live.getBoundingClientRect();
           const edge=topEdge(el);
           const bottom=Math.min(globalThis.innerHeight||Infinity,el.getBoundingClientRect?.().bottom??Infinity);
           const atStart=reverse?Math.abs(el.scrollHeight-el.clientHeight+el.scrollTop)<2:Math.abs(el.scrollTop)<2;
           if((rect.top>=edge-3||(atStart&&rect.top>=0&&rect.bottom>edge))&&rect.top<bottom-48&&(attempt||rect.top<=edge+8)){
             ok=true;
             index.offsets.set(id,el.scrollTop);
             onLand();
             return true;
           }
         }
         return false;
       }finally{
         if(valid()&&!ok){
           if(el.scrollTop!==start)el.scrollTo({top:start,behavior:'instant'});
           report('현재 페이지에 질문 위치가 없습니다. 대화에서 해당 질문을 불러온 뒤 다시 선택해 주세요.');
         }
         if(token===generation)busy=false;
       }
     }
     const saved=el.scrollTop,anchor=[...index.nodes].find(([,n])=>n.getBoundingClientRect().bottom>80);
     const offset=anchor?.[1].getBoundingClientRect().top;
     const cancelled=()=>token!==generation||index.path!==location.pathname||!el.isConnected;
     const wait=ms=>new Promise(r=>setTimeout(r,ms));
     const read=d=>{scan(d);report('전체 질문 탐색 중 · '+index.rows.length+'개')};
     const run=dir=>walk({el,reverse,read,stop:cancelled,wait,dir,hit:()=>false});
     let finished=false;
     try{
       const top=await run(-1);
       if(!cancelled()&&top==='edge')finished=(await run(1))==='edge';
     }finally{
       if(!cancelled()){
         el.scrollTo({top:saved,behavior:'instant'});
         await wait(160);
         if(!cancelled()){
           scan();
           const origin=anchor&&index.nodes.get(anchor[0]);
           if(origin)el.scrollBy({top:origin.getBoundingClientRect().top-offset,behavior:'instant'});
           report(finished?'탐색 종료 · '+index.rows.length+'개 확인':'탐색 시간 초과 · 일부 질문만 확인');
         }
       }
       if(token===generation)busy=false;
     }
   }
   function topEdge(sc){
     return Math.max(80,(sc===globalThis.document?.scrollingElement?0:sc.getBoundingClientRect?.().top||0)+16);
   }
   function align(sc,target){
     const delta=target.getBoundingClientRect().top-topEdge(sc);
     if(Math.abs(delta)>1)sc.scrollBy({top:delta,behavior:'instant'});
   }
   return {stop,container,travel,get busy(){return busy}};
 }
 return {logical,combine,walk,trackPosition,createNavigator};
})();
if(typeof module!=='undefined')module.exports=ChatNavTravel;
