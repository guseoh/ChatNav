(() => {
 const host=document.createElement('chatnav-panel');
 const shadow=host.attachShadow({mode:'closed'});
 shadow.innerHTML=`<style>
*{box-sizing:border-box}:host{all:initial;color-scheme:dark;--bg:#151515;--panel:#1e1e1e;--edge:#343434;--ink:#eeeeee;--muted:#aaaaaa;--accent:#fafafa;--active:#383838;--w:284px;color:var(--ink);margin:0;font:15px/1.8 system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
button,input,select{font:inherit;color:inherit;background:transparent;border:0;border-radius:7px;padding:6px 10px;cursor:pointer}button:hover,select:hover{background:var(--edge)}.row{display:flex;align-items:center;gap:6px}span{color:var(--muted);font-size:12px}input{min-width:0;cursor:text}
aside,nav{position:fixed;right:14px;top:50%;transform:translateY(-50%)}aside{background:var(--panel);width:min(var(--w),94vw);border:1px solid var(--edge);border-radius:15px;padding:10px;box-shadow:0 12px 50px #0003;font-size:13px}nav button{display:block;width:40px;height:16px;padding:0 6px}nav button:after{content:'';display:block;margin-left:auto;height:2px;border-radius:4px;background:var(--muted);width:13px}nav button.on:after{width:26px;background:var(--accent);height:3px}.row b{margin-right:auto;font-size:15px;padding-left:8px}#query{width:100%;background:var(--bg);margin:10px 0}#list{max-height:50vh;overflow:auto;scrollbar-width:thin}#list button{display:flex;text-align:left;width:100%;gap:9px;padding:5px 8px;line-height:1.6}em{font-style:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#list .on{background:var(--active);color:var(--accent);box-shadow:inset 2px 0 var(--accent)}.on span{color:inherit}:host(.pinned) aside{top:60px;bottom:0;right:0;transform:none;border-radius:0;box-shadow:none}:host(.pinned) #list{max-height:calc(100dvh - 185px)}@media(min-width:900px){:host(.pinned) main{margin-right:var(--w)}:host(.pinned) #grip{position:absolute;left:-4px;top:0;bottom:0;width:8px;cursor:ew-resize}}@media(max-width:550px){header{gap:0}header button,select{padding:5px}nav{right:1px}article{width:82%}}
[hidden]{display:none!important}aside,nav{z-index:2147483600}nav{max-height:78vh;overflow:auto;scrollbar-width:none}nav button:after{box-shadow:0 0 1px #111}nav button.on:after{outline:1px solid #777}.row{display:flex;align-items:center}.foot{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:4px}#status{display:block;padding:3px 8px;font-size:11px;min-width:0}#scanBtn{font-size:11px;padding:3px 7px;color:var(--ink);white-space:nowrap;flex-shrink:0}#list button{align-items:baseline}#list em{min-width:0}#list span{flex-shrink:0}#grip{touch-action:none}aside{max-height:95dvh;overflow:auto}</style><nav aria-label="빠른 이동"></nav><aside><div id="grip"></div><div class="row"><b>내 질문 <span id="count"></span></b><button id="back" hidden title="이전 위치로 돌아가기">↩</button><button id="pin">고정</button><button id="closeBtn" aria-label="닫기">✕</button></div><input id="query" type="search" placeholder="질문 검색" aria-label="질문 검색"><div id="list"></div><div class="foot"><span id="status" role="status"></span><button id="scanBtn" title="전체 질문 목록을 다시 불러옵니다">전체 탐색</button></div></aside>
`;
 const $=s=>shadow.querySelector(s), panel=$('aside'), rail=$('nav'), list=$('#list'), search=$('#query'), pin=$('#pin'), status=$('#status'), scanBtn=$('#scanBtn');
 let mode='mini',width=284,timer,job,raf,scrollScan,layout,previous,lastJumpFailed=false;
 const lock=ChatNavTravel.createActiveLock();
 const index=new ChatNavAdapter.QuestionIndex(location.pathname);
 const cidOf=()=>location.pathname.match(/\/c\/([^/]+)/)?.[1];
 async function loadAllFromApi(){
   const cid=cidOf();
   if(!cid||typeof ChatNavAdapter.fetchConversation!=='function')return null;
   const targetPath=index.path;
   const fetched=await ChatNavAdapter.fetchConversation(cid);
   if(!fetched?.length||index.path!==targetPath)return null;
   index.adopt(fetched);
   if(!host.isConnected){document.body.append(host);fit()}
   persist();
   draw();
   return fetched;
 }
 const nav=ChatNavTravel.createNavigator(index,{
   scan,
   loadAll:loadAllFromApi,
   onStart:()=>{clearTimeout(timer);lock.release()},
   report:message=>{status.textContent=message},
   beforeLand:()=>{},
   onLand:id=>{lock.land(id);if(mode==='float')show('mini',false);track()}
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
   panel.hidden=mode==='mini';rail.hidden=!panel.hidden;
   host.classList.toggle('pinned',mode==='pin');
   pin.textContent=mode==='pin'?'고정 해제':'고정';
   fit();track();
   const hit=list.querySelector('.on');
   if(hit)list.scrollTop=hit.offsetTop-list.offsetTop-list.clientHeight/2;
 }
 let marked;
 const controls=new Map();
 function track(){
   if(lock.id!==undefined){const ln=index.resolveNode(lock.id);const lt=ln?.isConnected?ln.getBoundingClientRect().top:NaN;if(!Number.isFinite(lt)||lt<-150||lt>=innerHeight)lock.release()}
   index.active=lock.id!==undefined?lock.id:ChatNavTravel.trackPosition(index);
   if(marked===index.active)return;
   for(const b of controls.get(marked)||[])b.classList.toggle('on',false);
   marked=index.active;
   for(const b of controls.get(marked)||[])b.classList.toggle('on',true);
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
   if(!Number.isFinite(point))return;
   stop();lock.release();back.hidden=!historyStack.length;
   nav.container().scrollTo({top:point,behavior:'instant'});
   schedule();
 }
 back.onclick=undo;
 // Once the list is known, "전체 탐색" means re-measuring positions by scrolling, as the failure hint promises.
 async function fullScan(){
   const forceWalk=index.rows.length>0&&(lastJumpFailed||index.authoritative);
   await travel(null,{forceWalk});
   if(forceWalk)lastJumpFailed=false;
   syncScanTitle();
 }
 function syncScanTitle(){
   if(scanBtn)scanBtn.title=index.rows.length&&(lastJumpFailed||index.authoritative)?'스크롤하며 모든 질문의 위치를 다시 확인합니다':'전체 질문 목록을 다시 불러옵니다';
 }
 if(scanBtn)scanBtn.onclick=()=>{search.value='';draw();fullScan()};
 let pendingOrigin;
 async function jump(id){
   route();
   const wasBusy=nav.busy;
   stop();
   if(job||!index.nodes.get(id)?.isConnected)scan();
   if(!wasBusy||!Number.isFinite(pendingOrigin))pendingOrigin=nav.container(index.nodes.get(id)).scrollTop;
   const start=pendingOrigin;
   const ok=await travel(id);
   if(!nav.busy)pendingOrigin=undefined;
   if(ok!==undefined){lastJumpFailed=!ok;syncScanTitle()}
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
       return {key:pageToken.get(id),text,current:id===index.active};
     });
     reply({path:index.path,items,busy:nav.busy,canGoBack:!!historyStack.length});
     return;
   }
   if(msg.path!==index.path){reply({ok:false});return}
   if(msg.type==='chatnav:jump'){
     const row=index.rows.find(x=>pageToken.get(x.id)===msg.key);
     if(!row){reply({ok:false});return}
     jump(row.id).then(ok=>reply({ok,miss:!ok,canGoBack:!!historyStack.length}),()=>reply({ok:false}));
     return true;
   }else if(msg.type==='chatnav:back'){
     undo();
   }else if(msg.type==='chatnav:clear'){
     stop();lock.release();lastJumpFailed=false;epoch++;hydrating=false;clearTimeout(cacheTimer);cache('clear');
     index.reset(index.path);pageToken.clear();historyStack.length=0;back.hidden=true;scan();draw();
   }else if(msg.type==='chatnav:scan'){
     if(!host.isConnected)document.body.append(host);
     search.value='';
     show(mode==='pin'?'pin':'float');draw();fullScan();
   }else return;
   reply({ok:true});
 });
 window.addEventListener('wheel',e=>{
   if(e.target!==host)lock.release();
   if(nav.busy&&e.target!==host){stop();status.textContent='탐색 중단'}
 },{capture:true,passive:true});
 // Explicit user scrolling always wins over the post-landing highlight lock.
 window.addEventListener('touchstart',e=>{if(e.target!==host)lock.release()},{capture:true,passive:true});
 const scrollKeys=new Set(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ']);
 window.addEventListener('keydown',e=>{if(e.target!==host&&scrollKeys.has(e.key))lock.release()},true);
 function draw(){
   const scroll=list.scrollTop,miniScroll=rail.scrollTop;
   marked=undefined;controls.clear();list.replaceChildren();rail.replaceChildren();
   const term=search.value.trim().toLowerCase();
   index.rows.forEach(({id,text},i)=>{
     const pair=[];controls.set(id,pair);
     const button=()=>{const b=document.createElement('button');pair.push(b);b.dataset.index=i;b.title=text;b.setAttribute('aria-label',text);b.onclick=()=>jump(id);return b};
     rail.append(button());
     if(!text.toLowerCase().includes(term))return;
     const b=button(),n=document.createElement('span'),e=document.createElement('em');
     n.textContent=String(i+1).padStart(2,'0');if(term){
       const at=text.toLowerCase().indexOf(term),mark=document.createElement('mark');
       mark.style.cssText='color:white;background:#555';
       mark.textContent=text.slice(at,at+term.length);
       e.append(text.slice(0,at),mark,text.slice(at+term.length));
     }else e.textContent=text;
     
     b.append(n,e);list.append(b);
   });
   list.scrollTop=scroll;rail.scrollTop=miniScroll;
   $('#count').textContent=list.childElementCount+' / '+index.rows.length;
   status.textContent=list.children.length?'불러온 질문 기준':'일치하는 질문이 없습니다.';
   track();
 }
 function scan(direction){clearTimeout(job);
   job=null;
   const fresh=ChatNavAdapter.extract(document,cidOf());
   const container=nav.container(fresh[0]?.node);
   const dirty=index.update(fresh,container,direction);
   if(fresh.length){
     const origin=container===document.scrollingElement?0:container.getBoundingClientRect?.().top||0;
     for(const {id,node} of fresh){
       const top=node.getBoundingClientRect().top;
       if((top>=origin-200&&top<=innerHeight+200)||!index.offsets.has(id)){
         index.offsets.set(id,container.scrollTop+top-Math.max(80,origin+16));
         index.offsetHeights?.set(id,container.scrollHeight);
       }
     }
   }
   if(dirty)persist();
   if(index.rows.length&&!host.isConnected){document.body.append(host);fit()}
   if(dirty)draw();else track();
 }
 function schedule(){if(!job)job=setTimeout(scan,120)}
 function route(){
   if(index.path===location.pathname)return;
   stop();lock.release();lastJumpFailed=false;clearTimeout(cacheTimer);clearTimeout(scrollScan);pageToken.clear();historyStack.length=0;back.hidden=true;
   index.reset(location.pathname);restore();search.value='';host.remove();fit();draw();schedule();
 }
 const observer=new MutationObserver(changes=>{
   route();
   if(job)return;
   for(const c of changes){
     if(c.target.closest?.('[data-message-author-role="assistant"]'))continue;
     if(c.target.parentElement?.closest(ChatNavAdapter.user)||c.target.matches?.(ChatNavAdapter.user)){schedule();return}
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
 rail.onmouseenter=()=>{clearTimeout(timer);timer=setTimeout(()=>show('float'),180)};
 rail.onmouseleave=()=>clearTimeout(timer);
 panel.onmouseenter=()=>clearTimeout(timer);
 panel.onmouseleave=()=>{if(!nav.busy&&mode==='float'&&shadow.activeElement!==search)timer=setTimeout(()=>show('mini'),280)};
 pin.onclick=()=>{show(mode==='pin'?'float':'pin');save()};
 $('#closeBtn').onclick=()=>{show('mini');save()};
 search.oninput=draw;
 shadow.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'&&shadow.activeElement===search)list.firstElementChild?.click();
   if(e.key==='Escape'){e.stopPropagation();if(search.value){search.value='';draw()}else{show('mini');save()}}};
 const grip=$('#grip');
 grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
 grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId)){width=Math.min(440,Math.max(240,innerWidth-e.clientX));fit()}};
 grip.onpointerup=save;
 show('mini');restore();scan();
 try{chrome.storage?.local?.get?.(['width','pinned'])?.then(p=>{width=p?.width||284;show(p?.pinned?'pin':'mini')})?.catch?.(()=>{})}catch{}
})();
