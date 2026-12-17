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
const timed=async fn=>{const t=Date.now();const r=await fn();return {r,ms:Date.now()-t}};
test('a mounted question lands within a few frames',async()=>{
 const {nav,sc}=setup();
 const {r,ms}=await timed(()=>nav.travel('x'));
 assert.equal(r,true);assert.equal(sc.scrollTop,820);
 assert.ok(ms<120,'landed in '+ms+'ms');
});
test('the first question lands at once even when it sits above the alignment line',async()=>{
 // At scrollTop 0 a short bubble at y=20 can never reach the 80px line.
 const {nav,sc,lands}=setup({at:20,height:30});
 const {r,ms}=await timed(()=>nav.travel('x'));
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
