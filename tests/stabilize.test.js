const test=require('node:test'),assert=require('node:assert/strict');
const {extract,parseConversation,QuestionIndex}=require('../adapter');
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

test('parseConversation extracts only active-branch user questions in order',()=>{
  const payload={
    current_node:'a2',
    mapping:{
      root:{id:'root',parent:null,message:null},
      u1:{id:'u1',parent:'root',message:{id:'m1',author:{role:'user'},content:{parts:['첫 번째 질문']}}},
      a1:{id:'a1',parent:'u1',message:{id:'m2',author:{role:'assistant'},content:{parts:['답변 1']}}},
      abandoned:{id:'abandoned',parent:'a1',message:{id:'m-old',author:{role:'user'},content:{parts:['버려진 분기']}}},
      u2:{id:'u2',parent:'a1',message:{id:'m3',author:{role:'user'},content:{parts:[{content_type:'image_asset_pointer'}]}}},
      a2:{id:'a2',parent:'u2',message:{id:'m4',author:{role:'assistant'},content:{parts:['답변 2']}}}
    }
  };
  assert.deepEqual(parseConversation(payload),[
    {id:'m1',text:'첫 번째 질문',order:undefined,aliases:['u1']},
    {id:'m3',text:'이미지 첨부',order:undefined,aliases:['u2']}
  ]);
});

test('trackPosition ignores detached nodes and highlights last question at scroll bottom',()=>{
  const index=new QuestionIndex('/c/a');
  index.mounted=[
    ['q1',{isConnected:false,getBoundingClientRect:()=>({top:0})}],
    ['q2',{isConnected:true,getBoundingClientRect:()=>({top:40})}],
    ['q3',{isConnected:true,getBoundingClientRect:()=>({top:420})}]
  ];
  assert.equal(trackPosition(index),'q2');
  index.scroller={isConnected:true,scrollTop:1000,scrollHeight:1600,clientHeight:600,getBoundingClientRect:()=>({top:0,bottom:600})};
  assert.equal(trackPosition(index),'q3');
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
  const node={isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:1170-sc.scrollTop,bottom:1200-sc.scrollTop})};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('last',node);
  let landedId=null;
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(id){landedId=id}});
  const ok=await nav.travel('last');
  assert.equal(ok,true);
  assert.equal(landedId,'last');
  assert.equal(sc.scrollTop,600);
});

test('travel keeps aligning across multiple layout shifts instead of stopping off-target',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  let shifts=0;
  const sc={
    scrollTop:0,isConnected:true,clientHeight:600,scrollHeight:5000,
    getBoundingClientRect:()=>({top:0,bottom:600}),
    scrollTo({top}){this.scrollTop=top},
    scrollBy({top}){
      this.scrollTop+=top;
      if(++shifts<=2)this.scrollTop-=240;
    }
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const node={isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:2000-sc.scrollTop,bottom:2040-sc.scrollTop})};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('q',node);
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('q'),true);
  assert.equal(shifts,3);
  assert.equal(node.getBoundingClientRect().top,80);
});

test('travel(null) uses loadAll without scrolling when API succeeds',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  let scrolled=0;
  const sc={
    scrollTop:500,isConnected:true,clientHeight:600,scrollHeight:5000,
    getBoundingClientRect:()=>({top:0,bottom:600}),
    scrollTo(){scrolled++},scrollBy(){scrolled++}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const index=new QuestionIndex('/c/a');
  const nav=createNavigator(index,{
    scan(){},onStart(){},report(){},beforeLand(){},onLand(){},
    async loadAll(){index.rows=[{id:'m1',text:'Q1'},{id:'m2',text:'Q2'}];return index.rows}
  });
  await nav.travel(null);
  assert.equal(scrolled,0);
  assert.equal(index.rows.length,2);
});

