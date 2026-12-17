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
   const sc=index.scroller;
   if(sc&&Number.isFinite(sc.scrollHeight)&&Number.isFinite(sc.clientHeight)&&sc.scrollHeight>sc.clientHeight+2){
     const reverse=typeof getComputedStyle==='function'&&sc.isConnected&&getComputedStyle(sc).flexDirection==='column-reverse';
     const max=Math.max(0,sc.scrollHeight-sc.clientHeight);
     const atEnd=reverse?Math.abs(sc.scrollTop)<4:Math.abs(sc.scrollTop-max)<4;
     if(atEnd){
       const last=nodes[nodes.length-1];
       const rect=last[1].getBoundingClientRect();
       const bottom=Math.min(globalThis.innerHeight||Infinity,sc.getBoundingClientRect?.().bottom??Infinity);
       if(rect.top>=0&&rect.top<bottom-12)return last[0];
     }
   }
   let lo=0,hi=nodes.length;
   while(lo<hi){
     const mid=(lo+hi)>>>1;
     if(nodes[mid][1].getBoundingClientRect().top<=threshold)lo=mid+1;
     else hi=mid;
   }
   return nodes[Math.max(0,lo-1)][0];
 }

 function createNavigator(index, {scan, onStart, report, beforeLand, onLand, loadAll}) {
   let generation=0,busy=false;
   function stop(){generation++;busy=false}
   function scrollRange(el){
     if(!el||!Number.isFinite(el.scrollHeight)||!Number.isFinite(el.clientHeight))return 0;
     return el.scrollHeight-el.clientHeight;
   }
   function isScrollable(el){
     return scrollRange(el)>0&&/auto|scroll|overlay/.test(getComputedStyle(el).overflowY||'');
   }
   function findConnectedNode(){
     for(const n of index.nodes.values())if(n?.isConnected)return n;
     return null;
   }
   function pickBestScrollable(list){
     let best=null,bestRange=0;
     for(const el of list){
       if(!isScrollable(el))continue;
       const r=scrollRange(el);
       if(r>bestRange){best=el;bestRange=r}
     }
     return best;
   }
   function container(target){
     const seed=target?.isConnected?target:findConnectedNode();
     const ancestors=[];
     let p=seed?.parentElement;
     while(p){
       if(isScrollable(p))ancestors.push(p);
       p=p.parentElement;
     }
     if(ancestors.length){
       const best=pickBestScrollable(ancestors);
       if(best)return best;
     }
     if(index.scroller?.isConnected&&isScrollable(index.scroller))return index.scroller;
     const legacy=document.querySelector?.('.thread-scroll-container');
     if(legacy)return legacy;
     const main=document.querySelector?.('main');
     if(main){
       const candidates=[];
       if(isScrollable(main))candidates.push(main);
       if(main.querySelectorAll){
         for(const el of main.querySelectorAll('*'))if(isScrollable(el))candidates.push(el);
       }
       const best=pickBestScrollable(candidates);
       if(best)return best;
     }
     return document.scrollingElement||document.documentElement;
   }
   // A turn wrapper can survive while its message bubble is virtualized.
   function anchorFor(id){
     if(typeof id!=='string'||!globalThis.CSS?.escape)return null;
     const key=CSS.escape(id);
     const wrapper=document.querySelector('[data-message-id="'+key+'"],[data-turn-key="'+key+'"],[data-turn-id="'+key+'"]');
     if(wrapper)return wrapper;
     const order=index.rows.find(row=>row.id===id)?.order;
     if(!Number.isSafeInteger(order))return null;
     return document.querySelector('[data-testid="conversation-turn-'+order+'"]');
   }
   function mountedBounds(){
     const pos=new Map(index.rows.map((r,i)=>[r.id,i]));
     let first=Infinity,last=-1,firstNode=null,lastNode=null;
     const record=(nid,n)=>{
       if(!n?.isConnected)return;
       const i=pos.get(nid);
       if(i==null)return;
       if(i<first){first=i;firstNode=n}
       if(i>last){last=i;lastNode=n}
     };
     for(const [nid,n] of index.nodes)record(nid,n);
     if(typeof document!=='undefined'&&document.querySelectorAll){
       for(const w of document.querySelectorAll('[data-turn-key],[data-turn-id]')){
         const k=w.getAttribute('data-turn-key')||w.getAttribute('data-turn-id');
         if(k&&pos.has(k))record(k,w);
       }
     }
     return {first,last,firstNode,lastNode};
   }
   function turnBox(node){
     if(!node?.isConnected)return null;
     const wrap=node.closest?.('[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"]')||node;
     return wrap.getBoundingClientRect?.()||null;
   }
   function stepDeltaFor(dir,el,bounds,allowTurnSkip,stepScale){
     const ch=el.clientHeight||600;
     const edge=topEdge(el);
     const elBottom=Math.min(globalThis.innerHeight||Infinity,el.getBoundingClientRect?.().bottom??ch);
     const base=Math.max(120,Math.round(ch*stepScale));
     if(allowTurnSkip){
       if(dir>0&&bounds.lastNode){
         const box=turnBox(bounds.lastNode);
         if(box&&Number.isFinite(box.bottom)&&box.bottom>elBottom){
           // Keep bottom of current turn in view so the adjacent turn mounts without overshooting.
           return Math.max(base,Math.round(box.bottom-elBottom+ch*0.25));
         }
       }else if(dir<0&&bounds.firstNode){
         const box=turnBox(bounds.firstNode);
         if(box&&Number.isFinite(box.top)&&box.top<edge){
           // Keep top of current turn in view so the preceding turn mounts without overshooting.
           return -Math.max(base,Math.round(edge-box.top+ch*0.25));
         }
       }
     }
     return dir*base;
   }
   async function seekToRow(id,el,reverse,valid,wait,diag){
     const targetIdx=index.rows.findIndex(r=>r.id===id);
     if(diag){diag.targetIdx=targetIdx;diag.rows=index.rows.length;diag.steps=0}
     if(targetIdx<0)return false;
     const initMax=Math.max(0,(el.scrollHeight||0)-(el.clientHeight||0));
     if(initMax<=0)return false;
     let bounds=mountedBounds();
     let dir=bounds.last<0?0:(targetIdx<bounds.first?-1:targetIdx>bounds.last?1:0);
     const farAway=bounds.last<0||(dir<0&&bounds.first-targetIdx>=3)||(dir>0&&targetIdx-bounds.last>=3);
     if(farAway&&index.rows.length>1){
       const est=Math.round((initMax*targetIdx)/(index.rows.length-1));
       el.scrollTo({top:reverse?est-initMax:est,behavior:'instant'});
       await wait(targetIdx===0||targetIdx===index.rows.length-1?220:160);
       if(!valid())return false;
       scan();
       if(index.nodes.get(id)?.isConnected)return true;
       bounds=mountedBounds();
       dir=bounds.last<0?0:(targetIdx<bounds.first?-1:targetIdx>bounds.last?1:0);
     }
     if(!dir)dir=targetIdx<(index.rows.length/2)?-1:1;
     let prevDir=0,flips=0,stuck=0,edgeReversals=0,anchorTries=0;
     let lastY=NaN,lastBoundsKey='',noProgress=0;
     for(let step=0;step<200&&valid();step++){
       if(diag)diag.steps=step+1;
       const a=anchorFor(id);
       if(a?.isConnected&&!index.nodes.get(id)?.isConnected&&anchorTries<2){
         anchorTries++;
         const hint=el.scrollTop+a.getBoundingClientRect().top-topEdge(el);
         el.scrollTo({top:hint,behavior:'instant'});
         await wait(160);
         if(!valid())return false;
         scan(dir);
         if(index.nodes.get(id)?.isConnected)return true;
       }
       const {max:curMax,y}=logical(el,reverse);
       bounds=mountedBounds();
       if(diag)diag.bounds=[bounds.first,bounds.last];
       const boundsKey=bounds.first+':'+bounds.last;
       if(Number.isFinite(lastY)&&Math.abs(y-lastY)<4&&boundsKey===lastBoundsKey){
         if(++noProgress>=5)break;
       }else{
         noProgress=0;
       }
       lastY=y;lastBoundsKey=boundsKey;
       let curDir=0;
       if(bounds.last>=0){
         if(targetIdx<bounds.first)curDir=-1;
         else if(targetIdx>bounds.last)curDir=1;
       }
       if(curDir){
         const gapNow=curDir<0?bounds.first-targetIdx:targetIdx-bounds.last;
         if(gapNow>=3)flips=0;
         else if(prevDir&&curDir!==prevDir)flips++;
         prevDir=curDir;
         dir=curDir;
       }
       const goal=dir<0?0:curMax;
       if(Math.abs(y-goal)<2){
         if(++stuck>=4){
           if(edgeReversals<1){
             edgeReversals++;
             flips=Math.max(flips,1);
             dir=-dir;
             prevDir=dir;
             stuck=0;
           }else{
             break;
           }
         }else{
           await wait(180);
           if(!valid())return false;
           scan(dir);
           if(index.nodes.get(id)?.isConnected)return true;
           continue;
         }
       }else{
         stuck=0;
       }
       // Keep turn-boundary skipping active whenever >=2 turns away so 100,000px threads
       // never crawl at tiny steps; only shrink step size when flipping right next to target.
       const gap=bounds.last<0?Infinity:(dir<0?bounds.first-targetIdx:targetIdx-bounds.last);
       const allowTurnSkip=gap>=2||flips===0;
       const stepScale=gap>=2?0.9:(flips===0?0.85:(flips===1?0.55:0.35));
       const boost=noProgress>0?noProgress+1:1;
       const rawDelta=stepDeltaFor(dir,el,bounds,allowTurnSkip,stepScale)*boost;
       const clamped=dir>0?Math.min(goal-y,rawDelta):Math.max(goal-y,rawDelta);
       const next=y+clamped;
       const moved=Math.abs(next-y);
       el.scrollTo({top:reverse?next-curMax:next,behavior:'instant'});
       await wait(moved>(el.clientHeight||600)*1.5?160:75);
       if(!valid())return false;
       scan(dir);
       if(index.nodes.get(id)?.isConnected)return true;
     }
     return !!index.nodes.get(id)?.isConnected;
   }
   async function travel(id){
     stop();const token=generation;
     busy=true;onStart();
     const mounted=index.nodes.get(id);
     const anchorNode=id!=null&&!mounted?.isConnected?anchorFor(id):null;
     let el=container(anchorNode||mounted);
     let reverse=getComputedStyle(el).flexDirection==='column-reverse';
     if(id!=null){
       const start=el.scrollTop;
       const valid=()=>token===generation&&index.path===location.pathname&&el.isConnected;
       const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
       let ok=false,reason='unknown';
       const diag={};
       try{
         if(!index.nodes.get(id)?.isConnected){
           const fromAnchor=!!anchorNode;
           let cachedHint=index.offsets.get(id);
           const savedH=index.offsetHeights?.get(id);
           if(!fromAnchor&&Number.isFinite(cachedHint)&&Number.isFinite(savedH)&&savedH>0&&Number.isFinite(el.scrollHeight)&&el.scrollHeight>0){
             const ratioDiff=Math.abs(el.scrollHeight-savedH)/savedH;
             if(ratioDiff>0.25){index.offsets.delete(id);index.offsetHeights.delete(id);cachedHint=undefined}
           }
           const hint=fromAnchor?el.scrollTop+anchorNode.getBoundingClientRect().top-topEdge(el):cachedHint;
           if(Number.isFinite(hint)){
             const dir=hint<start?-1:1;
             el.scrollTo({top:hint,behavior:'instant'});
             const delays=fromAnchor?(typeof MutationObserver==='undefined'?[60,220]:[70,120,150,180]):(typeof MutationObserver==='undefined'?[60,220]:[90,160]);
             let realigned=false;
             for(const delay of delays){
               await wait(delay);
               if(!valid()){reason='cancelled';return false}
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
             if(!fromAnchor&&!index.nodes.get(id)?.isConnected){index.offsets.delete(id);index.offsetHeights?.delete(id)}
           }
           if(valid()&&!index.nodes.get(id)?.isConnected){
             const found=await seekToRow(id,el,reverse,valid,wait,diag);
             if(!found){reason='not-mounted';return false}
           }
         }
         const initialTarget=index.nodes.get(id);
         if(!valid()||!initialTarget?.isConnected){reason='not-connected';return false}
         const resolved=container(initialTarget);
         if(resolved&&resolved.isConnected&&resolved!==el){
           el=resolved;
           reverse=getComputedStyle(el).flexDirection==='column-reverse';
         }
         beforeLand();
         const waits=[60,110,150,180,200,220,240];
         let stableCount=0;
         for(let attempt=0;attempt<waits.length;attempt++){
           const target=index.nodes.get(id);
           if(!target?.isConnected){reason='unmounted-mid-land';return false}
           const beforeRectTop=target.getBoundingClientRect().top;
           align(el,target);
           if(attempt===1&&Math.abs(target.getBoundingClientRect().top-beforeRectTop)<1&&
             Math.abs(beforeRectTop-topEdge(el))>24&&typeof target.scrollIntoView==='function'){
             target.scrollIntoView({behavior:'instant',block:'start'});
             align(el,target);
           }
           await wait(waits[attempt]);
           if(!valid()){reason='cancelled';return false}
           if(!target.isConnected)scan();
           const live=index.nodes.get(id);
           if(!live?.isConnected){reason='unmounted-after-wait';return false}
           const rect=live.getBoundingClientRect();
           const edge=topEdge(el);
           const bottom=Math.min(globalThis.innerHeight||Infinity,el.getBoundingClientRect?.().bottom??Infinity);
           const max=Number.isFinite(el.scrollHeight)&&Number.isFinite(el.clientHeight)?Math.max(0,el.scrollHeight-el.clientHeight):NaN;
           const atStart=Number.isFinite(max)?(reverse?Math.abs(max+el.scrollTop)<2:Math.abs(el.scrollTop)<2):false;
           const atEnd=Number.isFinite(max)?(reverse?Math.abs(el.scrollTop)<2:Math.abs(el.scrollTop-max)<2):false;
           const aligned=Math.abs(rect.top-edge)<=12;
           const clampedOk=(atStart&&rect.top>=0&&rect.bottom>edge&&rect.top<bottom-12)||
             (atEnd&&rect.top>=edge-3&&rect.top<bottom-12);
           if(aligned||clampedOk){
             if(++stableCount>=2){
               ok=true;
               index.offsets.set(id,el.scrollTop);
               index.offsetHeights?.set(id,el.scrollHeight);
               onLand(id);
               return true;
             }
           }else{
             stableCount=0;
           }
           const visibleFallback=attempt===waits.length-1&&rect.top>=0&&rect.top<bottom-24;
           if(visibleFallback){
             ok=true;
             index.offsets.set(id,el.scrollTop);
             index.offsetHeights?.set(id,el.scrollHeight);
             onLand(id);
             return true;
           }
           reason='off-target(top='+Math.round(rect.top)+',edge='+Math.round(edge)+',bottom='+Math.round(bottom)+')';
         }
         return false;
       }finally{
         const failed=valid()&&!ok;
         if(failed){
           index.offsets.delete(id);
           index.offsetHeights?.delete(id);
           if(el.scrollTop!==start)el.scrollTo({top:start,behavior:'instant'});
           if(typeof console!=='undefined'&&console.warn)console.warn('[ChatNav] jump failed:',reason,{id,scrollTop:el.scrollTop,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,...diag});
           report('질문 위치를 확인하지 못했습니다. 전체 탐색으로 위치를 갱신해 주세요.');
         }
         if(token===generation)busy=false;
         if(failed&&typeof setTimeout==='function'){
           setTimeout(()=>{if(token===generation&&index.path===location.pathname&&el.isConnected)scan()},180);
         }
       }
     }
     const cancelled=()=>token!==generation||index.path!==location.pathname||!el.isConnected;
     if(typeof loadAll==='function'){
       report('전체 질문 불러오는 중…');
       try{
         const fetched=await loadAll();
         if(cancelled())return;
         if(fetched?.length){
           report('전체 확인 · '+index.rows.length+'개 (스크롤 없음)');
           if(token===generation)busy=false;
           return;
         }
       }catch{}
     }
     const saved=el.scrollTop,anchor=[...index.nodes].find(([,n])=>n?.isConnected&&n.getBoundingClientRect().bottom>80);
     const offset=anchor?.[1].getBoundingClientRect().top;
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
