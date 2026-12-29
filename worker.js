// Storage stays in the extension session. Tabs do not share question content.
const session=chrome.storage.session;
const prefix=id=>'chatnav:v2:'+id+':';
let queue=Promise.resolve();
// When each conversation was stored. Read from storage once per worker start: reading every
// conversation back on each store costs more than the store itself.
let times;
async function known(){
  if(!times){
    const data=await session.get(null);
    times=new Map(Object.keys(data).filter(k=>k.startsWith('chatnav:')).map(k=>[k,data[k].at]));
  }
  return times;
}
async function drop(keys){
  if(!keys.length)return;
  await session.remove(keys);
  for(const k of keys)times?.delete(k);
}
async function handle(msg,tab){
  const key=prefix(tab)+msg.path;
  if(msg.op==='load')return (await session.get(key))[key]?.rows||[];
  if(msg.op==='clear'){await drop([key]);return []}
  if(msg.op!=='store'||!Array.isArray(msg.rows))return [];
  const rows=msg.rows.slice(-1000).filter(r=>typeof r.id==='string'&&typeof r.text==='string')
    .map(r=>({order:Number.isSafeInteger(r.order)?r.order:null,id:r.id.slice(0,160),text:r.text.slice(0,360),offset:Number.isFinite(r.offset)?r.offset:null,offsetHeight:Number.isFinite(r.offsetHeight)?r.offsetHeight:null}));
  const at=await known();
  const keys=[...at.keys()].filter(k=>k!==key).sort((a,b)=>at.get(b)-at.get(a));
  if(keys.length>=8)await drop(keys.slice(7));
  const now=Date.now();
  await session.set({[key]:{rows,at:now}});
  at.set(key,now);
  return [];
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||sender.tab?.id==null||msg?.type!=='index'||
    !/^\/(?:g\/[^/]+(?:\/[^/]+)*\/)?c\/[\w-]+\/?$/.test(msg.path))return;
  queue=queue.then(()=>handle(msg,sender.tab.id)).catch(()=>[]).then(reply).catch(()=>{});
  return true;
});
chrome.tabs.onRemoved.addListener(id=>{
  queue=queue.then(async()=>{
    await drop([...(await known()).keys()].filter(k=>k.startsWith(prefix(id))));
  }).catch(()=>{});
});
