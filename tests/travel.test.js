const test=require('node:test'),assert=require('node:assert/strict');
global.ChatNavAdapter=require('../adapter.js');
const {walk,logical,combine}=require('../travel.js');
for(const reverse of [false,true])for(const edge of [false,true]){
 test('8 → 1 → 8 reverse='+reverse+' edge='+edge,async()=>{
 const el={clientHeight:500,scrollHeight:4000,scrollTop:reverse?0:3500,scrollTo({top}){this.scrollTop=top}};
 let visible,rows=Array.from({length:8},(_,i)=>({id:i+1}));
 for(const id of [1,8]){
 const result=await walk({el,reverse,dir:id===1?-1:1,edge,stop:()=>false,wait:async()=>{},hit:()=>visible===id,read:d=>{
 visible=1+Math.floor(logical(el,reverse).y/500);
 rows=combine(rows,[{id:visible}],d);
 }});
 assert.equal(result,'found');assert.equal(visible,id);assert.equal(rows.length,8);
 }
 });
}
test('disjoint windows both directions',()=>{
 let rows=[{id:2}];rows=combine(rows,[{id:1}],-1);rows=combine(rows,[{id:3}],1);
 assert.deepEqual(rows.map(x=>x.id),[1,2,3]);
});
test('cancel before scroll',async()=>assert.equal(await walk({stop:()=>true}),'stopped'));
test('all 256 visible subsets keep the eight indexed questions in order',()=>{
 const original=Array.from({length:8},(_,i)=>({id:i+1,text:'진행'}));
 let index=original;
 for(let mask=0;mask<256;mask++){
   index=combine(index,original.filter((_,i)=>mask&(1<<i)),mask%2?1:-1);
   assert.deepEqual(index,original);
 }
});
test('overlapping windows with new endpoints retain the unseen middle',()=>{
 const batch=s=>[...s].map(id=>({id}));
 let index=batch('234567');
 for(const s of ['123','678','18','12','78','18'])index=combine(index,batch(s),1);
 assert.deepEqual(index,batch('12345678'));
});
// A thread of `heights`; a question is mounted while its top is within `win` px of the view.
function thread(heights,win){
 const tops=[];let y=0;for(const h of heights){tops.push(y);y+=h}
 const el={clientHeight:600,scrollHeight:y,scrollTop:0,scrollTo({top}){this.scrollTop=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,top))}};
 const mounted=()=>tops.map((t,i)=>[t,i]).filter(([t])=>t>el.scrollTop-win&&t<el.scrollTop+el.clientHeight+win).map(([,i])=>i);
 return {el,mounted};
}
test('adaptive walk grows its step yet reads every question',async()=>{
 const {el,mounted}=thread(Array.from({length:60},(_,i)=>i%7===3?6000:700),1200);
 const read=new Set();let steps=0;
 const r=await walk({el,reverse:false,dir:1,stop:()=>false,wait:async()=>{steps++},hit:()=>false,
  read:()=>{for(const i of mounted())read.add(i)},seen:mounted,complete:true});
 assert.equal(r,'edge');assert.equal(read.size,60);
 const fixed=Math.ceil(el.scrollHeight/(600*.76));
 assert.ok(steps<fixed*0.6,steps+' waits vs '+fixed+' fixed steps');
});
test('adaptive walk backs off when a step jumps past the questions it read',async()=>{
 // A tight mount window: a grown step would skip short questions without the back-off.
 const {el,mounted}=thread(Array.from({length:80},(_,i)=>i%10===0?5000:300),200);
 const read=new Set();
 await walk({el,reverse:false,dir:1,stop:()=>false,wait:async()=>{},hit:()=>false,
  read:()=>{for(const i of mounted())read.add(i)},seen:mounted,complete:true});
 assert.equal(read.size,80);
});