test('directional seek finds unmounted known row without saved offset',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  const sc={
    scrollTop:3000,isConnected:true,clientHeight:600,scrollHeight:4000,
    getBoundingClientRect:()=>({top:0,bottom:600}),
    scrollTo({top}){this.scrollTop=Math.max(0,Math.min(3400,top))},
    scrollBy({top}){this.scrollTop=Math.max(0,Math.min(3400,this.scrollTop+top))}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const index=new QuestionIndex('/c/a');
  const positions=[200,1200,2200,3200];
  const makeNode=i=>({isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:positions[i]-sc.scrollTop,bottom:positions[i]+40-sc.scrollTop})});
  index.rows=positions.map((_,i)=>({id:'q'+i,text:'Q'+i}));
  const refresh=()=>{
    index.nodes.clear();
    index.mounted=[];
    positions.forEach((pos,i)=>{
      const top=pos-sc.scrollTop;
      if(top>=-100&&top<=700){
        const n=makeNode(i);
        index.nodes.set('q'+i,n);
        index.mounted.push(['q'+i,n]);
      }
    });
  };
  refresh();
  const nav=createNavigator(index,{scan:refresh,onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('q0'),true);
  assert.equal(index.nodes.get('q0').getBoundingClientRect().top,80);
});

test('container picks largest scrollable ancestor, skipping 1px subpixel wrappers',()=>{
  const thread={isConnected:true,scrollTop:0,clientHeight:800,scrollHeight:12000,parentElement:null};
  const subpixelWrap={isConnected:true,scrollTop:0,clientHeight:100,scrollHeight:101,parentElement:thread};
  const node={isConnected:true,parentElement:subpixelWrap};
  global.getComputedStyle=()=>({overflowY:'auto'});
  global.document={querySelector:()=>null,scrollingElement:null};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('q1',node);
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(nav.container(node),thread);
});

test('travel falls back to native scrollIntoView when scrollBy fails to move target',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  let top=2400;
  const sc={
    scrollTop:0,isConnected:true,clientHeight:600,scrollHeight:5000,
    getBoundingClientRect:()=>({top:0,bottom:600}),
    scrollTo({top:t}){this.scrollTop=t},
    scrollBy(){}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  let usedNative=false;
  const node={
    isConnected:true,parentElement:sc,
    getBoundingClientRect:()=>({top,bottom:top+40}),
    scrollIntoView(){usedNative=true;top=80}
  };
  const index=new QuestionIndex('/c/a');
  index.nodes.set('q1',node);
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('q1'),true);
  assert.equal(usedNative,true);
});

