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
   const raw=index.mounted || [...index.nodes];
   const nodes=raw.filter(([,n])=>n&&n.isConnected!==false);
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
   function isScrollable(el){
     return !!el&&el.scrollHeight>el.clientHeight&&/auto|scroll|overlay/.test(getComputedStyle(el).overflowY||'');
   }
   function findConnectedNode(){
     for(const n of index.nodes.values())if(n?.isConnected)return n;
     return null;
   }
   function container(target){
     const seed=target?.isConnected?target:findConnectedNode();
     let p=seed?.parentElement;
     while(p){
       if(isScrollable(p))return p;
       p=p.parentElement;
     }
     if(index.scroller?.isConnected&&isScrollable(index.scroller))return index.scroller;
     const legacy=document.querySelector?.('.thread-scroll-container');
     if(legacy)return legacy;
     const main=document.querySelector?.('main');
     if(main){
       if(isScrollable(main))return main;
       if(main.querySelectorAll){
         for(const el of main.querySelectorAll('*'))if(isScrollable(el))return el;
       }
     }
     return document.scrollingElement||document.documentElement;
   }
   // A turn wrapper can survive while its message bubble is virtualized.
   function anchorFor(id){
     if(typeof id!=='string'||!globalThis.CSS?.escape)return null;
     const key=CSS.escape(id);
     const wrapper=document.querySelector('[data-turn-key="'+key+'"],[data-turn-id="'+key+'"],[data-message-id="'+key+'"]');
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
           let realigned=false;
           for(const delay of delays){
             await wait(delay);
             if(!valid())return false;
             if(!index.nodes.get(id)?.isConnected&&!realigned&&anchorNode?.isConnected){
               const drift=anchorNode.getBoundingClientRect().top-topEdge(el);
               if(Math.abs(drift)>200){
                 el.scrollTo({top:el.scrollTop+drift,behavior:'instant'});
                 realigned=true;
               }
             }
             if(!index.nodes.get(id)?.isConnected&&(delay===delays[0]||delay===delays.at(-1)))scan(dir);
             if(index.nodes.get(id)?.isConnected)break;
           }
         }
         if(!valid()||!index.nodes.get(id)?.isConnected)return false;
         beforeLand();
         const waits=[48,90,120,150];
         for(let attempt=0;attempt<waits.length;attempt++){
           const target=index.nodes.get(id);
           if(!target?.isConnected||container(target)!==el)return false;
           align(el,target);
           await wait(waits[attempt]);
           if(!valid())return false;
           if(!target.isConnected)scan();
           const live=index.nodes.get(id);
           if(!live?.isConnected||container(live)!==el)return false;
           const rect=live.getBoundingClientRect();
           const edge=topEdge(el);
           const bottom=Math.min(globalThis.innerHeight||Infinity,el.getBoundingClientRect?.().bottom??Infinity);
           const max=Number.isFinite(el.scrollHeight)&&Number.isFinite(el.clientHeight)?Math.max(0,el.scrollHeight-el.clientHeight):NaN;
           const atStart=Number.isFinite(max)?(reverse?Math.abs(max+el.scrollTop)<2:Math.abs(el.scrollTop)<2):false;
           const atEnd=Number.isFinite(max)?(reverse?Math.abs(el.scrollTop)<2:Math.abs(el.scrollTop-max)<2):false;
           const visibleTop=rect.top>=edge-3||(atStart&&rect.top>=0&&rect.bottom>edge);
           const visibleBottom=rect.top<bottom-(atEnd?12:48);
           const settled=attempt>0||rect.top<=edge+8||atEnd;
           if(visibleTop&&visibleBottom&&settled){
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
           report('질문 위치를 확인하지 못했습니다. 전체 탐색으로 위치를 갱신해 주세요.');
         }
         if(token===generation)busy=false;
       }
     }
     const saved=el.scrollTop,anchor=[...index.nodes].find(([,n])=>n?.isConnected&&n.getBoundingClientRect().bottom>80);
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
           if(origin?.isConnected)el.scrollBy({top:origin.getBoundingClientRect().top-offset,behavior:'instant'});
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
