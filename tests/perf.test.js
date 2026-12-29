const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {execFile}=require('node:child_process');
const {QuestionIndex}=require('../adapter.js');
const chrome=process.env.CHROME_BIN||'/usr/bin/google-chrome';
test('the worker reads every stored conversation once, not on each store',async()=>{
 let send,close,full=0;
 // Left by an earlier run of the worker: it still counts toward the limit and is dropped first.
 const data={'chatnav:v2:1:/c/old':{rows:[],at:1}},session={
  get:async k=>{if(k)return {[k]:data[k]};full++;return {...data}},
  set:async v=>Object.assign(data,v),remove:async keys=>[keys].flat().forEach(k=>delete data[k])};
 vm.runInNewContext(fs.readFileSync(require.resolve('../worker.js'),'utf8'),{chrome:{
  storage:{session},runtime:{id:'ext',onMessage:{addListener:f=>send=f}},tabs:{onRemoved:{addListener:f=>close=f}}}});
 const request=(op,path,rows)=>new Promise(done=>send({op,type:'index',path,rows},{id:'ext',tab:{id:1}},done));
 for(let i=0;i<8;i++)await request('store','/c/'+i,[]);
 assert.equal(Object.keys(data).length,8);
 assert.equal('chatnav:v2:1:/c/old' in data,false);
 close(1);await request('load','/c/0');
 assert.equal(Object.keys(data).length,0);
 assert.equal(full,1);
});
test('the place of a question follows every change of the list',()=>{
 const index=new QuestionIndex('/c/x');
 index.rows=[{id:'a'},{id:'b'},{id:'c'}];
 assert.equal(index.positionOf('c'),2);
 assert.equal(index.positionOf('x'),-1);
 index.fold('b','a');
 assert.equal(index.positionOf('c'),1);
});
// The list is laid out on its own once it is long, so its box must not collapse in either mode.
test('Chrome: long and short lists fill the panel, and every match ends up marked',
 {skip:!process.env.GITHUB_ACTIONS&&!fs.existsSync(chrome)},async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'chatnav-'));
 try{
 const scripts=require('../manifest.json').content_scripts[0].js.map(name=>
   '<script>'+(name==='panel.js'?'(function(chrome){':'')+fs.readFileSync(path.join(__dirname,'..',name),'utf8')+(name==='panel.js'?'})({storage:{local:{get:async()=>({pinned:true}),set:async()=>{}}}});':'')+'</script>').join('\n');
 const html=`<!doctype html><meta charset=utf-8><style>body{margin:0}main{height:600px;overflow:auto}article{height:100px}</style>
 <main class="thread-scroll-container"></main><output></output><script>
 const root=document.querySelector('main'),out=document.querySelector('output');
 window.onerror=m=>out.textContent=m;
 const attach=Element.prototype.attachShadow;let ui;
 Element.prototype.attachShadow=function(options){return ui=attach.call(this,options)};
 for(let i=0;i<300;i++){
   const a=document.createElement('article');a.dataset.testid='conversation-turn-'+(2*i+1);a.dataset.turnId='u'+i;
   const b=document.createElement('div');b.dataset.messageAuthorRole='user';b.textContent='Question '+i+(i<3?' rare':'');a.append(b);root.append(a);
 }
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 </script>`+scripts+`
 <script>
 (async()=>{
 await pause(400);
 const $=s=>ui.querySelector(s),q=$('#query'),aside=$('aside'),list=$('#list'),r={};
 const type=async v=>{q.value=v;q.dispatchEvent(new Event('input'));await pause(300)};
 const full=()=>Math.round(Math.min(innerHeight*.78,720));
 const marks=()=>[...ui.querySelectorAll('#list mark')].filter(m=>m.closest('.item').style.display!=='none').length;
 // The current question's row is inside the visible part of the list.
 const inView=()=>{const a=ui.querySelector('#list .on').getBoundingClientRect(),b=list.getBoundingClientRect();return a.top>=b.top-1&&a.bottom<=b.bottom+1};
 // What is left of the panel after its other parts belongs to the list.
 const fills=()=>Math.abs($('.foot').getBoundingClientRect().top-list.getBoundingClientRect().bottom-6)<=1&&list.clientHeight>300;
 r.pinned=fills();
 $('#pin').click();await pause(100);
 r.floating=[Math.round(aside.offsetHeight)-full(),fills()];
 await type('question');r.all=marks();
 await type('rare');r.few=[marks(),aside.offsetHeight<full()/2,list.clientHeight>=80];
 await type('');r.cleared=[marks(),Math.round(aside.offsetHeight)-full()];
 // The highlight follows the page and never stays behind on an earlier row.
 root.scrollTop=5000;await pause(400);await type('question 1');await type('');
 root.scrollTop=root.scrollHeight;await pause(400);
 await type('question 2');r.current=[inView()];await type('');r.current.push(inView());
 r.active=ui.querySelectorAll('#list .on').length;
 out.textContent=JSON.stringify(r);
 })().catch(e=>out.textContent=String(e))
 </script>`;
 const file=path.join(tmp,'test.html');
 fs.writeFileSync(file,html);
 const dom=await new Promise((done,fail)=>execFile(chrome,['--headless','--disable-gpu','--window-size=1300,900','--user-data-dir='+path.join(tmp,'profile'),'--virtual-time-budget=8000','--dump-dom','file://'+(process.platform==='win32'?'/':'')+file.replace(/\\/g,'/')],{encoding:'utf8',timeout:90000,maxBuffer:1e8},(e,stdout)=>e?fail(e):done(stdout)));
 const result=dom.match(/<output>(.*?)<\/output>/)?.[1];
 assert.deepEqual(JSON.parse(result),{pinned:true,floating:[0,true],all:300,few:[3,true,true],cleared:[0,0],current:[true,true],active:1});
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
