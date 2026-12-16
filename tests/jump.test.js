const test=require('node:test'),assert=require('node:assert/strict');
const {createNavigator}=require('../travel');
function setup(){
 global.location={pathname:'/c/x'};
 global.getComputedStyle=()=>({overflowY:'auto'});
 const make=()=>({scrollTop:0,isConnected:true,clientHeight:600,scrollHeight:5000,
 getBoundingClientRect:()=>({top:0,bottom:600}),
 scrollTo({top}){this.scrollTop=top},scrollBy({top}){this.scrollTop+=top}});
 const wrong=make(),right=make();
 global.document={querySelector:()=>right,scrollingElement:wrong};
 const node={isConnected:true,parentElement:right,getBoundingClientRect:()=>({top:900-right.scrollTop,bottom:940-right.scrollTop})};
 const index={path:location.pathname,nodes:new Map([['other',{parentElement:wrong}],['x',node]]),offsets:new Map(),rows:[]};
 let scans=0,lands=0;
 const nav=createNavigator(index,{scan(){scans++},onStart(){},beforeLand(){},onLand(){lands++},report(){}});
 return {nav,wrong,right,index,node,stats:()=>({scans,lands})};
}
test('target uses its own scroll parent',async()=>{
 const {nav,wrong,right}=setup();
 await nav.travel('x');assert.equal(right.scrollTop,820);assert.equal(wrong.scrollTop,0);
});
test('clamped or ignored movement cannot report success',async()=>{
 const {nav,right,stats}=setup();right.scrollBy=()=>{};
 assert.equal(await nav.travel('x'),false);assert.equal(stats().lands,0);
});
test('stale offset restores origin and bounds rescans',async()=>{
 const {nav,index,right,stats}=setup();index.nodes.clear();index.offsets.set('x',3000);
 right.scrollTop=230;assert.equal(await nav.travel('x'),false);
 assert.equal(right.scrollTop,230);assert.ok(stats().scans<=2);
});
test('cancelled lookup cannot move the next selection',async()=>{
 const {nav,index,right}=setup();index.nodes.clear();index.offsets.set('x',3000);
 const pending=nav.travel('x');nav.stop();right.scrollTop=200;
 assert.equal(await pending,false);assert.equal(right.scrollTop,200);
});
test('layout shift gets one bounded adjustment',async()=>{
 const {nav,right,node}=setup();
 let calls=0;
 right.scrollBy=({top})=>{right.scrollTop+=top;if(++calls===1)right.scrollTop-=180};
 assert.equal(await nav.travel('x'),true);assert.equal(calls,2);
 assert.equal(node.getBoundingClientRect().top,80);
});
