const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
global.ChatNavAdapter=require('../adapter.js');
test('session separates tabs, caps rows and conversations, clears and removes',async()=>{
 let send,close;
 const data={},session={get:async k=>k?{[k]:data[k]}:data,set:async v=>Object.assign(data,v),
 remove:async keys=>[keys].flat().forEach(k=>delete data[k])};
 vm.runInNewContext(fs.readFileSync(require.resolve('../worker.js'),'utf8'),{chrome:{
 storage:{session},runtime:{id:'ext',onMessage:{addListener:f=>send=f}},tabs:{onRemoved:{addListener:f=>close=f}}}});
 const request=(op,tab=1,path='/g/demo/c/a',rows)=>new Promise(resolve=>{
   assert.equal(send({op,type:'index',path,rows},{id:'ext',tab:{id:tab}},resolve),true);
 });
 await request('store',1,undefined,Array.from({length:1001},(_,i)=>({id:String(i),text:'x'.repeat(400)})));
 const saved=await request('load');
 assert.equal(saved.length,1000);assert.equal(saved[0].text.length,360);
 assert.equal((await request('load',2)).length,0);
 await request('clear');assert.equal((await request('load')).length,0);
 for(let i=0;i<10;i++)await request('store',1,'/c/'+i,[]);
 assert.equal(Object.keys(data).length,8);
 close(1);await request('load');assert.equal(Object.keys(data).length,0);
});
test('1000 questions remain ordered across sparse windows',()=>{
 const rows=Array.from({length:1000},(_,i)=>({id:String(i),text:'같은 질문'}));
 let merged=rows;
 for(let i=990;i>=0;i-=10)merged=ChatNavAdapter.merge(merged,rows.slice(i,i+10),-1);
 assert.deepEqual(merged,rows);
});
test('instant hint waits for matching remount',async()=>{
 let calls=0,landed=false;
 const el={isConnected:true,scrollTop:0,scrollTo:o=>{assert.equal(o.top,720);assert.equal(o.behavior,'instant')}};
 global.document={querySelector:()=>el};global.location={pathname:'/c/a'};
 global.getComputedStyle=()=>({});global.window={scrollBy(){}};
 const index=new ChatNavAdapter.QuestionIndex(location.pathname);
 index.rows=[{id:'target'}];index.offsets.set('target',720);
 const nav=require('../travel.js').createNavigator(index,{onStart(){},report(){},beforeLand(){},onLand(){landed=true},
 scan(){if(++calls===2)index.nodes.set('target',{isConnected:true,getBoundingClientRect:()=>({top:80}),scrollIntoView:o=>assert.equal(o.behavior,'instant')})}});
 await nav.travel('target');assert.ok(landed);assert.equal(calls,2);assert.equal(nav.busy,false);
});
test('missing question never starts a scroll walk',async()=>{
 const moves=[];
 const el={isConnected:true,scrollTop:0,scrollTo:o=>moves.push(o)};
 global.document={querySelector:()=>el};global.location={pathname:'/c/a'};
 global.getComputedStyle=()=>({});
 const index=new ChatNavAdapter.QuestionIndex(location.pathname);
 const nav=require('../travel.js').createNavigator(index,{onStart(){},scan(){},report(){}});
 assert.equal(await nav.travel('x'),false);
 assert.equal(moves.length,0);
 index.offsets.set('x',700);
 assert.equal(await nav.travel('x'),false);
 assert.deepEqual(moves,[{top:700,behavior:'instant'}]);
});
test('disjoint windows use numeric turn order and bounded geometry reads',()=>{
 const index=new ChatNavAdapter.QuestionIndex('/c/a');
 let reads=0;
 const rows=Array.from({length:1000},(_,order)=>({id:String(order),text:'x',order,node:{getBoundingClientRect(){reads++;return {top:(order-870)*200}}}}));
 const sc={scrollTop:0};
 index.update(rows.slice(500),sc);index.update(rows.slice(0,500),sc);
 assert.deepEqual(index.rows.map(r=>r.id),rows.map(r=>r.id));
 index.update(rows,sc);
 assert.equal(require('../travel.js').trackPosition(index),'870');
 assert.ok(reads<=10);
});
