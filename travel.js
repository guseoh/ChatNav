const ChatNavTravel=(()=>{
 function logical(el,reverse){
   const max=Math.max(0,el.scrollHeight-el.clientHeight);
   return {max,y:Math.max(0,Math.min(max,reverse?max+el.scrollTop:el.scrollTop))};
 }
 function combine(rows,newRows,direction){
   return ChatNavAdapter.merge(rows,newRows,direction);
 }
 // seen() (optional) lists the row indexes mounted now. While each read still touches the rows
 // read before it, no question can have been skipped, so the step grows; when a read jumps past
 // them, the walk backs off half a step and shrinks the step back toward the safe minimum.
 async function walk({el,reverse,read,stop,wait,dir,hit,edge=false,limit=800,seen,complete=false}){
   let stable=0;
   const ch=el?.clientHeight||0,minStep=Math.max(100,ch*.76),maxStep=Math.max(minStep,ch*4);
   let step=minStep,last=null,lastMove=0;
   for(let i=0;i<limit&&!stop();i++){
     read(dir);
     if(hit())return 'found';
     const {max,y}=logical(el,reverse);
     if(typeof seen==='function'&&!edge){
       const now=seen();
       if(now.length){
         const lo=Math.min(...now),hi=Math.max(...now),slack=complete?1:0;
         const joined=!last||(dir>0?lo<=last.hi+slack:hi>=last.lo-slack);
         if(!joined&&step>minStep&&lastMove>1){
           step=Math.max(minStep,step/2);
           lastMove/=2;
           const back=Math.max(0,Math.min(max,y-dir*lastMove));
           el.scrollTo({top:reverse?back-max:back,behavior:'instant'});
           await wait(80);continue;
         }
         if(joined&&last)step=Math.min(maxStep,step*1.5);
         last={lo,hi};
       }
     }
     const target=dir<0?0:max;
     if(Math.abs(y-target)<2){
       if(++stable>=4)return 'edge';
       await wait(180);continue;
     }
     stable=0;
     const next=edge?target:y+dir*Math.min(Math.abs(target-y),step);
     lastMove=Math.abs(next-y);
     el.scrollTo({top:reverse?next-max:next,behavior:'instant'});
     await wait(edge?180:80);
   }
   return 'stopped';
 }

 function trackPosition(index, threshold=115) {
   const raw=index.mounted || [...index.nodes];
   // Runs on every scrolled frame: copy the list only when something in it is gone.
   let gone=false;
   for(let i=0;i<raw.length&&!gone;i++){const n=raw[i][1];gone=!n||n.isConnected===false}
   const nodes=gone?raw.filter(([,n])=>n&&n.isConnected!==false):raw;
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

 // After a programmatic landing the browser still delivers trailing scroll events.
 // Those must not clear the highlight; explicit user input releases it at once.
 function createActiveLock({grace=400,now=()=>globalThis.performance?.now?.()??Date.now()}={}){
   let id,at=-Infinity;
   return {
     get id(){return id},
     land(next){if(next!=null){id=next;at=now()}},
     onScroll(){if(now()-at>=grace){id=undefined}},
     release(){id=undefined;at=-Infinity}
   };
 }

 const anchorAttrs=['data-message-id','data-turn-id','data-turn-key','data-testid'];
 const anchorSelector='[data-message-id],[data-turn-id],[data-turn-key],[data-testid^="conversation-turn-"]';
 const viewTop=el=>el===globalThis.document?.scrollingElement?0:el.getBoundingClientRect?.().top||0;
 // Where the view is, as "this far into that turn" plus the distance from the end. Older turns load
 // above and answers render late, so pixels counted from the top go stale.
 function capture(el){
   const point={y:el.scrollTop,fromEnd:el.scrollHeight-el.scrollTop};
   if(!globalThis.CSS?.escape||!el.querySelectorAll)return point;
   const line=viewTop(el)+80;
   let hit;
   for(const n of el.querySelectorAll(anchorSelector)){
     const r=n.getBoundingClientRect();
     if(!r.height)continue;
     if(r.top>line){hit??=n;break}
     if(r.bottom>line)hit=n;
   }
   const attr=hit&&anchorAttrs.find(a=>hit.getAttribute(a));
   if(attr){
     point.key=hit.getAttribute(attr);
     point.selector='['+attr+'="'+CSS.escape(point.key)+'"]';
     point.offset=hit.getBoundingClientRect().top-viewTop(el);
   }
   return point;
 }

 function createNavigator(index, {scan, onStart, report, beforeLand, onLand, loadAll, onFail}) {
   let generation=0,busy=false,holding=0;
   const turnSelector='[data-testid^="conversation-turn-"]';
   function stop(){generation++;busy=false}
   function release(){holding++}
   const canonical=id=>typeof index.canonical==='function'?index.canonical(id):id;
   const nodeOf=id=>typeof index.resolveNode==='function'?index.resolveNode(id):index.nodes.get(id);
   const mountedNow=id=>!!nodeOf(id)?.isConnected;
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
   const holdsTurns=el=>typeof el?.querySelector==='function'&&!!el.querySelector(turnSelector+',article');
   // The ancestor walk reads computed style on every level, which forces a style recalc after each
   // DOM change. Reuse the last answer while it still scrolls and still holds the seed.
   let lastScroller=null;
   function container(target){
     const seed=target?.isConnected?target:findConnectedNode();
     if(seed&&lastScroller?.isConnected&&typeof lastScroller.contains==='function'&&lastScroller.contains(seed)&&isScrollable(lastScroller))return lastScroller;
     const found=findContainer(seed);
     if(seed&&found&&typeof found.contains==='function'&&found.contains(seed))lastScroller=found;
     return found;
   }
   function findContainer(seed){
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
     // The conversation left behind keeps its scroller, hidden, ahead of the current one.
     if(legacy&&legacy.checkVisibility?.()!==false)return legacy;
     const main=document.querySelector?.('main');
     if(main){
       const candidates=[];
       if(isScrollable(main))candidates.push(main);
       if(main.querySelectorAll){
         for(const el of main.querySelectorAll('*'))if(isScrollable(el))candidates.push(el);
       }
       // A side list can scroll further than the thread; prefer the scroller that holds turns.
       const best=pickBestScrollable(candidates.filter(holdsTurns))||pickBestScrollable(candidates);
       if(best)return best;
     }
     return document.scrollingElement||document.documentElement;
   }
   // A turn wrapper can survive while its message bubble is virtualized.
   // API rows carry no conversation-turn number until they mount. User and assistant turns
   // alternate, so when the nearest numbered rows on both sides are exactly two apart per row,
   // the missing number is implied.
   function orderOf(i){
     const rows=index.rows,own=rows[i]?.order;
     if(Number.isSafeInteger(own))return own;
     let lo=-1,hi=-1;
     for(let j=i-1;j>=0;j--)if(Number.isSafeInteger(rows[j].order)){lo=j;break}
     for(let j=i+1;j<rows.length;j++)if(Number.isSafeInteger(rows[j].order)){hi=j;break}
     if(lo<0||hi<0)return undefined;
     const step=(rows[hi].order-rows[lo].order)/(hi-lo);
     return step===2?rows[lo].order+2*(i-lo):undefined;
   }
   // A weaker guess for the search only: extrapolate by two per question from the nearest numbered
   // row, preferring a side whose two nearest numbered rows confirm that step. A wrong guess just
   // lands near other questions, which the search then reads.
   function guessAnchor(t){
     const rows=index.rows;
     if(typeof document==='undefined'||typeof document.querySelector!=='function')return null;
     const known=[];
     for(let j=t-1;j>=0&&known.length<2;j--)if(Number.isSafeInteger(rows[j].order))known.push(j);
     let guess;
     if(known.length===2&&rows[known[0]].order-rows[known[1]].order===2*(known[0]-known[1]))guess=rows[known[0]].order+2*(t-known[0]);
     if(guess===undefined){
       known.length=0;
       for(let j=t+1;j<rows.length&&known.length<2;j++)if(Number.isSafeInteger(rows[j].order))known.push(j);
       if(known.length===2&&rows[known[1]].order-rows[known[0]].order===2*(known[1]-known[0]))guess=rows[known[0]].order-2*(known[0]-t);
     }
     if(guess===undefined){
       const below=rows.findIndex((r,j)=>j>t&&Number.isSafeInteger(r.order));
       let above=-1;for(let j=t-1;j>=0;j--)if(Number.isSafeInteger(rows[j].order)){above=j;break}
       if(above>=0)guess=rows[above].order+2*(t-above);
       else if(below>=0)guess=rows[below].order-2*(below-t);
     }
     if(!Number.isSafeInteger(guess)||guess<0)return null;
     return document.querySelector('[data-testid="conversation-turn-'+guess+'"]');
   }
   function anchorFor(id){
     if(typeof id!=='string'||!globalThis.CSS?.escape)return null;
     const keys=(typeof index.aliasesOf==='function'?index.aliasesOf(id):[id]).filter(k=>typeof k==='string'&&k);
     const selector=keys.map(k=>{const key=CSS.escape(k);return '[data-message-id="'+key+'"],[data-turn-key="'+key+'"],[data-turn-id="'+key+'"]'}).join(',');
     const wrapper=selector&&document.querySelector(selector);
     if(wrapper)return wrapper;
     const order=orderOf(index.rows.findIndex(row=>row.id===id));
     if(!Number.isSafeInteger(order))return null;
     return document.querySelector('[data-testid="conversation-turn-'+order+'"]');
   }
   let places,placesFor;
   function positions(){
     if(placesFor!==index.rows||places.size!==index.rows.length){placesFor=index.rows;places=new Map(index.rows.map((r,i)=>[r.id,i]))}
     return places;
   }
   function mountedBounds(){
     const pos=positions();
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
         const c=k&&canonical(k);
         if(c&&pos.has(c))record(c,w);
       }
     }
     return {first,last,firstNode,lastNode};
   }
   const keyOf=b=>b.first+':'+b.last;
   function turnBox(node){
     if(!node?.isConnected)return null;
     const wrap=node.closest?.('[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"]')||node;
     return wrap.getBoundingClientRect?.()||null;
   }
   function viewBottom(el){
     return Math.min(globalThis.innerHeight||Infinity,el.getBoundingClientRect?.().bottom??Infinity);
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
   // Poll briefly after a scroll: continue as soon as the target or another user turn mounts,
   // but give heavy renders up to maxMs so the next step does not overshoot.
   async function settle(id,dir,valid,wait,maxMs,beforeKey){
     for(let waited=0;waited<maxMs;){
       await wait(35);waited+=35;
       if(!valid())return 'cancelled';
       scan(dir);
       if(mountedNow(id))return 'found';
       if(keyOf(mountedBounds())!==beforeKey)return 'changed';
     }
     return 'timeout';
   }
   // After a jump, wait only until the target mounts instead of a fixed delay.
   async function mountWithin(id,dir,valid,wait,maxMs){
     for(let waited=0;waited<maxMs;){
       const step=waited<64?16:32;
       await wait(step);waited+=step;
       if(!valid())return 'cancelled';
       if(mountedNow(id))return 'found';
       if(waited===48||waited%128===0){scan(dir);if(mountedNow(id))return 'found'}
     }
     scan(dir);
     return mountedNow(id)?'found':'timeout';
   }
   // Which way is the target, judged from the conversation-turn numbers on screen?
   function turnDirection(targetIdx,el){
     const rows=index.rows;
     const own=orderOf(targetIdx);
     let lo=-Infinity,hi=Infinity;
     if(Number.isSafeInteger(own)){lo=hi=own}
     else{
       // Turn numbers rise by at least one per question, which narrows the range.
       for(let i=targetIdx-1;i>=0;i--)if(Number.isSafeInteger(rows[i].order)){lo=rows[i].order+(targetIdx-i);break}
       for(let i=targetIdx+1;i<rows.length;i++)if(Number.isSafeInteger(rows[i].order)){hi=rows[i].order-(i-targetIdx);break}
     }
     if(lo===-Infinity&&hi===Infinity)return 0;
     if(typeof document==='undefined'||typeof document.querySelectorAll!=='function')return 0;
     const bottom=viewBottom(el);
     let min=Infinity,max=-Infinity;
     for(const w of document.querySelectorAll(turnSelector)){
       const m=/^conversation-turn-(\d+)$/.exec(w.getAttribute?.('data-testid')||'');
       if(!m)continue;
       const r=w.getBoundingClientRect?.();
       if(r&&(r.bottom<0||r.top>bottom))continue;
       const n=Number(m[1]);
       if(n<min)min=n;
       if(n>max)max=n;
     }
     if(min===Infinity)return 0;
     if(Number.isSafeInteger(own))return own<min?-1:own>max?1:0;
     if(max<lo)return 1;
     if(min>hi)return -1;
     return 0;
   }
   // No indexed question is mounted (e.g. landed inside a long answer): look a little up, then down.
   async function probe(id,el,reverse,valid,wait){
     const ch=el.clientHeight||600;
     for(const delta of [-ch*0.9,ch*1.8]){
       const {max,y}=logical(el,reverse);
       const next=Math.max(0,Math.min(max,y+delta));
       if(Math.abs(next-y)<2)continue;
       const before=keyOf(mountedBounds());
       el.scrollTo({top:reverse?next-max:next,behavior:'instant'});
       const r=await settle(id,delta<0?-1:1,valid,wait,280,before);
       if(r==='cancelled'||r==='found')return r;
       if(mountedBounds().last>=0)return 'bounds';
     }
     return 'none';
   }
   // Where should row t sit? Use its own cached offset if any, else interpolate between the nearest
   // rows whose offsets are known (rescaled to the current height), falling back to list position.
   function offsetAt(i,H){
     const id=index.rows[i]?.id,o=index.offsets.get(id);
     if(!Number.isFinite(o))return NaN;
     const h=index.offsetHeights?.get(id);
     return Number.isFinite(h)&&h>0?o*H/h:o;
   }
   function estimateFor(t,el,reverse){
     const H=el.scrollHeight||0,max=Math.max(0,H-(el.clientHeight||0)),n=index.rows.length;
     const clamp=y=>Math.max(0,Math.min(max,Math.round(y)));
     const own=reverse?NaN:offsetAt(t,H);
     if(Number.isFinite(own))return clamp(own);
     if(n<2)return 0;
     if(reverse)return clamp((max*t)/(n-1));
     let lo={i:0,y:0},hi={i:n,y:max};
     for(let i=t-1;i>=0;i--){const y=offsetAt(i,H);if(Number.isFinite(y)){lo={i,y};break}}
     for(let i=t+1;i<n;i++){const y=offsetAt(i,H);if(Number.isFinite(y)){hi={i,y};break}}
     if(t<=lo.i)return clamp(lo.y);
     // Interpolating can land inside a long answer where no question is mounted and only a slow
     // probe helps. A nearby earlier question is safer: each step from it skips one whole turn.
     if(t-lo.i<=3)return clamp(lo.y);
     if(hi.y<=lo.y)return clamp(lo.y);
     return clamp(lo.y+(hi.y-lo.y)*(t-lo.i)/(hi.i-lo.i));
   }
   // Nothing is mounted where we stand: the scroll edges and known neighbour offsets still say which way.
   function knownSide(t,el,reverse){
     const {max,y}=logical(el,reverse);
     if(max>0&&y>=max-2)return -1;
     if(y<=2)return 1;
     if(reverse)return 0;
     const H=el.scrollHeight||0;
     for(let i=t-1;i>=0;i--){const v=offsetAt(i,H);if(Number.isFinite(v)){if(y<v-2)return 1;break}}
     for(let i=t+1;i<index.rows.length;i++){const v=offsetAt(i,H);if(Number.isFinite(v)){if(y>v+2)return -1;break}}
     return 0;
   }
   const dirFor=(targetIdx,b)=>b.last<0?0:(targetIdx<b.first?-1:targetIdx>b.last?1:0);
   async function seekToRow(id,el,reverse,valid,wait,diag){
     const targetIdx=index.rows.findIndex(r=>r.id===id);
     if(diag){diag.targetIdx=targetIdx;diag.rows=index.rows.length;diag.steps=0}
     if(targetIdx<0)return false;
     const initMax=Math.max(0,(el.scrollHeight||0)-(el.clientHeight||0));
     if(initMax<=0)return false;
     let bounds=mountedBounds();
     let dir=dirFor(targetIdx,bounds);
     const known=!reverse&&Number.isFinite(index.offsets.get(id));
     const farAway=known||bounds.last<0||(dir<0&&bounds.first-targetIdx>=3)||(dir>0&&targetIdx-bounds.last>=3);
     if(farAway&&index.rows.length>1){
       const near=anchorFor(id)||guessAnchor(targetIdx);
       const est=near?.isConnected&&!reverse?Math.max(0,Math.min(initMax,Math.round(el.scrollTop+near.getBoundingClientRect().top-topEdge(el)))):estimateFor(targetIdx,el,reverse);
       if(diag)diag.est=est;
       el.scrollTo({top:reverse?est-initMax:est,behavior:'instant'});
       const r=await mountWithin(id,0,valid,wait,targetIdx===0||targetIdx===index.rows.length-1?220:160);
       if(r==='cancelled')return false;
       if(r==='found')return true;
       bounds=mountedBounds();
       dir=dirFor(targetIdx,bounds);
     }
     if(bounds.last<0){
       // Do not guess a direction from the list position; read where we are first.
       dir=turnDirection(targetIdx,el)||knownSide(targetIdx,el,reverse);
       if(!dir){
         const r=await probe(id,el,reverse,valid,wait);
         if(r==='cancelled')return false;
         if(r==='found')return true;
         bounds=mountedBounds();
         dir=dirFor(targetIdx,bounds)||turnDirection(targetIdx,el);
       }
       if(diag)diag.probe=dir;
     }
     if(!dir)dir=targetIdx<(index.rows.length/2)?-1:1;
     let prevDir=0,flips=0,stuck=0,edgeReversals=0,anchorTries=0;
     let lastY=NaN,lastBoundsKey='',noProgress=0;
     for(let step=0;step<200&&valid();step++){
       if(diag)diag.steps=step+1;
       const a=anchorFor(id);
       if(a?.isConnected&&!mountedNow(id)&&anchorTries<2){
         anchorTries++;
         const hint=el.scrollTop+a.getBoundingClientRect().top-topEdge(el);
         el.scrollTo({top:hint,behavior:'instant'});
         const r=await mountWithin(id,dir,valid,wait,160);
         if(r==='cancelled')return false;
         if(r==='found')return true;
       }
       let {max:curMax,y}=logical(el,reverse);
       bounds=mountedBounds();
       if(diag)diag.bounds=[bounds.first,bounds.last];
       let boundsKey=keyOf(bounds);
       if(Number.isFinite(lastY)&&Math.abs(y-lastY)<4&&boundsKey===lastBoundsKey){
         // Let a pending reflow finish once before calling it no progress.
         await wait(200);
         if(!valid())return false;
         scan(dir);
         if(mountedNow(id))return true;
         ({max:curMax,y}=logical(el,reverse));
         bounds=mountedBounds();
         boundsKey=keyOf(bounds);
         if(Math.abs(y-lastY)<4&&boundsKey===lastBoundsKey){
           if(++noProgress>=5)break;
         }else{
           noProgress=0;
         }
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
           if(mountedNow(id))return true;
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
       const boost=noProgress>0?Math.min(2,noProgress+1):1;
       const rawDelta=stepDeltaFor(dir,el,bounds,allowTurnSkip,stepScale)*boost;
       const clamped=dir>0?Math.min(goal-y,rawDelta):Math.max(goal-y,rawDelta);
       const next=y+clamped;
       const moved=Math.abs(next-y);
       el.scrollTo({top:reverse?next-curMax:next,behavior:'instant'});
       const r=await settle(id,dir,valid,wait,moved>(el.clientHeight||600)*1.5?280:160,boundsKey);
       if(r==='cancelled')return false;
       if(r==='found')return true;
     }
     return mountedNow(id);
   }
   // Scroll toward where the target's turn starts: its own box, else the end of the nearest earlier
   // turn still in the page, from which the ones after it mount.
   function reach(id,el){
     const own=anchorFor(id);
     let top=own?.isConnected?own.getBoundingClientRect().top:NaN;
     for(let i=index.rows.findIndex(r=>r.id===id)-1;i>=0&&!Number.isFinite(top);i--){
       const before=anchorFor(index.rows[i].id);
       const turn=before?.closest?.('[data-turn-key]')||before;
       if(turn?.isConnected)top=turn.getBoundingClientRect().bottom;
     }
     if(!Number.isFinite(top))return false;
     el.scrollTo({top:el.scrollTop+top-topEdge(el),behavior:'instant'});
     return true;
   }
   // The target unmounted while landing (virtualizer reflow). Find it again instead of rolling back.
   async function recover(id,el,reverse,valid,wait,diag){
     scan();
     if(mountedNow(id))return true;
     if(reach(id,el)){
       // A heavy turn can take close to a second to render again.
       const r=await mountWithin(id,0,valid,wait,1500);
       if(r==='cancelled')return false;
       if(r==='found')return true;
     }
     return valid()&&await seekToRow(id,el,reverse,valid,wait,diag);
   }
   async function travel(id,options={}){
     stop();const token=generation;
     busy=true;onStart();
     const now=()=>typeof performance!=='undefined'&&performance.now?performance.now():Date.now();
     const t0=now();let tFound=NaN;
     const mounted=nodeOf(id);
     const anchorNode=id!=null&&!mounted?.isConnected?anchorFor(id):null;
     let el=container(anchorNode||mounted);
     let reverse=getComputedStyle(el).flexDirection==='column-reverse';
     if(id!=null){
       // Rollback always targets the scroller we started from, even if landing switches containers.
       const originEl=el,start=el.scrollTop,origin=options.from?.el===el?options.from.point:capture(el);
       const valid=()=>token===generation&&index.path===location.pathname&&el.isConnected;
       const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
       let ok=false,reason='unknown',switchedStart;
       const diag={};
       try{
         if(!mountedNow(id)){
           const fromAnchor=!!anchorNode;
           let cachedHint=index.offsets.get(id);
           const savedH=index.offsetHeights?.get(id);
           if(!fromAnchor&&Number.isFinite(cachedHint)&&Number.isFinite(savedH)&&savedH>0&&Number.isFinite(el.scrollHeight)&&el.scrollHeight>0){
             const ratioDiff=Math.abs(el.scrollHeight-savedH)/savedH;
             // Too stale to land on directly; keep it so seekToRow can rescale it into an estimate.
             if(ratioDiff>0.10)cachedHint=undefined;
           }
           const hint=fromAnchor?el.scrollTop+anchorNode.getBoundingClientRect().top-topEdge(el):cachedHint;
           if(Number.isFinite(hint)){
             const dir=hint<start?-1:1;
             el.scrollTo({top:hint,behavior:'instant'});
             // Same total budget as before, checked every frame or two so a quick mount lands at once.
             const budget=fromAnchor?(typeof MutationObserver==='undefined'?280:520):(typeof MutationObserver==='undefined'?280:250);
             const delays=[];
             for(let t=0;t<budget;){const d=t<64?16:32;delays.push(d);t+=d}
             let realigned=false;
             for(let i=0;i<delays.length;i++){
               const delay=delays[i];
               await wait(delay);
               if(!valid()){reason='cancelled';return false}
               if(!mountedNow(id)&&!realigned&&anchorNode?.isConnected){
                 const drift=anchorNode.getBoundingClientRect().top-topEdge(el);
                 if(Math.abs(drift)>200){
                   el.scrollTo({top:el.scrollTop+drift,behavior:'instant'});
                   realigned=true;
                 }
               }
               if(!mountedNow(id)&&(i===2||i===delays.length-1))scan(dir);
               if(mountedNow(id))break;
             }
             // An offset without a saved height (older cache) is a one-shot hint.
             if(!fromAnchor&&!mountedNow(id)){index.offsets.delete(id);index.offsetHeights?.delete(id)}
           }
           if(valid()&&!mountedNow(id)){
             const found=await seekToRow(id,el,reverse,valid,wait,diag);
             if(!found){reason='not-mounted';return false}
           }
         }
         const initialTarget=nodeOf(id);
         if(!valid()||!initialTarget?.isConnected){reason='not-connected';return false}
         const resolved=container(initialTarget);
         if(resolved&&resolved.isConnected&&resolved!==el){
           el=resolved;
           switchedStart=el.scrollTop;
           reverse=getComputedStyle(el).flexDirection==='column-reverse';
         }
         tFound=now();
         beforeLand();
         // Frame-paced: two consecutive steady, aligned checks land at once; slow reflows still get ~1.2s.
         const waits=[16,16,32,48,64,96,128,160,200,240,240];
         let stableCount=0,nativeTries=0,recoveries=0,prevTop=NaN;
         const tryRecover=async()=>{
           if(recoveries>=3)return false;
           diag.recovered=++recoveries;
           return await recover(id,el,reverse,valid,wait,diag)&&valid();
         };
         for(let attempt=0;attempt<waits.length;attempt++){
           const target=nodeOf(id);
           if(!target?.isConnected){
             if(await tryRecover()){stableCount=0;prevTop=NaN;attempt=-1;continue}
             reason=valid()?'unmounted-mid-land':'cancelled';return false;
           }
           const beforeRectTop=target.getBoundingClientRect().top;
           align(el,target);
           const unmoved=Math.abs(target.getBoundingClientRect().top-beforeRectTop)<1;
           if(attempt>=1&&unmoved&&nativeTries<2&&
             Math.abs(beforeRectTop-topEdge(el))>24&&typeof target.scrollIntoView==='function'){
             nativeTries++;
             target.scrollIntoView({behavior:'instant',block:'start'});
             align(el,target);
           }
           await wait(waits[attempt]);
           if(!valid()){reason='cancelled';return false}
           if(!target.isConnected)scan();
           const live=nodeOf(id);
           if(!live?.isConnected){
             if(await tryRecover()){stableCount=0;prevTop=NaN;attempt=-1;continue}
             reason=valid()?'unmounted-after-wait':'cancelled';return false;
           }
           const rect=live.getBoundingClientRect();
           const edge=topEdge(el);
           const bottom=viewBottom(el);
           const max=Number.isFinite(el.scrollHeight)&&Number.isFinite(el.clientHeight)?Math.max(0,el.scrollHeight-el.clientHeight):NaN;
           const atStart=Number.isFinite(max)?(reverse?Math.abs(max+el.scrollTop)<2:Math.abs(el.scrollTop)<2):false;
           const atEnd=Number.isFinite(max)?(reverse?Math.abs(el.scrollTop)<2:Math.abs(el.scrollTop-max)<2):false;
           const aligned=Math.abs(rect.top-edge)<=12;
           const clampedOk=(atStart&&rect.top>=-1&&rect.top<bottom-12)||
             (atEnd&&rect.top>=edge-3&&rect.top<bottom-12);
           const still=Number.isFinite(prevTop)&&Math.abs(rect.top-prevTop)<1;
           if(aligned||clampedOk){
             if(++stableCount>=2&&still){ok=true;break}
           }else{
             stableCount=0;
           }
           // Settled and clearly in the upper part of the view: good enough, no rollback.
           const steady=Number.isFinite(prevTop)&&Math.abs(rect.top-prevTop)<4;
           if(attempt===waits.length-1&&steady&&rect.top>=0&&rect.top<bottom*0.65){ok=true;break}
           prevTop=rect.top;
           reason='off-target(top='+Math.round(rect.top)+',edge='+Math.round(edge)+',bottom='+Math.round(bottom)+')';
         }
         if(ok){
           index.offsets.set(id,el.scrollTop);
           index.offsetHeights?.set(id,el.scrollHeight);
           onLand(id);
           hold(el,()=>keepTarget(id,el));
           if(typeof console!=='undefined'&&console.debug){
             const t=now();
             console.debug('[ChatNav] jump '+Math.round(t-t0)+'ms (find '+Math.round(tFound-t0)+' / land '+Math.round(t-tFound)+(diag.steps?' / steps '+diag.steps:'')+')');
           }
         }
         return ok;
       }finally{
         const failed=valid()&&!ok;
         if(failed){
           index.offsets.delete(id);
           index.offsetHeights?.delete(id);
           if(el!==originEl&&Number.isFinite(switchedStart)&&el.isConnected&&el.scrollTop!==switchedStart)el.scrollTo({top:switchedStart,behavior:'instant'});
           await restore(originEl,origin);
           if(typeof console!=='undefined'&&console.warn)console.warn('[ChatNav] jump failed:',reason,{id,scrollTop:originEl.scrollTop,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,...diag});
           report('질문 위치를 확인하지 못했습니다. 전체 탐색으로 위치를 갱신해 주세요.');
           if(typeof onFail==='function')onFail(id,reason);
         }
         if(token===generation)busy=false;
         if(failed&&typeof setTimeout==='function'){
           setTimeout(()=>{if(token===generation&&index.path===location.pathname&&el.isConnected)scan()},180);
         }
       }
     }
     const forceWalk=!!options?.forceWalk;
     const cancelled=()=>token!==generation||index.path!==location.pathname||!el.isConnected;
     if(typeof loadAll==='function'){
       report('전체 질문 불러오는 중…');
       try{
         const fetched=await loadAll();
         if(cancelled())return;
         if(fetched?.length&&!forceWalk){
           report('전체 확인 · '+index.rows.length+'개 (스크롤 없음)');
           if(token===generation)busy=false;
           return;
         }
       }catch{}
       if(cancelled())return;
     }
     const origin=capture(el),saved=el.scrollTop,anchor=[...index.nodes].find(([,n])=>n?.isConnected&&n.getBoundingClientRect().bottom>80);
     const offset=anchor?.[1].getBoundingClientRect().top;
     const wait=ms=>new Promise(r=>setTimeout(r,ms));
     const label=forceWalk?'질문 위치 갱신 중 · ':'전체 질문 탐색 중 · ';
     const read=d=>{scan(d);report(label+index.rows.length+'개')};
     const seen=()=>{
       const pos=positions();
       return (index.mounted||[]).filter(([,n])=>n?.isConnected!==false).map(([id])=>pos.get(id)).filter(Number.isInteger);
     };
     const run=dir=>walk({el,reverse,read,stop:cancelled,wait,dir,hit:()=>false,seen,complete:!!index.authoritative});
     let finished=false;
     try{
       // Walk up from here, then come back and walk down: every part of the thread is passed once.
       const top=await run(-1);
       if(!cancelled()&&top==='edge'){
         el.scrollTo({top:saved,behavior:'instant'});
         await wait(160);
         if(!cancelled())finished=(await run(1))==='edge';
       }
     }finally{
       if(!cancelled()){
         await restore(el,origin);
         await wait(160);
         if(!cancelled()){
           scan();
           const node=anchor&&index.nodes.get(anchor[0]);
           if(node?.isConnected)el.scrollBy({top:node.getBoundingClientRect().top-offset,behavior:'instant'});
           report(finished?(forceWalk?'위치 갱신 완료 · ':'탐색 종료 · ')+index.rows.length+'개 확인':'탐색 시간 초과 · 일부 질문만 확인');
         }
       }
       if(token===generation)busy=false;
     }
   }
   // Heights of the scroller and of each mounted turn. The page updates the total a moment after a
   // turn changes and moves the view in between, which the total alone reads as a reader scrolling.
   const measure=(el,turns)=>({total:el.scrollHeight,turns,heights:turns.map(n=>n.offsetHeight)});
   // The turns in the page, searched for again only after something was added or removed.
   function turnList(el){
     const find=()=>[...el.querySelectorAll?.(anchorSelector)||[]];
     if(typeof MutationObserver!=='function'||el.nodeType!==1)return {get:find,end(){}};
     let turns;
     const watch=new MutationObserver(()=>{turns=undefined});
     watch.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:anchorAttrs});
     return {get(){if(watch.takeRecords().length)turns=undefined;return turns??=find()},end(){watch.disconnect()}};
   }
   function reshaped(a,b){
     if(a.total!==b.total)return true;
     if(a.turns===b.turns)return b.heights.some((h,i)=>h!==a.heights[i]);
     const before=new Map(a.turns.map((n,i)=>[n,a.heights[i]]));
     return b.turns.some((n,i)=>before.has(n)&&before.get(n)!==b.heights[i]);
   }
   // ChatGPT mounts a turn with its question only and fills in the answers one by one for a few
   // seconds, and each can push the place just shown out of view. Keep correcting it until the page
   // has been quiet for a moment. A new jump, or the reader taking over (release), ends it. The
   // page also moves scrollTop when a turn changes height, so only a scroll without one is the reader's.
   function hold(el,correct){
     if(typeof setTimeout!=='function')return;
     const mine=++holding,token=generation,path=index.path;
     const turns=turnList(el);
     let quiet=0,total=0,shape=measure(el,turns.get()),expected=el.scrollTop;
     const tick=()=>{
       if(mine!==holding||token!==generation||index.path!==path||globalThis.location?.pathname!==path||!el.isConnected){turns.end();return}
       const now=measure(el,turns.get()),resized=reshaped(shape,now),before=el.scrollTop;
       if(!resized&&Math.abs(before-expected)>2){turns.end();return}
       // false: not where it belongs yet (an answer still to render), so this is not a quiet moment.
       const settled=correct()!==false;
       quiet=resized||!settled||Math.abs(el.scrollTop-before)>2?0:quiet+100;
       expected=el.scrollTop;
       shape=expected===before?now:measure(el,turns.get());
       total+=100;
       // Blocks inside a long answer can still fold away a few seconds after it shows.
       if(quiet<3000&&total<15000)setTimeout(tick,100);
       else turns.end();
     };
     setTimeout(tick,100);
   }
   function keepTarget(id,el){
     let target=nodeOf(id);
     if(!target?.isConnected){scan();target=nodeOf(id)}
     if(!target?.isConnected){reach(id,el);return false}
     align(el,target);
     return Math.abs(target.getBoundingClientRect().top-topEdge(el))<=2;
   }
   // Back to a captured place. Its turn may be outside the mounted window by now: then look for that
   // question as a jump would, and only without one go by the distance from the end.
   async function restore(el,point){
     const token=generation;
     const valid=()=>token===generation&&index.path===location.pathname&&el.isConnected;
     const correct=()=>{
       const n=point.selector&&document.querySelector(point.selector);
       if(!n?.isConnected)return null;
       const r=n.getBoundingClientRect();
       // A turn still waiting for its answer is short: stay inside it until it has grown.
       const delta=r.top-viewTop(el)-Math.max(point.offset,Math.min(0,100-r.height));
       if(Math.abs(delta)>1)el.scrollBy({top:delta,behavior:'instant'});
       // Found, but only settled once the saved offset itself is reached.
       return Math.abs(n.getBoundingClientRect().top-viewTop(el)-point.offset)<=2;
     };
     if(correct()===null){
       const reverse=getComputedStyle(el).flexDirection==='column-reverse';
       const id=point.key&&canonical(point.key);
       if(id&&index.rows.some(r=>r.id===id)){
         const was=busy;
         busy=true;
         try{await seekToRow(id,el,reverse,valid,ms=>new Promise(r=>setTimeout(r,ms)),{})}
         finally{if(token===generation)busy=was}
         if(!valid())return;
       }
       if(correct()===null){
         const y=!reverse&&Number.isFinite(point.fromEnd)?el.scrollHeight-point.fromEnd:point.y;
         if(el.scrollTop!==y)el.scrollTo({top:y,behavior:'instant'});
         correct();
       }
     }
     hold(el,()=>{
       const settled=correct();
       if(settled!==null||!point.key)return settled;
       // Answers rendering above pushed the turn out of the window: head back to it.
       reach(canonical(point.key),el);
       return false;
     });
   }
   function topEdge(sc){
     return Math.max(80,(sc===globalThis.document?.scrollingElement?0:sc.getBoundingClientRect?.().top||0)+16);
   }
   function align(sc,target){
     const delta=target.getBoundingClientRect().top-topEdge(sc);
     if(Math.abs(delta)>1)sc.scrollBy({top:delta,behavior:'instant'});
   }
   return {stop,release,restore,container,travel,get busy(){return busy}};
 }
 return {logical,combine,walk,trackPosition,createActiveLock,capture,createNavigator};
})();
if(typeof module!=='undefined')module.exports=ChatNavTravel;
