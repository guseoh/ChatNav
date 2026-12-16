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
test('popup only reads on open and dispatches the selected duplicate by key',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const events=[];
 function elem(){return {children:[],value:'',replaceChildren(){this.children=[]},append(...items){this.children.push(...items)},get childElementCount(){return this.children.length},setAttribute(){},querySelector(){return null}}}
 const fields=new Map();
 const document={createElement:elem,querySelector(s){if(!fields.has(s))fields.set(s,elem());return fields.get(s)}};
 const chrome={tabs:{query:async()=>[{id:2}],sendMessage:async(id,msg)=>{
   assert.equal(id,2);events.push(msg);
   return msg.type==='chatnav:list'?{path:'/c/A',items:[{key:1,text:'진행'},{key:2,text:'진행'},{key:3,text:'Java'}]}:{ok:true};
 }}};
 await vm.runInNewContext(fs.readFileSync(require.resolve('../popup.js'),'utf8'),{document,chrome,window:{close(){events.push("closed")}}});
 assert.deepEqual(events.map(e=>e.type),['chatnav:list']);
 const search=fields.get('input');search.value='진행';search.oninput();
 assert.equal(fields.get('main').childElementCount,2);
 await fields.get('main').children[1].onclick();
 assert.equal(events.length,2);
 assert.equal(fields.get('input').value,'진행');
 assert.equal(fields.get('#back').hidden,false);
 assert.equal(events[1].key,2);
 assert.equal(events[1].type,'chatnav:jump');
 await fields.get('footer button').onclick();
 assert.equal(events[2].type,'chatnav:refresh');
 await fields.get('#scan').onclick();
 assert.ok(events.some(e=>e.type==='chatnav:scan'));
});
