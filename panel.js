(() => {
 const host=document.createElement('chatnav-panel');
 const shadow=host.attachShadow({mode:'closed'});
 shadow.innerHTML=`<style>
*{box-sizing:border-box}:host{all:initial;color-scheme:dark;--bg:#151515;--panel:#1e1e1e;--edge:#343434;--ink:#eeeeee;--muted:#aaaaaa;--accent:#fafafa;--active:#383838;--w:284px;color:var(--ink);margin:0;font:15px/1.8 system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
button,input,select{font:inherit;color:inherit;background:transparent;border:0;border-radius:7px;padding:6px 10px;cursor:pointer}button:hover,select:hover{background:var(--edge)}.row{display:flex;align-items:center;gap:6px}span{color:var(--muted);font-size:12px}input{min-width:0;cursor:text}
aside,nav{position:fixed;right:14px;top:50%;transform:translateY(-50%)}aside{background:var(--panel);width:min(var(--w),94vw);border:1px solid var(--edge);border-radius:15px;padding:10px;box-shadow:0 12px 50px #0003;font-size:13px}nav button{display:block;width:40px;height:16px;padding:0 6px}nav button:after{content:'';display:block;margin-left:auto;height:2px;border-radius:4px;background:var(--muted);width:13px}nav button.on:after{width:26px;background:var(--accent);height:3px}.row b{margin-right:auto;font-size:15px;padding-left:8px}#query{width:100%;background:var(--bg);margin:10px 0}#list{max-height:50vh;overflow:auto;scrollbar-width:thin}#list button{display:flex;text-align:left;width:100%;gap:9px;padding:5px 8px;line-height:1.6}em{font-style:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}#list .on{background:var(--active);color:var(--accent);box-shadow:inset 2px 0 var(--accent)}.on span{color:inherit}:host(.pinned) aside{top:60px;bottom:0;right:0;transform:none;border-radius:0;box-shadow:none}:host(.pinned) #list{max-height:calc(100dvh - 185px)}@media(min-width:900px){:host(.pinned) main{margin-right:var(--w)}:host(.pinned) #grip{position:absolute;left:-4px;top:0;bottom:0;width:8px;cursor:ew-resize}}@media(max-width:550px){header{gap:0}header button,select{padding:5px}nav{right:1px}article{width:82%}}
[hidden]{display:none!important}aside,nav{z-index:2147483600}nav{max-height:78vh;overflow:auto;scrollbar-width:none}nav button:after{box-shadow:0 0 1px #111}nav button.on:after{outline:1px solid #777}.row{display:flex;align-items:center}#status{display:block;padding:3px 8px;font-size:11px}#list button{align-items:baseline}#list em{min-width:0}#list span{flex-shrink:0}#grip{touch-action:none}aside{max-height:95dvh;overflow:auto}</style><nav aria-label="빠른 이동"></nav><aside><div id="grip"></div><div class="row"><b>내 질문 <span id="count"></span></b><button id="pin">고정</button><button id="closeBtn" aria-label="닫기">✕</button></div><input id="query" type="search" placeholder="질문 검색" aria-label="질문 검색"><div id="list"></div><span id="status" role="status"></span></aside>
`;
 const $=s=>shadow.querySelector(s), panel=$('aside'), rail=$('nav'), list=$('#list'), search=$('#query'), pin=$('#pin'), status=$('#status');
 let rows=[],nodes=new Map(),path=location.pathname,active,mode='mini',width=284,timer,job,raf,layout,previous;
 const save=()=>chrome.storage.local.set({width,pinned:mode==='pin'});
 function fit(){
   host.style.setProperty('--w',width+'px');
   if(layout){layout.style.marginRight=previous;layout=null}
   const main=document.querySelector('main');
   if(mode==='pin'&&innerWidth>=1050&&rows.length&&main&&main.clientWidth-width>=600){
     layout=main;previous=main.style.marginRight;main.style.marginRight=width+'px';
   }
 }
 function show(next){
   if(next==='mini')stop();clearTimeout(timer);mode=next;
   panel.hidden=mode==='mini';rail.hidden=!panel.hidden;
   host.classList.toggle('pinned',mode==='pin');
   pin.textContent=mode==='pin'?'고정 해제':'고정';
   fit();track();
   const hit=list.querySelector('.on');
   if(hit)list.scrollTop=hit.offsetTop-list.offsetTop-list.clientHeight/2;
 }
 function track(){
   const current=rows.filter(x=>nodes.has(x.id));
   let id=current[0]?.id??active;
   for(const x of current)if(nodes.get(x.id).getBoundingClientRect().top<=115)id=x.id;
   active=id;
   for(const b of shadow.querySelectorAll('[data-index]')){
     const on=rows[b.dataset.index]?.id===active;
     if(b.classList.contains('on')!==on)b.classList.toggle('on',on);
   }
 }
 let generation=0,busy=false,lastY,scroller;
 function stop(){generation++;busy=false}
 function container(){
   let p=nodes.values().next().value?.parentElement;
   while(p){
     if(p.scrollHeight>p.clientHeight&&/auto|scroll/.test(getComputedStyle(p).overflowY))return p;
     p=p.parentElement;
   }
   return document.querySelector('.thread-scroll-container')||document.scrollingElement||document.documentElement;
 }
 async function travel(id){
   stop();const token=generation;
   busy=true;clearTimeout(timer);
   const el=container(),reverse=getComputedStyle(el).flexDirection==='column-reverse';
   const saved=el.scrollTop,anchor=[...nodes].find(([,n])=>n.getBoundingClientRect().bottom>80);
   const offset=anchor?.[1].getBoundingClientRect().top;
   const cancelled=()=>token!==generation||path!==location.pathname||!el.isConnected;
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const read=d=>{scan(d);status.textContent=id?'질문을 찾는 중…':'전체 질문 탐색 중 · '+rows.length+'개'};
   const hit=()=>id!=null&&nodes.get(id)?.isConnected;
   const run=(dir,edge=false)=>ChatNavTravel.walk({el,reverse,read,stop:cancelled,wait,dir,hit,edge});
   const idx=k=>rows.findIndex(x=>x.id===k);
   let found=false,finished=false;
   try{
     if(id!=null){
       const dir=idx(id)<idx(nodes.keys().next().value)?-1:1;
       const end=idx(id)===0||idx(id)===rows.length-1;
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
         const origin=anchor&&nodes.get(anchor[0]);
         if(origin)el.scrollBy({top:origin.getBoundingClientRect().top-offset,behavior:'instant'});
         status.textContent=id?'질문 위치를 확인하지 못했습니다. 다시 선택해 주세요.':finished?'탐색 종료 · '+rows.length+'개 확인':'탐색 시간 초과 · 일부 질문만 확인';
       }
     }
     if(token===generation)busy=false;
   }
 }
 function jump(id){
   route();stop();scan();
   if(nodes.get(id)?.isConnected)return land(id);
   if(mode==='mini')show('float');
   travel(id);
 }
 chrome.runtime?.onMessage.addListener(msg=>{
   if(msg.type!=='chatnav-open')return;
   route();stop();scan();search.value='';
   if(!host.isConnected)document.body.append(host);
   show(mode==='pin'?'pin':'float');draw();search.focus({preventScroll:true});
   if(rows.length||location.pathname.includes('/c/'))travel(null);
   else status.textContent='현재 대화에 질문이 없습니다.';
 });
 window.addEventListener('wheel',e=>{if(busy&&e.target!==host){stop();status.textContent='탐색 중단'}},{capture:true,passive:true});
 function land(id){
   const el=nodes.get(id);
   if(mode!=='pin'||innerWidth<900)show('mini');
   el.scrollIntoView({block:'start',behavior:'instant'});
   let sc=el.parentElement;
   while(sc&&!(sc.scrollHeight>sc.clientHeight&&/auto|scroll/.test(getComputedStyle(sc).overflowY)))sc=sc.parentElement;
   const delta=el.getBoundingClientRect().top-Math.max(80,(sc?.getBoundingClientRect().top||0)+16);
   (sc||window).scrollBy({top:delta,behavior:'instant'});
   track();
 }
 function draw(){
   const scroll=list.scrollTop,miniScroll=rail.scrollTop;
   list.replaceChildren();rail.replaceChildren();
   const term=search.value.trim().toLowerCase();
   rows.forEach(({id,text},i)=>{
     const button=()=>{const b=document.createElement('button');b.dataset.index=i;b.title=text;b.setAttribute('aria-label',text);b.onclick=()=>jump(id);return b};
     rail.append(button());
     if(!text.toLowerCase().includes(term))return;
     const b=button(),n=document.createElement('span'),e=document.createElement('em');
     n.textContent=String(i+1).padStart(2,'0');e.textContent=text;
     
     b.append(n,e);list.append(b);
   });
   list.scrollTop=scroll;rail.scrollTop=miniScroll;
   $('#count').textContent=list.childElementCount+' / '+rows.length;
   status.textContent=list.children.length?'불러온 질문 기준':'일치하는 질문이 없습니다.';
   track();
 }
 function scan(direction){clearTimeout(job);
   job=null;
   const fresh=ChatNavAdapter.extract(document,location.pathname.match(/\/c\/([^/]+)/)?.[1]);
   const sc=container(),y=sc.scrollTop;
   const dir=direction||(sc===scroller&&y<lastY?-1:1);
   lastY=y;scroller=sc;
   const next=ChatNavTravel.combine(rows,fresh.map(({id,text})=>({id,text})),dir);
   const dirty=next.length!==rows.length||next.some((x,i)=>x.id!==rows[i]?.id||x.text!==rows[i]?.text);
   nodes=new Map(fresh.map(x=>[x.id,x.node]));
   rows=next;
   if(rows.length&&!host.isConnected){document.body.append(host);fit()}
   if(dirty)draw();else track();
 }
 function schedule(){if(!job)job=setTimeout(scan,100)}
 function route(){
   if(path===location.pathname)return;
   stop();scroller=null;lastY=undefined;active=undefined;path=location.pathname;rows=[];nodes.clear();search.value='';host.remove();fit();draw();schedule();
 }
 const observer=new MutationObserver(changes=>{
   route();
   for(const c of changes){
     if(c.target.parentElement?.closest(ChatNavAdapter.user)||c.target.matches?.(ChatNavAdapter.user)){schedule();return}
     for(const n of [...c.addedNodes,...c.removedNodes])if(n.nodeType===1&&n!==host&&(n.matches(ChatNavAdapter.user)||n.querySelector(ChatNavAdapter.user))){schedule();return}
   }
 });
 observer.observe(document.body,{childList:true,subtree:true,characterData:true});
 window.navigation?.addEventListener('currententrychange',route);
 window.addEventListener('popstate',route);
 window.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;track()})},true);
 window.addEventListener('resize',fit);
 rail.onkeydown=e=>{if(e.key==='ArrowLeft'){show('float');search.focus()}};
 rail.onmouseenter=()=>{clearTimeout(timer);timer=setTimeout(()=>show('float'),180)};
 rail.onmouseleave=()=>clearTimeout(timer);
 panel.onmouseenter=()=>clearTimeout(timer);
 panel.onmouseleave=()=>{if(!busy&&mode==='float'&&shadow.activeElement!==search)timer=setTimeout(()=>show('mini'),280)};
 pin.onclick=()=>{show(mode==='pin'?'float':'pin');save()};
 $('#closeBtn').onclick=()=>{show('mini');save()};
 search.oninput=draw;
 shadow.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();if(search.value){search.value='';draw()}else{show('mini');save()}}};
 const grip=$('#grip');
 grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
 grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId)){width=Math.min(440,Math.max(240,innerWidth-e.clientX));fit()}};
 grip.onpointerup=save;
 show('mini');scan();
 chrome.storage.local.get(['width','pinned']).then(p=>{width=p.width||284;show(p.pinned?'pin':'mini')});
})();
