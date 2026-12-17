const test=require('node:test');
const assert=require('node:assert/strict');
const {QuestionIndex}=require('../adapter');
const {trackPosition,createNavigator}=require('../travel');
const row=(id,top)=>({id,text:'진행',node:{getBoundingClientRect:()=>({top})}});
test('remount changes references without changing question list',()=>{
 const index=new QuestionIndex('/c/A'),sc={scrollTop:0};
 assert.ok(index.update([row(1,0),row(2,300)],sc));
 assert.equal(trackPosition(index),1);
 const second=row(2,10);
 assert.equal(index.update([second],sc),false);
 assert.equal(index.nodes.size,1);
 assert.equal(index.nodes.get(2),second.node);
 assert.equal(trackPosition(index),2);
 assert.equal(index.rows.length,2);
 index.active=2;
 index.reset('/c/B');
 assert.equal(index.rows.length+index.nodes.size,0);
 assert.equal(trackPosition(index),undefined);
});
test('direct navigation calls UI hooks around landing',async()=>{
 const index=new QuestionIndex('/c/A'),events=[];
 const item=row(1,380);
 item.node.isConnected=true;let top=380;item.node.getBoundingClientRect=()=>({top});
 item.node.parentElement={isConnected:true,scrollTop:0,scrollHeight:400,clientHeight:100,getBoundingClientRect:()=>({top:0}),scrollBy:o=>{events.push(o.top);top-=o.top}};
 index.update([item],{scrollTop:0});
 const nav=createNavigator(index,{onStart(){},beforeLand:()=>events.push('before'),onLand:()=>events.push('after')});
 const original=global.getComputedStyle;
 try{global.getComputedStyle=()=>({overflowY:'auto'});global.location={pathname:index.path};assert.ok(await nav.travel(1))}
 finally{global.getComputedStyle=original}
 assert.deepEqual(events,['before',300,'after']);
});
test('content scripts initialize in manifest order',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const element=()=>({style:{setProperty(){}},classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}});
 const host={...element(),attachShadow:()=>({...element(),querySelector:element})};
 let handler;
 const env=vm.createContext({location:{pathname:'/c/A'},window:element(),document:{...element(),createElement:()=>host,scrollingElement:{scrollTop:0}},MutationObserver:class{observe(){}},chrome:{runtime:{id:'nav',onMessage:{addListener(fn){handler=fn}}},storage:{local:{get:async()=>({})}}},clearTimeout,setTimeout});
 for(const name of require('../manifest.json').content_scripts[0].js)
   vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),env);

 let reply;
 handler({type:'chatnav:list'},{id:'nav'},value=>reply=value);
 assert.equal(reply.path,'/c/A');
 assert.equal(reply.items.length,0);
 handler({type:'chatnav:jump',path:'/c/B'},{id:'nav'},value=>reply=value);
 assert.equal(reply.ok,false);
});
function loadPopup(reply){
 const vm=require('node:vm'),fs=require('node:fs');
 const events=[];
 function elem(){return {children:[],textContent:'',attrs:{},replaceChildren(...items){this.children=items},append(...items){this.children.push(...items)},setAttribute(k,v){this.attrs[k]=v}}}
 const fields=new Map();
 const document={createElement:elem,querySelector(s){if(!fields.has(s))fields.set(s,elem());return fields.get(s)}};
 const chrome={tabs:{query:async()=>[{id:2}],sendMessage:async(id,msg)=>{
   assert.equal(id,2);events.push(msg);
   if(msg.type==='chatnav:list'){if(reply instanceof Error)throw reply;return reply}
   return {ok:true};
 }}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../popup.js'),'utf8'),{document,chrome,window:{close(){events.push({type:'closed'})}}});
 return {events,field:s=>document.querySelector(s),settle:()=>new Promise(r=>setTimeout(r,0))};
}
test('popup lists questions and jumps to the clicked one by key',async()=>{
 const {events,field,settle}=loadPopup({path:'/c/A',items:[{key:1,text:'진행'},{key:2,text:'진행',current:true},{key:3,text:'Java'}]});
 await settle();
 assert.deepEqual([...events.map(e=>e.type)],['chatnav:list']);
 assert.equal(field('#count').textContent,'3개');
 const rows=field('main').children;
 assert.equal(rows.length,3);
 assert.equal(rows[1].attrs['aria-current'],'true');
 assert.equal(rows[2].children[1].textContent,'Java');
 rows[1].onclick();
 assert.deepEqual({...events[1]},{type:'chatnav:jump',path:'/c/A',key:2});
 assert.equal(events[2].type,'closed');
});
test('popup explains an empty list and a non-ChatGPT tab',async()=>{
 let p=loadPopup({path:'/c/A',items:[]});await p.settle();
 assert.match(p.field('main').children[0].textContent,/아직 질문을 찾지 못했어요/);
 p=loadPopup(new Error('no receiver'));await p.settle();
 assert.match(p.field('main').children[0].textContent,/ChatGPT 대화를 열면/);
});
