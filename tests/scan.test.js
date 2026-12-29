const test=require('node:test'),assert=require('node:assert/strict');
const {extract,QuestionIndex}=require('../adapter.js');
const {createNavigator}=require('../travel');
test('updating a long thread builds the row id set once per update, not once per bubble',()=>{
 const idx=new QuestionIndex('/c/x');
 const fresh=Array.from({length:2000},(_,i)=>({id:'m'+i,text:'q'+i,node:{isConnected:true}}));
 idx.update(fresh,{scrollTop:0},1);
 // Count id reads instead of timing: a busy machine cannot change the count, while a set rebuilt
 // for each bubble reads every row 2000 times over.
 let reads=0;
 for(const row of idx.rows){const id=row.id;Object.defineProperty(row,'id',{enumerable:true,get(){reads++;return id}})}
 idx.update(fresh,{scrollTop:0},1);
 assert.ok(reads>=2000&&reads<=2000*10,'one update of 2000 rows read row ids '+reads+' times');
 idx.fold('m1','m0');
 assert.equal(idx.rowIds().has('m1'),false,'a fold replaces rows and the Set follows');
});
test('a bubble nested in another match is skipped without walking ancestors',()=>{
 const el=(id,text,kids=[],first=false)=>({id,textContent:text,kids,
  contains(n){return n===this||this.kids.some(k=>k.contains(n))},
  closest:()=>null,querySelector:()=>null,getAttribute:k=>k==='data-message-id'?id:null,
  get parentElement(){return {closest(){if(first)return null;throw new Error('ancestor walk')}}}});
 // Only the very first match has no earlier match to compare with.
 const inner=el('b','inner'),outer=el('a','outer',[inner],true),next=el('c','next');
 const root={querySelectorAll:()=>[outer,inner,next],querySelector:()=>null};
 assert.deepEqual(extract(root,'cid').map(r=>r.id),['a','c']);
});
test('the scroll container is reused while it still scrolls and holds the target',()=>{
 global.location={pathname:'/c/x'};
 let styles=0;
 global.getComputedStyle=()=>{styles++;return {overflowY:'auto'}};
 const sc={isConnected:true,scrollHeight:5000,clientHeight:600,contains:n=>n.inside};
 const mid={parentElement:sc,scrollHeight:0,clientHeight:0};
 const node={isConnected:true,inside:true,parentElement:{parentElement:mid,scrollHeight:0,clientHeight:0}};
 global.document={scrollingElement:{},querySelector:()=>null};
 const nav=createNavigator({path:'/c/x',nodes:new Map([['x',node]]),offsets:new Map(),rows:[]},{scan(){},onStart(){},beforeLand(){},onLand(){},report(){}});
 assert.equal(nav.container(node),sc);
 styles=0;
 assert.equal(nav.container(node),sc);
 assert.equal(styles,1,'only the cached scroller is re-checked');
 sc.scrollHeight=600;// it no longer scrolls: look again
 assert.notEqual(nav.container(node),sc);
});
