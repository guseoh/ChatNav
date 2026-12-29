(() => {
 const host=document.createElement('chatnav-panel');
 const shadow=host.attachShadow({mode:'closed'});
 shadow.innerHTML=`<style>
*{box-sizing:border-box}
:host{all:initial;color-scheme:dark;--bg:#2a2a2a;--panel:#1f1f1f;--edge:#333;--ink:#ececec;--muted:#9b9b9b;--hover:#2a2a2a;--hl:rgba(96,165,250,.16);--bar:#60a5fa;--mark:rgba(250,204,21,.35);--focus:#93c5fd;--danger:#f87171;--w:284px;color:var(--ink);margin:0;font:14px/1.6 system-ui,'Segoe UI','Malgun Gothic',sans-serif;word-break:keep-all;overflow-wrap:anywhere}
:host(.light){color-scheme:light;--bg:#f3f3f3;--panel:#fff;--edge:#e5e5e5;--ink:#0d0d0d;--muted:#6b6b6b;--hover:#f3f3f3;--hl:rgba(37,99,235,.10);--bar:#2563eb;--mark:rgba(250,204,21,.45);--focus:#2563eb;--danger:#dc2626}
button,input{font:inherit;color:inherit;background:transparent;border:0;border-radius:8px;padding:6px 10px;cursor:pointer;outline:none}
button:hover{background:var(--hover)}:focus-visible{outline:2px solid var(--focus);outline-offset:-2px}
svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block}
[hidden]{display:none!important}
aside,nav{contain:content;position:fixed;right:14px;top:50%;transform:translateY(-50%);z-index:2147483600}
aside{right:54px}
:host(.long) aside{height:min(78vh,720px)}:host(.long) #list,:host(.pinned) #list{contain:strict}
aside{display:flex;flex-direction:column;background:var(--panel);width:min(var(--w),94vw);max-height:min(78vh,720px);border:1px solid var(--edge);border-radius:14px;padding:8px;box-shadow:0 12px 40px #0000002e;font-size:13px;overflow:hidden}
.head{display:flex;align-items:center;gap:2px;padding:0 0 0 6px;min-height:34px;flex:none}
.head b{font-size:14px;font-weight:600;white-space:nowrap}
#count{color:var(--muted);font-size:12px;margin-left:6px;white-space:nowrap;font-variant-numeric:tabular-nums;margin-right:auto}
.icon{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;padding:0;color:var(--muted);flex:none}
.icon:hover{color:var(--ink)}#pin[aria-pressed=true]{color:var(--bar)}#pin[aria-pressed=true] svg{fill:currentColor}
#query{flex:none;width:100%;background:var(--bg);margin:6px 0 6px;padding:6px 10px;cursor:text}
#query::placeholder{color:var(--muted)}
#list{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain}
#list button{display:flex;align-items:baseline;text-align:left;width:100%;gap:9px;padding:5px 8px;line-height:1.5;border-radius:6px}
#list span{flex-shrink:0;color:var(--muted);font-size:11px;font-variant-numeric:tabular-nums;min-width:16px}
#list em{min-width:0;font-style:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#list .body{min-width:0}
#list small{display:block;font-size:11.5px;line-height:1.5;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#list .titled em{-webkit-line-clamp:1}#list.searching .titled em{-webkit-line-clamp:2}
#list .item{content-visibility:auto;contain-intrinsic-size:auto 30px}
#list .on,#list .on:hover{background:var(--hl);box-shadow:inset 3px 0 var(--bar);border-radius:0 6px 6px 0}
#list .on span{color:var(--bar);font-weight:600}
mark{background:var(--mark);color:inherit;border-radius:2px}
.foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:6px;padding-top:6px;border-top:1px solid var(--edge)}
#status{display:block;padding:2px 6px;font-size:11px;min-width:0;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#scanBtn{font-size:11px;padding:3px 8px;white-space:nowrap;flex-shrink:0}
nav{max-height:78vh;overflow:auto;scrollbar-width:none}
nav button{contain:strict;display:block;width:40px;height:16px;padding:0 6px;border-radius:4px}
nav button:after{content:'';display:block;margin-left:auto;height:2px;border-radius:4px;background:var(--muted);width:13px;opacity:.7}
nav button:hover:after{opacity:1;width:18px}nav button.on:after{width:26px;background:var(--bar);height:3px;opacity:1}
#grip{touch-action:none}
:host(.pinned) aside{height:auto;top:60px;bottom:0;right:0;transform:none;max-height:none;border-radius:0;border-width:0 0 0 1px;box-shadow:none}
@media(min-width:900px){:host(.pinned) #grip{position:absolute;left:-4px;top:0;bottom:0;width:8px;cursor:ew-resize}}
#list{position:relative}
#list .busy::after{content:'';flex:none;align-self:center;margin-left:auto;width:11px;height:11px;border:2px solid var(--muted);border-top-color:transparent;border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
#list .fail span{color:var(--danger)}
.retry{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:2px 8px 8px 33px;font-size:11px;color:var(--danger)}
#list .retry span{flex-basis:100%;color:var(--danger);font-size:11px}#list .retry button{width:auto;display:inline-flex;font-size:11px;line-height:1.5;padding:2px 9px;border:1px solid var(--edge);border-radius:6px;color:var(--ink)}
.steps{display:flex;flex:none}.steps .icon{width:26px;height:26px}
#tip{position:fixed;right:60px;z-index:2147483601;max-width:280px;background:var(--panel);color:var(--ink);border:1px solid var(--edge);border-radius:8px;padding:5px 10px;font-size:12px;line-height:1.5;box-shadow:0 6px 20px #0003;pointer-events:none;transform:translateY(-50%)}
#tip div{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#tip small{display:block;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tip b{color:var(--bar);font-weight:600;margin-right:6px;font-variant-numeric:tabular-nums}
@media(prefers-reduced-motion:reduce){#list .busy::after{animation-duration:2.4s}}
:host(.float) #tip{right:calc(var(--w) + 60px)}
@media(max-width:550px){nav{right:1px}aside{right:41px;width:min(var(--w),calc(100vw - 46px))}#tip{display:none}}</style><nav aria-label="빠른 이동"></nav><aside><div id="grip"></div><div class="head"><b>내 질문</b><span id="count"></span><button id="back" class="icon" hidden title="이전 위치로 돌아가기" aria-label="이전 위치로 돌아가기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button><button id="pin" class="icon" title="패널 고정" aria-label="패널 고정" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.5 20.5 9.5l-3 1.5-3.5 3.5-.5 4.5-8-8 4.5-.5L13.5 7z"/><path d="M8.5 15.5 3.5 20.5"/></svg></button><button id="closeBtn" class="icon" title="닫기" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><input id="query" type="search" placeholder="질문 검색" aria-label="질문 검색"><div id="list"></div><div class="foot"><span id="status" role="status"></span><div class="steps"><button id="prevBtn" class="icon" title="이전 질문" aria-label="이전 질문"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg></button><button id="nextBtn" class="icon" title="다음 질문" aria-label="다음 질문"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div><button id="scanBtn" title="전체 질문 목록을 다시 불러옵니다">전체 탐색</button></div></aside><div id="tip" role="tooltip" hidden></div>
`;
 const $=s=>shadow.querySelector(s), tip=$('#tip'), panel=$('aside'), rail=$('nav'), list=$('#list'), search=$('#query'), pin=$('#pin'), status=$('#status'), scanBtn=$('#scanBtn');
 let mode='mini',width=284,timer,job,raf,scrollScan,layout,previous,lastJumpFailed=false,pendingId,failedId,jumpSeq=0;
 const lock=ChatNavTravel.createActiveLock();
 const index=new ChatNavAdapter.QuestionIndex(location.pathname);
 const cidOf=()=>location.pathname.match(/\/c\/([^/]+)/)?.[1];
 async function loadAllFromApi(){
   const cid=cidOf();
   if(!cid||typeof ChatNavAdapter.fetchConversation!=='function')return null;
   const targetPath=index.path;
   const fetched=await ChatNavAdapter.fetchConversation(cid,index.mounted.map(([id])=>id));
   if(!fetched?.length||index.path!==targetPath)return null;
   index.adopt(fetched);
   if(!host.isConnected){document.body.append(host);fit()}
   persist();
   draw();
   return fetched;
 }
 // A question on screen that the loaded list lacks, anywhere but at its end, means the conversation
 // changed under it (an edit, another version). Reload the list, a few times in case the server lags.
 // A question just sent only extends the list, so it costs no download.
 const unlisted=new Set();let syncTimer;
 function missing(){
   let tail=index.rows.length;
   while(tail&&!index.apiIds.has(index.rows[tail-1].id))tail--;
   const appended=new Set(index.rows.slice(tail).map(r=>r.id));
   return index.mounted.map(([id])=>id).filter(id=>typeof id==='string'&&!index.apiIds.has(id)&&!appended.has(id));
 }
 function reconcile(){
   if(!index.authoritative)return;
   for(const id of unlisted)if(index.apiIds.has(id))unlisted.delete(id);
   const added=missing().filter(id=>!unlisted.has(id));
   if(!added.length)return;
   for(const id of added)unlisted.add(id);
   resync(0);
 }
 function resync(attempt){
   clearTimeout(syncTimer);
   syncTimer=setTimeout(async()=>{
     if(nav.busy){resync(attempt);return}
     const path=index.path;
     await loadAllFromApi();
     // A reload that lags keeps the new question at the end, so look for it by id.
     if(index.path===path&&attempt<2&&index.mounted.some(([id])=>unlisted.has(id)&&!index.apiIds.has(id)))resync(attempt+1);
   },[800,3000,8000][attempt]);
 }
 const nav=ChatNavTravel.createNavigator(index,{
   scan,
   loadAll:loadAllFromApi,
   onStart:()=>{clearTimeout(timer);lock.release()},
   report:message=>{status.textContent=message},
   beforeLand:()=>{},
   onLand:id=>{
     lock.land(id);
     // Stepping with ∧ ∨ keeps the floating panel up, so the next press has a button to hit.
     if(mode==='float'&&!(stepping&&(panel.matches(':hover')||shadow.activeElement?.matches?.(':focus-visible'))))show('mini',false);
     track();flash(id);persist();
   },
   onFail:id=>{failedId=id;lastJumpFailed=true;syncScanTitle();status.textContent='질문 위치를 찾지 못했어요.';decorate()}
 });
 const {stop,travel}=nav;
 const save=()=>{try{const p=chrome.storage?.local?.set?.({width,pinned:mode==='pin'});p?.catch?.(()=>{})}catch{}};
 function fit(){
   host.style.setProperty('--w',width+'px');
   if(layout){layout.style.marginRight=previous;layout=null}
   const main=document.querySelector('main');
   if(mode==='pin'&&innerWidth>=1050&&index.rows.length&&main&&main.clientWidth-width>=600){
     layout=main;previous=main.style.marginRight;main.style.marginRight=width+'px';
   }
 }
 function show(next,cancel=true){
   if(cancel&&next==='mini')stop();clearTimeout(timer);mode=next;
   // The floating panel opens beside the rail, so the ticks stay where the pointer found them.
   panel.hidden=mode==='mini';rail.hidden=mode==='pin';if(tip)tip.hidden=true;
   host.classList.toggle('pinned',mode==='pin');host.classList.toggle('float',mode==='float');
   const pinned=mode==='pin';
   pin.title=pin.ariaLabel=pinned?'고정 해제':'패널 고정';pin.ariaPressed=String(pinned);
   fit();track();
   const hit=items.get(marked);
   if(hit&&next!=='mini'){list.scrollTop=hit.offsetTop-list.offsetTop-list.clientHeight/2;follow()}
 }
 let marked;
 const controls=new Map(),countEl=$('#count');
 // Rewriting the same text still replaces the text node and dirties the layout.
 const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 // Header shows where you are ("7 / 29"), or how many match while searching.
 function syncCount(){
   const total=index.rows.length;
   if((search.value||'').trim()){setText(countEl,items.size+'개 일치');return}
   const pos=index.positionOf(index.active);
   setText(countEl,total?(pos>=0?pos+1:'-')+' / '+total:'');
 }
 // Geometry is read, and the lists scrolled, before anything here is written: a read after a write
 // makes the browser lay the page out twice in one frame.
 function track(redrawn){
   if(lock.id!==undefined){const ln=index.resolveNode(lock.id);const lt=ln?.isConnected?ln.getBoundingClientRect().top:NaN;if(!Number.isFinite(lt)||lt<-150||lt>=innerHeight)lock.release()}
   // Typing in the search box moves nothing on the page: keep the question already found.
   if(redrawn!=='search'||index.active===undefined)index.active=lock.id!==undefined?lock.id:ChatNavTravel.trackPosition(index);
   if(!redrawn&&marked===index.active){syncCount();return}
   const [railBtn]=controls.get(index.active)||[];
   if(railBtn&&!rail.hidden)reveal(rail,railBtn);
   if(!panel.hidden&&!list.matches?.(':hover')&&(reveal(list,items.get(index.active))||redrawn))follow();
   if(marked!==index.active){
     for(const b of controls.get(marked)||[])b.classList.toggle('on',false);
     marked=index.active;
     for(const b of controls.get(marked)||[])b.classList.toggle('on',true);
   }
   syncCount();
 }
 const back=$('#back'), historyStack=[];
 let epoch=0,cacheTimer,hydrating=false;
 const cache=(op,rows)=>{try{const p=chrome.runtime?.sendMessage?.({type:'index',path:index.path,op,rows});return p?.catch?p.catch(()=>[]):Promise.resolve([])}catch{return Promise.resolve([])}};
 function persist(){
   if(hydrating||!index.rows.length)return;
   clearTimeout(cacheTimer);
   cacheTimer=setTimeout(()=>cache('store',index.rows.filter(r=>typeof r.id==='string')
     .map(({id,text,order})=>({id,order,text:text.slice(0,360),offset:index.offsets.get(id),offsetHeight:index.offsetHeights.get(id)}))),220);
 }
 async function restore(){
   const token=++epoch;
   hydrating=true;
   const saved=await cache('load');
   if(token!==epoch)return;
   hydrating=false;
   if(saved?.length){
     if(!index.authoritative){
       const rows=saved.map(({id,text,order})=>({id,text,order:Number.isSafeInteger(order)?order:undefined}));
       index.rows=ChatNavAdapter.merge(rows,index.rows);
       if(index.rows.every(r=>Number.isInteger(r.order)))index.rows.sort((a,b)=>a.order-b.order);
     }
     for(const r of saved){
       const id=index.canonical(r.id);
       if(!Number.isFinite(r.offset)||index.offsets.has(id))continue;
       index.offsets.set(id,r.offset);
       if(Number.isFinite(r.offsetHeight))index.offsetHeights.set(id,r.offsetHeight);
     }
     if(!host.isConnected){document.body.append(host);fit()}
     draw();
   }
   if(index.rows.length)persist();
   loadAllFromApi();
 }
 function undo(){
   const point=historyStack.pop();
   if(!point)return;
   stop();lock.release();back.hidden=!historyStack.length;
   nav.restore(nav.container(),point);
   schedule();
 }
 back.onclick=undo;
 // Once the list is known, "전체 탐색" means re-measuring positions by scrolling, as the failure hint promises.
 async function fullScan(){
   failedId=undefined;decorate();
   const forceWalk=index.rows.length>0&&(lastJumpFailed||index.authoritative);
   await travel(null,{forceWalk});
   if(forceWalk)lastJumpFailed=false;
   syncScanTitle();
 }
 function syncScanTitle(){
   if(scanBtn)scanBtn.title=index.rows.length&&(lastJumpFailed||index.authoritative)?'스크롤하며 모든 질문의 위치를 다시 확인합니다':'전체 질문 목록을 다시 불러옵니다';
 }
 if(scanBtn)scanBtn.onclick=()=>{search.value='';draw();fullScan()};
 let pendingOrigin,stepping=false;
 async function jump(id,fromStep=false){
   route();
   const wasBusy=nav.busy;
   stop();stepping=fromStep;
   if(job||!index.nodes.get(id)?.isConnected)scan();
   let from;
   if(!wasBusy||!pendingOrigin){
     const el=nav.container(index.nodes.get(id));
     pendingOrigin=ChatNavTravel.capture(el);
     from={el,point:pendingOrigin};
   }
   const start=pendingOrigin;
   const seq=++jumpSeq;
   pendingId=id;failedId=undefined;decorate();
   const pos=index.rows.findIndex(r=>r.id===id);
   if(pos>=0)status.textContent=(pos+1)+'번 질문으로 이동 중…';
   const ok=await travel(id,{from});
   if(!nav.busy)pendingOrigin=undefined;
   if(seq===jumpSeq){
     pendingId=undefined;decorate();
     if(ok){lastJumpFailed=false;syncScanTitle();status.textContent=idleStatus()}
     else if(failedId!==id&&pos>=0)status.textContent=idleStatus();
   }
   if(ok){
     historyStack.push(start);
     if(historyStack.length>20)historyStack.shift();
     back.hidden=false;
   }
   return ok;
 }
 // A popup can outlive a route change. Never apply its selection to a new page.
 const pageToken = new Map();
 let sequence = 0;
 chrome.runtime?.onMessage.addListener((msg,sender,reply)=>{
   if(sender.id!==chrome.runtime.id || !msg?.type?.startsWith('chatnav:'))return;
   route();
   if(msg.type==='chatnav:list'){
     if(!nav.busy&&(job||!index.rows.length))scan();
     const items=index.rows.map(({id,text})=>{
       if(!pageToken.has(id))pageToken.set(id,++sequence);
       return {key:pageToken.get(id),text,sub:index.subs.get(id),current:id===index.active};
     });
     reply({path:index.path,items});
     return;
   }
   if(msg.path!==index.path){reply({ok:false});return}
   if(msg.type==='chatnav:jump'){
     const row=index.rows.find(x=>pageToken.get(x.id)===msg.key);
     if(!row){reply({ok:false});return}
     jump(row.id).then(ok=>reply({ok,miss:!ok,canGoBack:!!historyStack.length}),()=>reply({ok:false}));
     return true;
   }
 });
 // Explicit user scrolling stops a running jump or scan, and wins over the post-landing highlight lock.
 function interrupt(){stop();status.textContent='탐색 중단'}
 function userScroll(e){
   if(e.target===host)return;
   lock.release();nav.release();
   if(nav.busy)interrupt();
 }
 window.addEventListener('wheel',userScroll,{capture:true,passive:true});
 window.addEventListener('touchstart',userScroll,{capture:true,passive:true});
 window.addEventListener('pointerdown',e=>{if(e.target!==host)nav.release()},true);
 const scrollKeys=new Set(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ']);
 window.addEventListener('keydown',e=>{
   if(e.target===host)return;
   // Clicking or typing means the reader has moved on: stop holding the last position.
   nav.release();
   if(e.isComposing)return;
   const scrolls=scrollKeys.has(e.key);
   if(scrolls)lock.release();
   // In a text field those keys edit text; only Escape stops there.
   const typing=!!e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
   if(nav.busy&&(e.key==='Escape'||(scrolls&&!typing)))interrupt();
 },true);
 const idleStatus=()=>index.rows.length?'불러온 질문 기준':'';
 const items=new Map();
 // Per-row jump state: a spinner while moving, and retry actions right under a failed row.
 let retryBox,decorated=[];
 function decorate(){
   retryBox?.remove();retryBox=undefined;
   for(const b of decorated)b.classList.remove('busy','fail');
   const pending=items.get(pendingId),failed=items.get(failedId);
   decorated=[pending,failed].filter(Boolean);
   pending?.classList.add('busy');
   if(!failed)return;
   failed.classList.add('fail');
   const box=document.createElement('div'),note=document.createElement('span'),retry=document.createElement('button'),walk=document.createElement('button');
   box.className='retry';note.textContent='위치를 찾지 못했어요';
   retry.textContent='다시 시도';walk.textContent='전체 탐색';
   const id=failedId;
   retry.onclick=()=>jump(id);
   walk.onclick=()=>{search.value='';draw();fullScan()};
   box.append(note,retry,walk);failed.after(box);retryBox=box;
 }
 // Briefly ring the question bubble you landed on, without changing page styles.
 function flash(id){
   const n=index.resolveNode(id);
   if(typeof n?.animate!=='function')return;
   const c=host.classList.contains('light')?'37,99,235':'96,165,250';
   try{n.animate([{boxShadow:'0 0 0 3px rgba('+c+',.85)'},{boxShadow:'0 0 0 3px rgba('+c+',0)'}],{duration:1400,easing:'ease-out'})}catch{}
 }
 // Rows out of view have an estimated height. Once they show, their real one can push the current
 // question back out. That happens after a frame is drawn, so look again until two frames in a row
 // needed no correction.
 let following;
 function follow(still=0,tries=8){
   if(typeof requestAnimationFrame!=='function')return;
   if(following)cancelAnimationFrame(following);
   following=requestAnimationFrame(()=>{
     following=0;
     if(panel.hidden||list.matches(':hover'))return;
     still=reveal(list,items.get(index.active))?0:still+1;
     if(still<2&&tries>1)follow(still,tries-1);
   });
 }
 // Scroll a list so the element stays visible, without touching the page scroll. True if it scrolled.
 function reveal(box,el){
   if(!el||!box.clientHeight)return false;
   const top=el.offsetTop,bottom=top+el.offsetHeight,at=box.scrollTop;
   if(top<at)box.scrollTop=top-8;
   else if(bottom>at+box.clientHeight)box.scrollTop=bottom-box.clientHeight+8;
   else return false;
   return box.scrollTop!==at;
 }
 function step(delta){
   if(!index.rows.length)return;
   // Count on from the question still being travelled to, so quick presses add up.
   const from=pendingId??index.active;
   const pos=index.rows.findIndex(r=>r.id===from);
   const next=pos<0?(delta>0?0:index.rows.length-1):Math.max(0,Math.min(index.rows.length-1,pos+delta));
   if(next!==pos)jump(index.rows[next].id,true);
 }
 // Row elements are built once per row and reused: a search only hides and re-highlights them,
 // and a list change rebuilds just the rows whose text or position changed.
 let rowEls=new Map(),builtFor=null;
 function makeRow(id,text,sub,i){
   const full=sub?text+'\n'+sub:text;
   const button=()=>{const b=document.createElement('button');b.dataset.index=i;b.setAttribute('aria-label',full);b.onclick=e=>{if(e.detail)b.blur();jump(id)};return b};
   const railBtn=button(),item=button(),n=document.createElement('span'),em=document.createElement('em');
   item.title=full;item.className=sub?'item titled':'item';
   n.textContent=String(i+1).padStart(2,'0');em.textContent=text;
   let small;
   if(sub){
     const body=document.createElement('div');body.className='body';
     small=document.createElement('small');small.textContent=sub;
     body.append(em,small);item.append(n,body);
   }else item.append(n,em);
   return {rail:railBtn,item,em,small,text,sub,lower:text.toLowerCase(),subLower:sub?.toLowerCase(),i,term:'',shown:true};
 }
 function build(){
   for(const b of controls.get(marked)||[])b.classList.remove('on');
   const next=new Map(),railKids=[],listKids=[];
   index.rows.forEach(({id,text},i)=>{
     let r=rowEls.get(id);
     const sub=index.subs.get(id);
     if(!r||r.text!==text||r.sub!==sub||r.i!==i)r=makeRow(id,text,sub,i);
     next.set(id,r);railKids.push(r.rail);listKids.push(r.item);
   });
   rowEls=next;builtFor=index.rows;marked=undefined;
   controls.clear();
   for(const [id,r] of rowEls)controls.set(id,[r.rail,r.item]);
   rail.replaceChildren(...railKids);list.replaceChildren(...listKids);
 }
 function highlight(el,text,at,length){
   if(at<0||!length){el.textContent=text;return}
   const mark=document.createElement('mark');
   mark.textContent=text.slice(at,at+length);
   el.replaceChildren(text.slice(0,at),mark,text.slice(at+length));
 }
 // Long result lists: mark the first rows now and the rest right after, in slices the next key can cancel.
 let markTimer;
 function markRows(rows,term,budget){
   clearTimeout(markTimer);
   for(const r of rows.splice(0,budget)){
     r.term=term;
     highlight(r.em,r.text,term?r.lower.indexOf(term):-1,term.length);
     if(r.small)highlight(r.small,r.sub,term?r.subLower.indexOf(term):-1,term.length);
   }
   if(rows.length)markTimer=setTimeout(()=>markRows(rows,term,150),0);
 }
 function draw(cause){
   // Only replacing the rows loses the scroll position; reading it lays the page out.
   const rebuild=builtFor!==index.rows,keep=rebuild&&rowEls.size>0;
   const scroll=keep?list.scrollTop:0,miniScroll=keep?rail.scrollTop:0;
   if(rebuild)build();
   items.clear();
   const term=search.value.trim().toLowerCase();
   list.classList?.toggle('searching',!!term);
   const stale=[];
   for(const [id,r] of rowEls){
     const shown=!term||r.lower.includes(term)||!!r.subLower?.includes(term);
     if(r.shown!==shown){r.shown=shown;r.item.style.display=shown?'':'none'}
     if(!shown)continue;
     items.set(id,r.item);
     if(r.term!==term)stale.push(r);
   }
   markRows(stale,term,60);
   // Enough rows to fill the floating panel to its full height, whatever their size: its layout
   // then no longer depends on them.
   host.classList.toggle('long',items.size>=40);
   if(scroll)list.scrollTop=scroll;
   if(miniScroll)rail.scrollTop=miniScroll;
   setText(status,items.size?idleStatus():'일치하는 질문이 없습니다.');
   decorate();
   track(cause||'list');
 }
 function scan(direction){clearTimeout(job);
   job=null;
   const fresh=ChatNavAdapter.extract(document,cidOf());
   const container=nav.container(fresh[0]?.node);
   const dirty=index.update(fresh,container,direction);
   let moved=false;
   if(fresh.length){
     const origin=container===document.scrollingElement?0:container.getBoundingClientRect?.().top||0;
     for(const {id,node} of fresh){
       const top=node.getBoundingClientRect().top;
       // Every mounted question is measured exactly, so remember all of them: they anchor the
       // estimate for questions that are not mounted.
       const at=container.scrollTop+top-Math.max(80,origin+16);
       if(!(Math.abs(index.offsets.get(id)-at)<=2))moved=true;
       index.offsets.set(id,at);
       index.offsetHeights?.set(id,container.scrollHeight);
     }
   }
   if(dirty||moved)persist();
   if(index.rows.length&&!host.isConnected){document.body.append(host);fit()}
   if(dirty)draw();else track();
   reconcile();
 }
 function schedule(){if(!job)job=setTimeout(scan,120)}
 function route(){
   if(index.path===location.pathname)return;
   stop();lock.release();lastJumpFailed=false;failedId=pendingId=undefined;clearTimeout(cacheTimer);clearTimeout(scrollScan);clearTimeout(syncTimer);unlisted.clear();pageToken.clear();historyStack.length=0;back.hidden=true;
   index.reset(location.pathname);restore();search.value='';host.remove();fit();draw();schedule();
 }
 const observer=new MutationObserver(changes=>{
   route();
   if(job)return;
   // An answer being written reports the same few elements over and over.
   let last,answering=false;
   for(const c of changes){
     const el=c.target.nodeType===1?c.target:c.target.parentElement;
     if(el!==last){
       last=el;
       answering=!!el?.closest('[data-message-author-role="assistant"],[data-chatgpt-search-unit-key$=":assistant"]');
       if(!answering&&el?.closest(ChatNavAdapter.user)){schedule();return}
     }
     if(answering)continue;
     for(const n of [...c.addedNodes,...c.removedNodes])if(n.nodeType===1&&n!==host&&(n.matches(ChatNavAdapter.user)||n.querySelector(ChatNavAdapter.user))){schedule();return}
   }
 });
 observer.observe(document.body,{childList:true,subtree:true,characterData:true});
 window.navigation?.addEventListener('currententrychange',route);
 window.addEventListener('popstate',route);
 window.addEventListener('scroll',()=>{
   if(nav.busy)return;
   lock.onScroll();
   if(!raf)raf=requestAnimationFrame(()=>{raf=0;track()});
   clearTimeout(scrollScan);
   scrollScan=setTimeout(()=>{if(!nav.busy)scan()},180);
 },true);
 window.addEventListener('resize',fit);
 rail.onkeydown=e=>{if(e.key==='ArrowLeft'){show('float');search.focus()}};
 const closeSoon=()=>{if(!nav.busy&&mode==='float'&&shadow.activeElement!==search)timer=setTimeout(()=>show('mini'),280)};
 rail.onmouseenter=()=>{clearTimeout(timer);if(mode==='mini')timer=setTimeout(()=>{tip.hidden=true;show('float')},450)};
 rail.onmouseleave=()=>{clearTimeout(timer);tip.hidden=true;closeSoon()};
 // Hovering a tick previews its question; resting on the rail opens the panel.
 rail.onmouseover=e=>{
   const b=e.target?.closest?.('button');
   const i=Number(b?.dataset.index);
   const row=index.rows[i];
   if(!row){tip.hidden=true;return}
   const num=document.createElement('b');num.textContent=String(i+1).padStart(2,'0');
   const question=document.createElement('div');question.append(num,row.text);
   const sub=index.subs.get(row.id),small=document.createElement('small');
   small.textContent=sub||'';
   tip.replaceChildren(...(sub?[question,small]:[question]));
   const r=b.getBoundingClientRect();
   tip.style.top=(r.top+r.height/2)+'px';
   tip.hidden=false;
 };
 panel.onmouseenter=()=>clearTimeout(timer);
 panel.onmouseleave=closeSoon;
 $('#prevBtn').onclick=()=>step(-1);
 $('#nextBtn').onclick=()=>step(1);
 pin.onclick=()=>{show(mode==='pin'?'float':'pin');save()};
 $('#closeBtn').onclick=()=>{show('mini');save()};
 // Coalesce keystrokes that queue up behind a redraw into a single redraw.
 let searchTimer=0;
 search.oninput=()=>{if(searchTimer)return;searchTimer=setTimeout(()=>{searchTimer=0;draw('search')},0)};
 // A ShadowRoot has no onkeydown property, so this has to be a listener.
 shadow.addEventListener?.('keydown',e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'&&shadow.activeElement===search){if(searchTimer){clearTimeout(searchTimer);searchTimer=0;draw('search')}items.values().next().value?.click()}
   if(e.key==='Escape'){e.stopPropagation();if(nav.busy){interrupt()}else if(search.value){search.value='';draw()}else{show('mini');save()}}});
 const grip=$('#grip');
 grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
 grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId)){width=Math.min(440,Math.max(240,innerWidth-e.clientX));fit()}};
 grip.onpointerup=save;
 // Follow ChatGPT's own light/dark theme (html.dark / html.light), else the OS setting.
 function syncTheme(){
   const cl=document.documentElement?.classList;
   const light=cl?.contains?.('dark')?false:cl?.contains?.('light')?true:!!globalThis.matchMedia?.('(prefers-color-scheme: light)')?.matches;
   host.classList.toggle('light',light);
 }
 syncTheme();
 if(document.documentElement)new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['class','style','data-theme']});
 globalThis.matchMedia?.('(prefers-color-scheme: light)')?.addEventListener?.('change',syncTheme);
 show('mini');restore();scan();
 try{chrome.storage?.local?.get?.(['width','pinned'])?.then(p=>{width=p?.width||284;show(p?.pinned?'pin':'mini')})?.catch?.(()=>{})}catch{}
})();
