const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const chrome=process.env.CHROME_BIN||'/usr/bin/google-chrome';
// The turn layout ChatGPT showed in December 2026: one box per question and answer, only the boxes
// near the view are mounted, answers render late, and the conversation left behind stays hidden.
test('Chrome: turn-box layout with a hidden conversation, a file-only question and late answers',
 {skip:!process.env.GITHUB_ACTIONS&&!fs.existsSync(chrome)},()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chatnav-'));
 try{
 const scripts=require('../manifest.json').content_scripts[0].js.map(name=>
   '<script>'+(name==='panel.js'?'(function(chrome){':'')+fs.readFileSync(path.join(__dirname,'..',name),'utf8')+(name==='panel.js'?'})({storage:{local:{get:async()=>({pinned:true})}}});':'')+'</script>').join('\n');
 const html=`<!doctype html><meta charset=utf-8><style>body{margin:0;font:16px/1.5 sans-serif}main{height:600px;overflow:auto;overflow-anchor:none}
 [data-user-message-bubble],.card{height:80px}.answer{overflow:hidden}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden}</style>
 <div style="display:none"><div class="thread-scroll-container" style="height:300px;overflow:auto">
  <div data-turn-key="old0"><div data-chatgpt-search-unit-key="old0:0:user"><div data-user-message-bubble>Old question</div></div>
  <div data-chatgpt-selection-conversation-id="old">old answer</div></div></div></div>
 <aside><div data-turn-key="stray"><div data-chatgpt-search-unit-key="stray:0:user"><div data-user-message-bubble>Stray question</div></div>
  <div data-chatgpt-selection-conversation-id="other"></div></div></aside>
 <main class="thread-scroll-container"></main><output></output><script>
 const root=document.querySelector('main'),out=document.querySelector('output');
 window.onerror=m=>out.textContent=m;
 const cid=location.pathname.split('/').pop();
 const attach=Element.prototype.attachShadow;let ui;
 Element.prototype.attachShadow=function(options){return ui=attach.call(this,options)};
 const heights=[1500,3000,6000,2500,9000,7000,8000,900];
 const slots=heights.map((h,i)=>{const s=document.createElement('div');s.style.minHeight='200px';root.append(s);return s});
 const make=i=>{
   const t=document.createElement('div');t.dataset.turnKey='u'+i;
   const q=i?'<div data-user-message-bubble>Question '+i+'</div>':'<div class="card">notes.txt<span>문서</span></div>';
   t.innerHTML='<div data-chatgpt-search-unit-key="u'+i+':0:user">'+q+'</div><div data-chatgpt-selection-conversation-id="'+cid+'">'+
     '<div data-chatgpt-search-unit-key="u'+i+':2:assistant"><h3 class="sr-only">ChatGPT</h3><div class="answer"></div></div></div>';
   return t;
 };
 const since=new Map();
 function mount(){
   slots.forEach((s,i)=>{
     const r=s.getBoundingClientRect(),near=r.bottom>-800&&r.top<1400,turn=s.firstChild;
     if(near&&!turn){s.append(make(i));since.set(i,performance.now())}
     else if(!near&&turn){
       // Like the page: the answer is forgotten, but the view stays still when that happens above it.
       // Read the position first: removing content can clamp it.
       const lost=s.offsetHeight-200,above=r.bottom<0,y=root.scrollTop;
       turn.remove();
       if(above)root.scrollTop=y-lost;
     }
   });
 }
 let last=0,slow=false;
 function render(){
   if(performance.now()-last<400)return;
   const i=slots.findIndex((s,i)=>s.firstChild&&!s.firstChild.dataset.done&&performance.now()-since.get(i)>(slow&&i===7?5000:500));
   if(i<0)return;
   const t=slots[i].firstChild,a=t.querySelector('.answer');
   // As on the page, the view stays still for a turn well above it, but not for the one just before.
   const next=slots[i+1],far=next&&next.getBoundingClientRect().top<root.getBoundingClientRect().top;
   const before=slots[i].offsetHeight;
   a.style.height=heights[i]+'px';a.innerHTML='<h2>Shown '+i+'</h2>';t.dataset.done='1';last=performance.now();
   if(far)root.scrollTop+=slots[i].offsetHeight-before;
   // A block near the top of the answer folds away later. The page moves the view to keep what is on
   // screen and only updates the total scroll height a moment afterwards.
   if(slow&&i===7){
     a.style.height=(heights[i]+130)+'px';
     setTimeout(()=>{
       const y=root.scrollTop,late=document.createElement('div');late.style.height='130px';root.append(late);
       a.style.height=heights[i]+'px';root.scrollTop=y-130;
       setTimeout(()=>late.remove(),400);
     },2500);
   }
 }
 setInterval(()=>{mount();render()},40);mount();
 const user=(id,parent,text,files)=>[id,{id,parent,message:{id,author:{role:'user'},content:{content_type:'text',parts:[text]},metadata:files?{attachments:files}:{}}}];
 const chain=[];let parent='root';
 for(const i of [0,1,2,3,'ghost',4,5,6,7]){
   const id=i==='ghost'?'ghost':'u'+i;
   chain.push(user(id,parent,i===0?'':i==='ghost'?'Ghost':'Question '+i,i===0?[{name:'notes.txt',mime_type:'text/plain'}]:null));
   chain.push(['a'+i,{id:'a'+i,parent:id,message:{id:'a'+i,author:{role:'assistant'},content:{content_type:'text',parts:['## Topic '+i]}}}]);
   parent='a'+i;
 }
 const data={current_node:parent,mapping:Object.fromEntries([['root',{id:'root'}],...chain])};
 window.fetch=async url=>({ok:true,json:async()=>String(url).includes('session')?{accessToken:'t'}:data});
 </script>`+scripts+`
 <script>
 (async()=>{
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 const items=()=>[...ui.querySelectorAll('#list .item')];
 // Where row i's question sits in the view, or null when it is not mounted.
 const at=i=>{const n=root.querySelector('[data-turn-key="u'+i+'"] :is([data-user-message-bubble],.card)');return n?Math.round(n.getBoundingClientRect().top):null};
 const onTop=y=>y!==null&&y>=60&&y<=150;
 // The turn at the top of the view and how far it starts from there.
 const spot=()=>{const t=[...root.querySelectorAll('[data-turn-key]')].find(t=>t.getBoundingClientRect().bottom>80);return t?[t.dataset.turnKey,Math.round(t.getBoundingClientRect().top)]:['none',0]};
 const until=async(done,ms)=>{for(let t=0;t<ms&&!done();t+=200)await pause(200)};
 const r={};
 await pause(600);
 r.list=items().map(b=>b.querySelector('em').textContent).join('|');
 // Reading in the middle of a long answer, then asking for a question that never appears.
 items()[3].click();await pause(9000);
 root.scrollTop+=1200;await pause(4000);
 const before=spot();
 items()[4].click();await pause(500);
 await until(()=>ui.querySelector('#status').textContent.includes('못'),150000);await pause(9000);
 const after=spot();
 r.failureReturns=before[0]===after[0]&&Math.abs(before[1]-after[1])<=20;
 items()[0].click();await pause(9000);
 r.fileOnly=onTop(at(0));
 // The title on screen replaces the listed one, skipping the screen-reader heading before it.
 r.title=items()[0].querySelector('small')?.textContent;
 // From the top, where the long answer just before the target has to render again.
 root.scrollTop=0;await pause(3000);
 items()[6].click();await pause(9000);
 r.lateAnswers=onTop(at(5));
 ui.querySelector('#back').click();await pause(9000);
 r.back=onTop(at(0));
 items()[3].click();await pause(1000);
 // The reader wheels away while answers are still filling in: the view is not pulled back.
 root.dispatchEvent(new WheelEvent('wheel',{bubbles:true}));root.scrollTop+=1000;await pause(3000);
 r.scrollKept=!onTop(at(3));
 // Back to the very end of the conversation, where the last answer is now slow to render.
 const gap=()=>Math.round(root.scrollHeight-root.clientHeight-root.scrollTop);
 for(let k=0;k<6;k++){root.scrollTop=root.scrollHeight;await pause(3000)}
 const atEnd=gap();
 items()[0].click();await pause(9000);
 slow=true;
 ui.querySelector('#back').click();await pause(20000);
 r.backToEnd=[atEnd,gap()];
 out.textContent=JSON.stringify(r);
 })().catch(e=>out.textContent=String(e))
 </script>`;
 // The conversation id comes from the path, as it does on chatgpt.com.
 fs.mkdirSync(path.join(tmp,'c'));
 const file=path.join(tmp,'c','conv1.html');
 fs.writeFileSync(file,html);
 const dom=execFileSync(chrome,['--headless','--disable-gpu','--window-size=1300,900','--user-data-dir='+path.join(tmp,'profile'),'--virtual-time-budget=240000','--dump-dom','file://'+(process.platform==='win32'?'/':'')+file.replace(/\\/g,'/')],{encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']});
 const result=dom.match(/<output>(.*?)<\/output>/)?.[1];
 console.log('Turn layout result',result);
 assert.deepEqual(JSON.parse(result),{
   list:'notes.txt|Question 1|Question 2|Question 3|Ghost|Question 4|Question 5|Question 6|Question 7',
   failureReturns:true,fileOnly:true,title:'Shown 0',lateAnswers:true,back:true,scrollKept:true,backToEnd:[0,0]});
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