test('seekToRow jumps across a 14617px tall virtualized turn in minimal steps',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  let scrolls=0;
  const sc={
    scrollTop:15000,isConnected:true,clientHeight:869,scrollHeight:35000,
    getBoundingClientRect:()=>({top:0,bottom:869}),
    scrollTo({top}){scrolls++;this.scrollTop=Math.max(0,Math.min(34131,top))},
    scrollBy({top}){scrolls++;this.scrollTop=Math.max(0,Math.min(34131,this.scrollTop+top))}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const index=new QuestionIndex('/c/a');
  // 3 turns: turn0 at 8500 (h=6406), turn1 at 15000 (h=14617), turn2 at 29650 (h=3000)
  const turns=[
    {id:'t0',y:8500,h:6406},
    {id:'t1',y:15000,h:14617},
    {id:'t2',y:29650,h:3000}
  ];
  index.rows=turns.map(t=>({id:t.id,text:t.id}));
  const makeNode=t=>{
    const wrap={isConnected:true,getBoundingClientRect:()=>({top:t.y-sc.scrollTop,bottom:t.y+t.h-sc.scrollTop})};
    return {isConnected:true,parentElement:sc,closest:()=>wrap,getBoundingClientRect:()=>({top:t.y-sc.scrollTop,bottom:t.y+40-sc.scrollTop})};
  };
  const refresh=()=>{
    index.nodes.clear();index.mounted=[];
    for(const t of turns){
      const top=t.y-sc.scrollTop,bottom=t.y+t.h-sc.scrollTop;
      if(bottom>=-200&&top<=1100){
        const n=makeNode(t);
        index.nodes.set(t.id,n);
        index.mounted.push([t.id,n]);
      }
    }
  };
  refresh();
  const nav=createNavigator(index,{scan:refresh,onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('t2'),true);
  assert.equal(index.nodes.get('t2').getBoundingClientRect().top,80);
  assert.ok(scrolls<=5,'expected <=5 scrolls across 14617px turn, got '+scrolls);
});

test('travel re-aligns if virtualizer shifts layout after initial alignment',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  let targetY=10000,shifted=false;
  const sc={
    scrollTop:0,isConnected:true,clientHeight:869,scrollHeight:35000,
    getBoundingClientRect:()=>({top:0,bottom:869}),
    scrollTo({top}){this.scrollTop=top},
    scrollBy({top}){
      this.scrollTop+=top;
      if(!shifted){
        shifted=true;
        setTimeout(()=>{targetY+=6400},30);
      }
    }
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const node={isConnected:true,parentElement:sc,getBoundingClientRect:()=>({top:targetY-sc.scrollTop,bottom:targetY+40-sc.scrollTop})};
  const index=new QuestionIndex('/c/a');
  index.nodes.set('q6',node);
  const nav=createNavigator(index,{scan(){},onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('q6'),true);
  assert.equal(node.getBoundingClientRect().top,80);
});

test('seekToRow bisects without ping-ponging over a tiny turn next to a 14617px turn',async()=>{
  global.location={pathname:'/c/a'};
  global.getComputedStyle=()=>({overflowY:'auto'});
  const sc={
    scrollTop:15000,isConnected:true,clientHeight:869,scrollHeight:40000,
    getBoundingClientRect:()=>({top:0,bottom:869}),
    scrollTo({top}){this.scrollTop=Math.max(0,Math.min(39131,top))},
    scrollBy({top}){this.scrollTop=Math.max(0,Math.min(39131,this.scrollTop+top))}
  };
  global.document={querySelector:()=>sc,scrollingElement:sc};
  const index=new QuestionIndex('/c/a');
  const turns=[
    {id:'t1',y:15000,h:14617},
    {id:'t2',y:29620,h:120},
    {id:'t3',y:29750,h:8000}
  ];
  index.rows=turns.map(t=>({id:t.id,text:t.id}));
  const makeNode=t=>{
    const wrap={isConnected:true,getBoundingClientRect:()=>({top:t.y-sc.scrollTop,bottom:t.y+t.h-sc.scrollTop})};
    return {isConnected:true,parentElement:sc,closest:()=>wrap,getBoundingClientRect:()=>({top:t.y-sc.scrollTop,bottom:t.y+40-sc.scrollTop})};
  };
  const refresh=()=>{
    index.nodes.clear();index.mounted=[];
    for(const t of turns){
      // Tight virtualization window: only mounts turns intersecting the central 400px band
      const top=t.y-sc.scrollTop,bottom=t.y+t.h-sc.scrollTop;
      if(bottom>=0&&top<=400){
        const n=makeNode(t);
        index.nodes.set(t.id,n);
        index.mounted.push([t.id,n]);
      }
    }
  };
  refresh();
  const nav=createNavigator(index,{scan:refresh,onStart(){},report(){},beforeLand(){},onLand(){}});
  assert.equal(await nav.travel('t2'),true);
  assert.equal(index.nodes.get('t2').getBoundingClientRect().top,80);
});

test('seekToRow finds target even when virtualizer scrollHeight fluctuates 5x across scroll positions', async () => {
  // Simulates ChatGPT virtualizer where scrollHeight collapses from 31295 to 6741 depending on mounted turns
  // and target q6 (idx 6) is only mounted around ratio ~0.25 of current scrollHeight.
  const rows = Array.from({length: 12}, (_, i) => ({id: 'q' + i, text: 'question ' + i}));
  let ratio = 1.0; // starts at bottom (q11)
  const heightFor = (r) => {
    if (r < 0.15) return 31295;
    if (r < 0.40) return 17786;
    if (r < 0.65) return 20790;
    if (r < 0.90) return 6741;
    return 24844;
  };
  let scrollHeight = heightFor(ratio);
  const clientHeight = 869;
  let scrollTop = scrollHeight - clientHeight;

  const scroller = {
    isConnected: true,
    get scrollHeight() { return scrollHeight; },
    clientHeight,
    get scrollTop() { return scrollTop; },
    set scrollTop(v) {
      const max = Math.max(0, scrollHeight - clientHeight);
      scrollTop = Math.max(0, Math.min(max, v));
    },
    getBoundingClientRect: () => ({top: 0, bottom: clientHeight, height: clientHeight}),
    scrollTo({top}) {
      const curMax = Math.max(1, scrollHeight - clientHeight);
      const nextRatio = Math.max(0, Math.min(1, top / curMax));
      ratio = nextRatio;
      scrollHeight = heightFor(ratio);
      const newMax = Math.max(0, scrollHeight - clientHeight);
      scrollTop = Math.round(ratio * newMax);
    },
    scrollBy({top}) {
      this.scrollTo({top: scrollTop + top});
    },
  };

  // Map ratio to mounted turn index (monotonic in conversation order even as scrollHeight swings 5x).
  const activeIdx = () => Math.min(11, Math.max(0, Math.floor(ratio * 12)));
  const mkNode = (idx) => ({
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => {
      const cur = activeIdx();
      // Give q6 a 14617px height when mounted at its own ratio.
      if (idx === cur) return {top: 28, bottom: idx === 6 ? 14645 : 628, height: idx === 6 ? 14617 : 600};
      return {top: (idx - cur) * 800, bottom: (idx - cur) * 800 + 600, height: 600};
    },
  });

  const index = {
    path: '/c/test-fluctuate',
    rows: [...rows],
    nodes: new Map(),
    mounted: [],
    offsets: new Map(),
    scroller,
  };
  const scan = () => {
    const cur = activeIdx();
    const n = mkNode(cur);
    index.mounted = [['q' + cur, n]];
    index.nodes = new Map(index.mounted);
  };
  scan();

  const origDoc = global.document;
  const origWin = global.window;
  const origLoc = global.location;
  const origGCS = global.getComputedStyle;
  const origIH = global.innerHeight;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: scroller,
    documentElement: scroller,
  };
  global.window = {innerHeight: clientHeight};
  global.innerHeight = clientHeight;
  global.location = {pathname: '/c/test-fluctuate'};
  global.getComputedStyle = () => ({overflowY: 'auto', flexDirection: 'column', position: 'static'});

  let landed = null;
  try {
    const nav = createNavigator(index, {
      scan,
      onStart: () => {},
      report: () => {},
      beforeLand: () => {},
      onLand: (id) => { landed = id; },
    });
    const ok = await nav.travel('q6');
    assert.equal(ok, true, 'must find and land on q6 despite 5x scrollHeight swings');
    assert.equal(landed, 'q6');
  } finally {
    global.document = origDoc;
    global.window = origWin;
    global.location = origLoc;
    global.getComputedStyle = origGCS;
    global.innerHeight = origIH;
  }
});

test('seekToRow crosses a 100000px multi-turn conversation without running out of steps', async () => {
  // 10 turns, each 10,000px tall (total 100,000px), starting at bottom q9, jumping to q0.
  const rows = Array.from({length: 10}, (_, i) => ({id: 't' + i, text: 'turn ' + i}));
  const turnH = 10000;
  const scrollHeight = rows.length * turnH;
  const clientHeight = 869;
  let scrollTop = scrollHeight - clientHeight;

  const scroller = {
    isConnected: true,
    scrollHeight,
    clientHeight,
    get scrollTop() { return scrollTop; },
    set scrollTop(v) { scrollTop = Math.max(0, Math.min(scrollHeight - clientHeight, v)); },
    getBoundingClientRect: () => ({top: 0, bottom: clientHeight, height: clientHeight}),
    scrollTo({top}) { scrollTop = Math.max(0, Math.min(scrollHeight - clientHeight, top)); },
    scrollBy({top}) { this.scrollTo({top: scrollTop + top}); },
  };

  const makeNode = (idx) => ({
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => {
      const top = idx * turnH - scrollTop;
      return {top, bottom: top + turnH, height: turnH};
    },
  });

  const index = {
    path: '/c/test-100k',
    rows: [...rows],
    nodes: new Map(),
    mounted: [],
    offsets: new Map([['t1', 88000]]), // stale cached offset from a different scrollHeight!
    scroller,
  };
  const scan = () => {
    const cur = Math.min(9, Math.max(0, Math.floor(scrollTop / turnH)));
    const n = makeNode(cur);
    index.mounted = [['t' + cur, n]];
    index.nodes = new Map(index.mounted);
  };
  scan();

  const origDoc = global.document;
  const origWin = global.window;
  const origLoc = global.location;
  const origGCS = global.getComputedStyle;
  const origIH = global.innerHeight;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: scroller,
    documentElement: scroller,
  };
  global.window = {innerHeight: clientHeight};
  global.innerHeight = clientHeight;
  global.location = {pathname: '/c/test-100k'};
  global.getComputedStyle = () => ({overflowY: 'auto', flexDirection: 'column', position: 'static'});

  let landed = null;
  try {
    const nav = createNavigator(index, {
      scan,
      onStart: () => {},
      report: () => {},
      beforeLand: () => {},
      onLand: (id) => { landed = id; },
    });
    const ok = await nav.travel('t1');
    assert.equal(ok, true, 'must evict stale offset and reach t1 across 100,000px thread');
    assert.equal(landed, 't1');
  } finally {
    global.document = origDoc;
    global.window = origWin;
    global.location = origLoc;
    global.getComputedStyle = origGCS;
    global.innerHeight = origIH;
  }
});

