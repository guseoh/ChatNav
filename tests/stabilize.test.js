const test=require('node:test'),assert=require('node:assert/strict');
const {extract,QuestionIndex}=require('../adapter');
const {trackPosition,createNavigator}=require('../travel');

test('empty virtualized data-turn="user" wrapper is skipped instead of overwriting text',()=>{
  const emptyTurn={
    matches:s=>s==='[data-turn="user"]',
    parentElement:null,
    closest:()=>null,
    querySelector:()=>null,
    getAttribute:k=>k==='data-turn-id'?'u1':null,
    textContent:'   '
  };
  const validTurn={
    matches:s=>s==='[data-turn="user"]',
    parentElement:null,
    closest:()=>null,
    querySelector:s=>s.includes('author')?{querySelector:()=>null,getAttribute:()=>null,textContent:'실제 질문'}:null,
    getAttribute:k=>k==='data-turn-id'?'u2':null,
    textContent:'실제 질문'
  };
  const rows=extract({querySelectorAll:()=>[emptyTurn,validTurn]},'cid');
  assert.deepEqual(rows.map(r=>[r.id,r.text]),[['u2','실제 질문']]);
});

test('trackPosition ignores detached nodes',()=>{
  const index=new QuestionIndex('/c/a');
  index.mounted=[
    ['q1',{isConnected:false,getBoundingClientRect:()=>({top:0})}],
    ['q2',{isConnected:true,getBoundingClientRect:()=>({top:40})}],
    ['q3',{isConnected:true,getBoundingClientRect:()=>({top:400})}]
  ];
  assert.equal(trackPosition(index),'q2');
});

test('container falls back to index.scroller or scrollable main descendant when nodes are detached',()=>{
  const scroller={isConnected:true,scrollTop:0,clientHeight:600,scrollHeight:4000,getBoundingClientRect:()=>({top:0,bottom:600})};
  const main={isConnected:true,scrollTop:0,clientHeight:600,scrollHeight:600,querySelectorAll:()=>[scroller]};
  global.getComputedStyle=el=>({overflowY:el===scroller?'auto':'visible'});
  global.document={querySelector:s=>s==='main'?main:null,scrollingElement:{scrollTop:0,clientHeight:600,scrollHeight:600}};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('q1',{isConnected:false,parentElement:null});
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(nav.container(),scroller);
});

test('travel lands on last question clamped at bottom of scroll container',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  const sc={
    scrollTop:0,isConnected:true,clientHeight:600,scrollHeight:1200,
    getBoundingClientRect:()=>({top:0,bottom:600}),
    scrollTo({top}){this.scrollTop=Math.max(0,Math.min(600,top))},
    scrollBy({top}){this.scrollTop=Math.max(0,Math.min(600,this.scrollTop+top))}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  // Last question sits at content y=1170 -> at max scrollTop=600, rect.top=570 (within bottom-12 = 588)
  const node={isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:1170-sc.scrollTop,bottom:1200-sc.scrollTop})};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('last',node);
  let landed=false;
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){landed=true}});
  const ok=await nav.travel('last');
  assert.equal(ok,true);
  assert.equal(landed,true);
  assert.equal(sc.scrollTop,600);
});
