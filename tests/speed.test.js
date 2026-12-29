const test=require('node:test'),assert=require('node:assert/strict');
const {createNavigator}=require('../travel');
// One scroller, one question bubble at `at` px in content coordinates.
function setup({at=900,height=40,scrollHeight=5000}={}){
 global.location={pathname:'/c/x'};
 global.getComputedStyle=()=>({overflowY:'auto'});
 const sc={scrollTop:0,isConnected:true,clientHeight:600,scrollHeight,
  getBoundingClientRect:()=>({top:0,bottom:600}),
  scrollTo({top}){this.scrollTop=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,top))},
  scrollBy({top}){this.scrollTo({top:this.scrollTop+top})}};
 global.document={querySelector:()=>sc,scrollingElement:{}};
 const node={isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:at-sc.scrollTop,bottom:at+height-sc.scrollTop})};
 const index={path:location.pathname,nodes:new Map([['x',node]]),offsets:new Map(),rows:[{id:'x'}]};
 let lands=0;
 const nav=createNavigator(index,{scan(){},onStart(){},beforeLand(){},onLand(){lands++},report(){}});
 return {nav,sc,node,lands:()=>lands};
}
// A virtual clock: the time counted is the waiting the navigator asks for, so a busy machine cannot
// change it. Timers stay mocked until the test ends.
async function timed(t,fn){
 t.mock.timers.enable({apis:['setTimeout']});
 let done=false,ms=0;
 const run=fn().finally(()=>done=true);
 for(;;){
  await new Promise(setImmediate);
  if(done)return {r:await run,ms};
  if(ms>=10000)throw new Error('still travelling after '+ms+'ms');
  t.mock.timers.tick(1);ms++;
 }
}
test('a mounted question lands within a few frames',async t=>{
 const {nav,sc}=setup();
 const {r,ms}=await timed(t,()=>nav.travel('x'));
 assert.equal(r,true);assert.equal(sc.scrollTop,820);
 assert.ok(ms<120,'landed in '+ms+'ms');
});
test('the first question lands at once even when it sits above the alignment line',async t=>{
 // At scrollTop 0 a short bubble at y=20 can never reach the 80px line.
 const {nav,sc,lands}=setup({at:20,height:30});
 const {r,ms}=await timed(t,()=>nav.travel('x'));
 assert.equal(r,true);assert.equal(sc.scrollTop,0);assert.equal(lands(),1);
 assert.ok(ms<120,'landed in '+ms+'ms');
});
test('a late reflow after landing is re-aligned once',async()=>{
 let at=900;
 const s=setup();
 s.node.getBoundingClientRect=()=>({top:at-s.sc.scrollTop,bottom:at+40-s.sc.scrollTop});
 assert.equal(await s.nav.travel('x'),true);
 at+=300;// an image above the question finished loading
 await new Promise(r=>setTimeout(r,220));
 assert.equal(s.node.getBoundingClientRect().top,80);
});
test('post-landing correction leaves a user scroll alone',async()=>{
 let at=900;
 const s=setup();
 s.node.getBoundingClientRect=()=>({top:at-s.sc.scrollTop,bottom:at+40-s.sc.scrollTop});
 assert.equal(await s.nav.travel('x'),true);
 at+=300;s.sc.scrollTop+=500;
 await new Promise(r=>setTimeout(r,500));
 assert.equal(s.sc.scrollTop,1320);
});
// A virtualized thread: a question's bubble exists only while it is within 1500px of the view.
function virtual({questions,scrollHeight=20000}){
 global.location={pathname:'/c/x'};
 global.getComputedStyle=()=>({overflowY:'auto'});
 global.CSS={escape:s=>s};
 const sc={scrollTop:0,isConnected:true,clientHeight:600,scrollHeight,
  getBoundingClientRect:()=>({top:0,bottom:600}),
  scrollTo({top}){this.scrollTop=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,top))},
  scrollBy({top}){this.scrollTo({top:this.scrollTop+top})}};
 const near=at=>Math.abs(at-sc.scrollTop)<1500;
 const nodes=new Map(),turns=new Map();
 for(const q of questions){
  nodes.set(q.id,{parentElement:sc,get isConnected(){return near(q.at)},getBoundingClientRect:()=>({top:q.at-sc.scrollTop,bottom:q.at+40-sc.scrollTop})});
  if(q.turn!==undefined)turns.set('conversation-turn-'+q.turn,{isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:q.at-sc.scrollTop,bottom:q.at+40-sc.scrollTop})});
 }
 global.document={scrollingElement:{},querySelector:s=>{const m=/data-testid="([^"]+)"/.exec(s);return m?turns.get(m[1])||null:/data-message-id|data-turn/.test(s)?null:sc},querySelectorAll:()=>[]};
 const index={path:location.pathname,nodes,offsets:new Map(),offsetHeights:new Map(),
  rows:questions.map(({id,order})=>({id,order}))};
 const nav=createNavigator(index,{scan(){},onStart(){},beforeLand(){},onLand(){},report(){}});
 return {nav,sc,index};
}
test('an API row between numbered rows is reached through its implied turn number',async t=>{
 // Rows from the API list have no turn number; neighbours 3 and 7 imply 5 for the middle one.
 const {nav,sc}=virtual({questions:[
  {id:'a',at:200,order:3,turn:3},{id:'x',at:16080,turn:5},{id:'b',at:19000,order:7,turn:7}]});
 const {r,ms}=await timed(t,()=>nav.travel('x'));
 assert.equal(r,true);assert.equal(sc.scrollTop,16000);
 assert.ok(ms<200,'landed in '+ms+'ms');
});
test('a stale cached offset is rescaled into the estimate instead of dropped',async t=>{
 // Saved at height 16000; the thread is now 20000 tall, so 12800 maps to 16000.
 const {nav,sc,index}=virtual({questions:[{id:'a',at:200},{id:'x',at:16080},{id:'b',at:19000}]});
 index.offsets.set('x',12800);index.offsetHeights.set('x',16000);
 const {r,ms}=await timed(t,()=>nav.travel('x'));
 assert.equal(r,true);assert.equal(sc.scrollTop,16000);
 assert.ok(ms<250,'landed in '+ms+'ms');
});
