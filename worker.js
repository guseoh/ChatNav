// Storage stays in the extension session. Tabs do not share question content.
const session=chrome.storage.session;
const prefix=id=>'chatnav:v2:'+id+':';
let queue=Promise.resolve();
async function handle(msg,tab){
  const key=prefix(tab)+msg.path;
  if(msg.op==='load')return (await session.get(key))[key]?.rows||[];
  if(msg.op==='clear'){await session.remove(key);return []}
  if(msg.op!=='store'||!Array.isArray(msg.rows))return [];
  const rows=msg.rows.slice(-1000).filter(r=>typeof r.id==='string'&&typeof r.text==='string')
    .map(r=>({order:Number.isSafeInteger(r.order)?r.order:null,id:r.id.slice(0,160),text:r.text.slice(0,360),offset:Number.isFinite(r.offset)?r.offset:null,offsetHeight:Number.isFinite(r.offsetHeight)?r.offsetHeight:null}));
  const data=await session.get(null);
  const keys=Object.keys(data).filter(k=>k.startsWith('chatnav:')&&k!==key)
    .sort((a,b)=>data[b].at-data[a].at);
  if(keys.length>=8)await session.remove(keys.slice(7));
  await session.set({[key]:{rows,at:Date.now()}});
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
    const keys=Object.keys(await session.get(null)).filter(k=>k.startsWith(prefix(id)));
    if(keys.length)await session.remove(keys);
  }).catch(()=>{});
});
