const test=require('node:test'),assert=require('node:assert/strict');
const fresh=()=>{delete require.cache[require.resolve('../adapter.js')];return require('../adapter.js')};
const conversation={current_node:'a1',mapping:{root:{id:'root',parent:null,message:null},
 u1:{id:'u1',parent:'root',message:{id:'m1',author:{role:'user'},content:{parts:['질문']}}},
 a1:{id:'a1',parent:'u1',message:{id:'x1',author:{role:'assistant'},content:{parts:['답']}}}}};
function server({expireFirst=false}={}){
 const calls=[];let tokens=0;
 global.fetch=async(url,opts)=>{
  calls.push(String(url).includes('session')?'session':'conversation');
  if(String(url).includes('session'))return {ok:true,status:200,json:async()=>({accessToken:'t'+(++tokens)})};
  await new Promise(r=>setTimeout(r,10));
  if(expireFirst&&opts.headers.Authorization==='Bearer t1')return {ok:false,status:401,json:async()=>({})};
  return {ok:true,status:200,json:async()=>conversation};
 };
 return calls;
}
test('overlapping loads of one conversation share a request and the token is reused',async()=>{
 const {fetchConversation}=fresh();const calls=server();
 const [a,b]=await Promise.all([fetchConversation('c1'),fetchConversation('c1')]);
 assert.equal(a,b);assert.equal(a.length,1);
 assert.deepEqual(calls,['session','conversation']);
 await fetchConversation('c1');
 assert.deepEqual(calls,['session','conversation','conversation'],'a later load fetches again but reuses the token');
});
test('an expired reused token is refreshed once',async()=>{
 const {fetchConversation}=fresh();const calls=server({expireFirst:true});
 const rows=await fetchConversation('c2');
 assert.equal(rows.length,1);
 assert.deepEqual(calls,['session','conversation','session','conversation']);
});