test('failed jump evicts stale offset and re-scans after rollback', async () => {
  const rows = [{id: 'a', text: 'A'}, {id: 'b', text: 'B'}];
  let scrollTop = 500;
  const scroller = {
    isConnected: true,
    scrollHeight: 5000,
    clientHeight: 800,
    get scrollTop() { return scrollTop; },
    set scrollTop(v) { scrollTop = Math.max(0, Math.min(4200, v)); },
    getBoundingClientRect: () => ({top: 0, bottom: 800, height: 800}),
    scrollTo({top}) { scrollTop = Math.max(0, Math.min(4200, top)); },
    scrollBy({top}) { this.scrollTo({top: scrollTop + top}); },
  };
  const nodeA = {
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => ({top: 40, bottom: 200, height: 160}),
  };
  const index = {
    path: '/c/test-rollback',
    rows: [...rows],
    nodes: new Map([['a', nodeA]]),
    mounted: [['a', nodeA]],
    offsets: new Map([['b', 3000]]),
    scroller,
  };
  let scanCalls = 0;
  const scan = () => {
    scanCalls++;
    index.mounted = [['a', nodeA]];
    index.nodes = new Map([['a', nodeA]]);
  };

  const origDoc = global.document;
  const origWin = global.window;
  const origLoc = global.location;
  const origGCS = global.getComputedStyle;
  const origIH = global.innerHeight;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: scroller,
    documentElement: scroller,
  };
  global.window = {innerHeight: 800};
  global.innerHeight = 800;
  global.location = {pathname: '/c/test-rollback'};
  global.getComputedStyle = () => ({overflowY: 'auto', flexDirection: 'column', position: 'static'});

  try {
    const nav = createNavigator(index, {
      scan,
      onStart: () => {},
      report: () => {},
      beforeLand: () => {},
      onLand: () => {},
    });
    const ok = await nav.travel('b');
    assert.equal(ok, false);
    assert.equal(index.offsets.has('b'), false, 'stale offset for failed target must be deleted');
    assert.equal(scrollTop, 500, 'scrollTop must roll back to start');
    const callsAtEnd = scanCalls;
    await new Promise(r => setTimeout(r, 230));
    assert.ok(scanCalls > callsAtEnd, 'must re-scan after rollback to restore index state');
  } finally {
    global.document = origDoc;
    global.window = origWin;
    global.location = origLoc;
    global.getComputedStyle = origGCS;
    global.innerHeight = origIH;
  }
});

