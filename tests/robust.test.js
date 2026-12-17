const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {QuestionIndex}=require('../adapter');
const {createNavigator,createActiveLock}=require('../travel');

const hooks=extra=>({scan(){},onStart(){},report(){},beforeLand(){},onLand(){},...extra});
function scroller({scrollTop=0,scrollHeight=5000,clientHeight=800}={}){
  const max=()=>Math.max(0,sc.scrollHeight-sc.clientHeight);
  const sc={
    isConnected:true,scrollTop,scrollHeight,clientHeight,
    getBoundingClientRect:()=>({top:0,bottom:clientHeight,height:clientHeight}),
    scrollTo({top}){sc.scrollTop=Math.max(0,Math.min(max(),top))},
    scrollBy({top}){sc.scrollTo({top:sc.scrollTop+top})}
  };
  return sc;
}
function env(sc,path,{turns=[]}={}){
  global.location={pathname:path};
  global.getComputedStyle=()=>({overflowY:'auto',flexDirection:'column'});
  global.innerHeight=sc.clientHeight;
  global.document={
    querySelector:()=>null,
    querySelectorAll:s=>s.startsWith('[data-testid^="conversation-turn-"]')?turns:[],
    scrollingElement:sc,documentElement:sc
  };
}
const nodeAt=(sc,y,h=40)=>({isConnected:true,parentElement:sc,closest:()=>null,
  getBoundingClientRect:()=>({top:y-sc.scrollTop,bottom:y+h-sc.scrollTop,height:h})});

test('DOM turn-key row and API message id collapse into one canonical question',async()=>{
  const sc=scroller({scrollHeight:4000});
  env(sc,'/c/alias');
  const index=new QuestionIndex('/c/alias');
  index.adopt([{id:'m1',text:'Q1',order:undefined},{id:'m2',text:'Q2',order:undefined}]);
  const node=nodeAt(sc,1500);
  // First render exposes both the message id and the turn key...
  index.update([{id:'m2',text:'Q2',node,aliases:['m2','turn-2']}],sc);
  // ...a later remount only exposes the turn key.
  const remount=nodeAt(sc,1500);
  index.update([{id:'turn-2',text:'Q2',node:remount,aliases:['turn-2']}],sc);
  assert.deepEqual(index.rows.map(r=>r.id),['m1','m2']);
  assert.equal(index.resolveNode('m2'),remount);
  assert.equal(index.resolveNode('turn-2'),remount);
  const nav=createNavigator(index,hooks());
  assert.equal(await nav.travel('m2'),true);
  assert.equal(remount.getBoundingClientRect().top,80);
});

test('API adoption folds an earlier DOM-only duplicate once the aliases meet',()=>{
  const sc=scroller();
  const index=new QuestionIndex('/c/fold');
  const n=nodeAt(sc,100);
  index.update([{id:'turn-2',text:'Q2',node:n,aliases:['turn-2']}],sc);
  index.offsets.set('turn-2',1234);
  index.adopt([{id:'m1',text:'Q1'},{id:'m2',text:'Q2'}]);
  assert.deepEqual(index.rows.map(r=>r.id),['m1','m2','turn-2'],'unlinked live row is kept until proven equal');
  index.update([{id:'m2',text:'Q2',node:n,aliases:['m2','turn-2']}],sc);
  assert.deepEqual(index.rows.map(r=>r.id),['m1','m2']);
  assert.equal(index.offsets.get('m2'),1234,'offset follows the folded row');
});

test('authoritative list is not polluted by an unanchored snapshot',()=>{
  const sc=scroller();
  const index=new QuestionIndex('/c/auth');
  index.adopt([{id:'a',text:'A'},{id:'b',text:'B'},{id:'c',text:'C'}]);
  index.update([{id:'x',text:'X',node:nodeAt(sc,0)},{id:'y',text:'Y',node:nodeAt(sc,300)}],sc,-1);
  assert.deepEqual(index.rows.map(r=>r.id),['a','b','c']);
  // A new question confirmed after the known last row is still appended.
  index.update([{id:'c',text:'C',node:nodeAt(sc,0)},{id:'d',text:'D',node:nodeAt(sc,300)}],sc);
  assert.deepEqual(index.rows.map(r=>r.id),['a','b','c','d']);
});

test('worker persists offsetHeight next to offset',async()=>{
  let send;
  const data={},session={get:async k=>k?{[k]:data[k]}:data,set:async v=>Object.assign(data,v),remove:async()=>{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../worker.js'),'utf8'),{chrome:{
    storage:{session},runtime:{id:'ext',onMessage:{addListener:f=>send=f}},tabs:{onRemoved:{addListener(){}}}}});
  const request=(op,rows)=>new Promise(resolve=>send({op,type:'index',path:'/c/a',rows},{id:'ext',tab:{id:1}},resolve));
  await request('store',[{id:'q',text:'Q',offset:900,offsetHeight:12000},{id:'old',text:'O',offset:50}]);
  const saved=await request('load');
  assert.equal(saved[0].offsetHeight,12000);
  assert.equal(saved[1].offsetHeight,null);
});

