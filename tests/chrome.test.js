const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const chrome=process.env.CHROME_BIN||'/usr/bin/google-chrome';
test('Chrome: seven real panel clicks after answer growth and delayed remounts',
 {skip:!process.env.GITHUB_ACTIONS&&!fs.existsSync(chrome)},()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chatnav-'));
 try{
 const scripts=require('../manifest.json').content_scripts[0].js.map(name=>
   '<script>'+ (name==='panel.js'?'(function(chrome){':'')+fs.readFileSync(path.join(__dirname,'..',name),'utf8')+(name==='panel.js'?'})({storage:{local:{get:async()=>({pinned:true})}}});':'')+'</script>').join('\n');
 const html=`<!doctype html><style>body{margin:0}main{height:600px;overflow:auto;overflow-anchor:none;padding-top:100px}article{height:950px}</style>
 <main class="thread-scroll-container"></main><output></output><script>
 const root=document.querySelector('main'),out=document.querySelector('output');
 window.onerror=m=>out.textContent=m;
 const attach=Element.prototype.attachShadow;
 let ui;
 Element.prototype.attachShadow=function(options){return ui=attach.call(this,options)};
 const turns=Array.from({length:7},(_,i)=>{
   const a=document.createElement('article');
   a.dataset.testid='conversation-turn-'+(2*i+1);
   a.dataset.turnId='u'+i;
   const b=document.createElement('div');
   b.dataset.messageAuthorRole='user';b.textContent='Question '+(i+1);
   a.append(b);root.append(a);return [a,b];
 });
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 </script>`+scripts+`
 <script>
 (async()=>{
 await pause(200);
 turns[0][0].style.height='2500px';
 turns[3][0].style.height='2100px';
 root.scrollTop=root.scrollHeight;
 const since=new Map();
 function mount(){
  for(const [a,b] of turns){
    const y=a.getBoundingClientRect().top;
    if(y < -300 || y > 700){b.remove();since.delete(a)}
    else if(!b.isConnected){
      if(!since.has(a))since.set(a,Date.now());
      if(Date.now()-since.get(a)>=(a===turns[2][0]?420:30))a.append(b);
    }
  }
 }
 mount();setInterval(mount,20);await pause(240);
 const results=[];
 for(const n of [3,6,1,7,2,5,4]){
   const buttons=ui.querySelectorAll('#list button');
   if(buttons.length!==7)throw Error('list size '+buttons.length);
   buttons[n-1].click();
   await pause(1250);
   const bubble=turns[n-1][1],top=bubble.getBoundingClientRect().top;
   results.push(n+':'+(bubble.isConnected&&top>=60&&top<=150?'ok':'miss'));
   out.textContent=results.join(',');
 }
 })().catch(e=>out.textContent=String(e))
 </script>`;
 const file=path.join(tmp,'test.html');
 fs.writeFileSync(file,html);
 // CI runners can take tens of seconds just to start headless Chrome; the page itself runs on virtual time.
 const dom=execFileSync(chrome,['--headless','--disable-gpu','--user-data-dir='+tmp,'--virtual-time-budget=11500','--dump-dom','file://'+file],{encoding:'utf8',timeout:90000,stdio:['ignore','pipe','pipe']});
 const result=dom.match(/<output>(.*?)<\/output>/)?.[1];
 console.log('Panel result',result);
 assert.equal(result,'3:ok,6:ok,1:ok,7:ok,2:ok,5:ok,4:ok');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