test('extract ignores assistant data-message-id inside turn wrapper and uses data-turn-key', () => {
  const assistantMsg = {getAttribute: k => k === 'data-message-id' ? 'assistant-msg-999' : null};
  const turn = {
    getAttribute: k => k === 'data-turn-key' ? 'user-turn-key-123' : null,
    querySelector: sel => sel === '[data-message-id]' ? assistantMsg : null,
  };
  const userNode = {
    parentElement: null,
    closest: sel => sel.includes('data-turn-key') ? turn : null,
    getAttribute: () => null,
    querySelector: () => null,
    matches: () => false,
    textContent: '실제 유저 질문',
  };
  const root = {querySelectorAll: () => [userNode]};
  const rows = extract(root);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'user-turn-key-123');
});

test('travel discards cached offset immediately when scrollHeight drifted over 25%', async () => {
  const rows = [{id: 'q0', text: 'Q0'}, {id: 'q1', text: 'Q1'}];
  let scrollTop = 4000;
  const scroller = {
    isConnected: true,
    scrollHeight: 50000, // grew >25% from saved height 10000
    clientHeight: 800,
    get scrollTop() { return scrollTop; },
    set scrollTop(v) { scrollTop = Math.max(0, Math.min(49200, v)); },
    getBoundingClientRect: () => ({top: 0, bottom: 800, height: 800}),
    scrollTo({top}) { scrollTop = Math.max(0, Math.min(49200, top)); },
    scrollBy({top}) { this.scrollTo({top: scrollTop + top}); },
  };
  const node0 = {
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => ({top: 28, bottom: 200, height: 172}),
  };
  const node1 = {
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => ({top: 40, bottom: 200, height: 160}),
  };
  const index = {
    path: '/c/test-drift',
    rows: [...rows],
    nodes: new Map([['q1', node1]]),
    mounted: [['q1', node1]],
    offsets: new Map([['q0', 100]]),
    offsetHeights: new Map([['q0', 10000]]),
    scroller,
  };
  const jumps = [];
  const origScrollTo = scroller.scrollTo.bind(scroller);
  scroller.scrollTo = (arg) => { jumps.push(arg.top); origScrollTo(arg); };
  const scan = () => {
    if (scrollTop < 1000) {
      index.mounted = [['q0', node0]];
      index.nodes = new Map(index.mounted);
    }
  };

  const origDoc = global.document;
  const origWin = global.window;
  const origLoc = global.location;
  const origGCS = global.getComputedStyle;
  const origIH = global.innerHeight;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: scroller,
    documentElement: scroller,
  };
  global.window = {innerHeight: 800};
  global.innerHeight = 800;
  global.location = {pathname: '/c/test-drift'};
  global.getComputedStyle = () => ({overflowY: 'auto', flexDirection: 'column', position: 'static'});

  try {
    const nav = createNavigator(index, {
      scan,
      onStart: () => {},
      report: () => {},
      beforeLand: () => {},
      onLand: () => {},
    });
    const ok = await nav.travel('q0');
    assert.equal(ok, true);
    assert.equal(jumps[0] !== 100, true, 'must skip stale offset 100 when scrollHeight drifted >25%');
  } finally {
    global.document = origDoc;
    global.window = origWin;
    global.location = origLoc;
    global.getComputedStyle = origGCS;
    global.innerHeight = origIH;
  }
});