test('restored offset is discarded when scrollHeight drifted 15%',async()=>{
  const sc=scroller({scrollTop:4000,scrollHeight:11500});
  env(sc,'/c/drift15');
  const index=new QuestionIndex('/c/drift15');
  index.rows=[{id:'q0',text:'Q0'},{id:'q1',text:'Q1'}];
  index.offsets.set('q0',100);index.offsetHeights.set('q0',10000);
  const n1=nodeAt(sc,4100);
  const jumps=[];const to=sc.scrollTo;sc.scrollTo=a=>{jumps.push(a.top);to(a)};
  const scan=()=>{
    index.nodes.clear();index.mounted=[];
    if(sc.scrollTop<1000){const n=nodeAt(sc,300);index.nodes.set('q0',n);index.mounted.push(['q0',n])}
    else{index.nodes.set('q1',n1);index.mounted.push(['q1',n1])}
  };
  scan();
  const nav=createNavigator(index,hooks({scan}));
  assert.equal(await nav.travel('q0'),true);
  assert.notEqual(jumps[0],100,'stale offset must not be used as the first jump');
});

test('estimate landing inside a long answer reads turn numbers instead of guessing direction',async()=>{
  const ys=[100,9000,9500,10000,10500,11000];
  const sc=scroller({scrollTop:11200,scrollHeight:12000,clientHeight:800});
  const turns=[];
  ys.forEach((y,i)=>{
    const next=ys[i+1]??12000;
    turns.push({getAttribute:()=>'conversation-turn-'+(2*i+1),getBoundingClientRect:()=>({top:y-sc.scrollTop,bottom:y+40-sc.scrollTop})});
    turns.push({getAttribute:()=>'conversation-turn-'+(2*i+2),getBoundingClientRect:()=>({top:y+40-sc.scrollTop,bottom:next-sc.scrollTop})});
  });
  env(sc,'/c/probe',{turns});
  const index=new QuestionIndex('/c/probe');
  index.rows=ys.map((_,i)=>({id:'q'+i,text:'Q'+i,order:2*i+1}));
  const scan=()=>{
    index.nodes.clear();index.mounted=[];
    ys.forEach((y,i)=>{const top=y-sc.scrollTop;if(top>=-300&&top<=1100){const n=nodeAt(sc,y);index.nodes.set('q'+i,n);index.mounted.push(['q'+i,n])}});
  };
  scan();
  const tops=[];const to=sc.scrollTo;sc.scrollTo=a=>{tops.push(a.top);to(a)};
  const nav=createNavigator(index,hooks({scan}));
  assert.equal(await nav.travel('q1'),true);
  assert.equal(index.nodes.get('q1').getBoundingClientRect().top,80);
  const est=tops[0];
  assert.ok(tops.slice(1).every(t=>t>=est),'must never walk up from the estimate: '+tops.join(','));
});

test('target that unmounts once while landing is recovered without rollback',async()=>{
  const sc=scroller({scrollHeight:6000});
  env(sc,'/c/remount');
  const index=new QuestionIndex('/c/remount');
  index.rows=[{id:'q',text:'Q'}];
  const first=nodeAt(sc,2000);
  index.nodes.set('q',first);index.mounted=[['q',first]];
  let scans=0,dropped=false;
  const by=sc.scrollBy;
  sc.scrollBy=a=>{by(a);if(!dropped){dropped=true;first.isConnected=false;index.nodes.delete('q');index.mounted=[]}};
  const scan=()=>{
    // The virtualizer needs two passes before it remounts the bubble.
    if(++scans>=2&&!index.nodes.get('q')?.isConnected){const n=nodeAt(sc,2000);index.nodes.set('q',n);index.mounted=[['q',n]]}
  };
  let landed;
  const nav=createNavigator(index,hooks({scan,onLand:id=>landed=id}));
  assert.equal(await nav.travel('q'),true);
  assert.equal(landed,'q');
  assert.equal(index.nodes.get('q').getBoundingClientRect().top,80);
});

test('active lock survives trailing programmatic scroll and yields to user input',()=>{
  let t=0;
  const lock=createActiveLock({now:()=>t});
  lock.land('q3');
  t=100;lock.onScroll();
  assert.equal(lock.id,'q3','scroll 100ms after landing is an aftershock');
  t=450;lock.onScroll();
  assert.equal(lock.id,undefined,'scroll after the grace period releases');
  lock.land('q4');t=460;lock.release();
  assert.equal(lock.id,undefined,'wheel/touch/keys release immediately');
});

test('forceWalk scrolls through the thread even when the API list loads',async()=>{
  const sc=scroller({scrollTop:900,scrollHeight:2400,clientHeight:600});
  env(sc,'/c/walk');
  const index=new QuestionIndex('/c/walk');
  const seen=new Set();
  const nav=createNavigator(index,hooks({
    scan(){seen.add(sc.scrollTop);index.offsets.set('at'+sc.scrollTop,sc.scrollTop)},
    async loadAll(){index.adopt([{id:'m1',text:'Q1'},{id:'m2',text:'Q2'}]);return index.rows}
  }));
  await nav.travel(null,{forceWalk:true});
  assert.ok(seen.has(0)&&seen.has(1800),'walk must reach both ends: '+[...seen].join(','));
  assert.equal(sc.scrollTop,900,'walk returns to where it started');
  assert.equal(index.rows.length,2);
});
