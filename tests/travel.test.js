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