test('seekToRow aborts cleanly when scroll anchoring locks scrollTop mid-page', async () => {
  const rows = Array.from({length: 6}, (_, i) => ({id: 'm' + i, text: 'M' + i}));
  let scrollTop = 2500;
  let calls = 0;
  const scroller = {
    isConnected: true,
    scrollHeight: 10000,
    clientHeight: 800,
    get scrollTop() { return scrollTop; },
    set scrollTop(v) { scrollTop = 2500; }, // locked mid-page by scroll anchoring
    getBoundingClientRect: () => ({top: 0, bottom: 800, height: 800}),
    scrollTo() { calls++; scrollTop = 2500; },
    scrollBy() { calls++; scrollTop = 2500; },
  };
  const node5 = {
    isConnected: true,
    parentElement: scroller,
    closest: () => null,
    getBoundingClientRect: () => ({top: 40, bottom: 200, height: 160}),
  };
  const index = {
    path: '/c/test-anchored',
    rows: [...rows],
    nodes: new Map([['m5', node5]]),
    mounted: [['m5', node5]],
    offsets: new Map(),
    scroller,
  };

  const origDoc = global.document;
  const origWin = global.window;
  const origLoc = global.location;
  const origGCS = global.getComputedStyle;
  const origIH = global.innerHeight;
  global.document = {
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollingElement: scroller,
    documentElement: scroller,
  };
  global.window = {innerHeight: 800};
  global.innerHeight = 800;
  global.location = {pathname: '/c/test-anchored'};
  global.getComputedStyle = () => ({overflowY: 'auto', flexDirection: 'column', position: 'static'});

  try {
    const nav = createNavigator(index, {
      scan: () => {},
      onStart: () => {},
      report: () => {},
      beforeLand: () => {},
      onLand: () => {},
    });
    const ok = await nav.travel('m0');
    assert.equal(ok, false);
    assert.ok(calls < 15, 'must exit early via noProgress instead of burning 200 steps, got ' + calls);
  } finally {
    global.document = origDoc;
    global.window = origWin;
    global.location = origLoc;
    global.getComputedStyle = origGCS;
    global.innerHeight = origIH;
  }
});
