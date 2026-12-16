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
test('direct navigation calls UI hooks around landing',()=>{
 const index=new QuestionIndex('/c/A'),events=[];
 const item=row(1,80);
 item.node.scrollIntoView=o=>events.push(o.behavior);
 item.node.parentElement={scrollHeight:400,clientHeight:100,getBoundingClientRect:()=>({top:0}),scrollBy:o=>events.push(o.top)};
 index.update([item],{scrollTop:0});
 const nav=createNavigator(index,{beforeLand:()=>events.push('before'),onLand:()=>events.push('after')});
 const original=global.getComputedStyle;
 try{global.getComputedStyle=()=>({overflowY:'auto'});nav.land(1)}
 finally{global.getComputedStyle=original}
 assert.deepEqual(events,['before','instant',0,'after']);
});
test('content scripts initialize in manifest order',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const element=()=>({style:{setProperty(){}},classList:{toggle(){}},querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}});
 const host={...element(),attachShadow:()=>({...element(),querySelector:element})};
 const env=vm.createContext({location:{pathname:'/c/A'},window:element(),document:{...element(),createElement:()=>host,scrollingElement:{scrollTop:0}},MutationObserver:class{observe(){}},chrome:{storage:{local:{get:async()=>({})}}},clearTimeout,setTimeout});
 for(const name of require('../manifest.json').content_scripts[0].js)
   vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),env);
});
