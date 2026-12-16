const input=document.querySelector('input');
const list=document.querySelector('main');
const statusLine=document.querySelector('[role=status]');
const refreshButton=document.querySelector('footer button');
const scanButton=document.querySelector('#scan');
let tabId, snapshot, serial=0;
async function select(type,item){
  const request=++serial;
  if(type==='jump')statusLine.textContent='위치 확인 중…';
  try{
    const result=await chrome.tabs.sendMessage(tabId,{
      type:'chatnav:'+type,path:snapshot.path,key:item?.key,text:item?.text
    });
    if(request!==serial)return;
    if(result?.miss){
      document.querySelector('#back').hidden=!result.canGoBack;
      statusLine.textContent='현재 페이지에 질문 위치 없음';
      return;
    }
    if(result?.ok){
      if(type==='jump'){
        const previous=list.querySelector('[aria-current]');
        previous?.removeAttribute('aria-current');
        item.button?.setAttribute('aria-current','true');
        if(snapshot.current)snapshot.current.current=false;
        snapshot.current=item;
        item.current=true;
        document.querySelector('#back').hidden=false;
        statusLine.textContent='이동 완료';
      }else if(type==='scan'){
        statusLine.textContent='탐색 중…';
        refreshScan(request);
      }else await load(true);
      return;
    }
  }catch{}
  statusLine.textContent='대화가 바뀌었습니다. 다시 열어 주세요.';
}
async function refreshScan(request){
  try{
    while(request===serial){
      await new Promise(resolve=>setTimeout(resolve,600));
      if(request!==serial)return;
      const next=await chrome.tabs.sendMessage(tabId,{type:'chatnav:list',path:snapshot.path});
      if(request!==serial||next.path!==snapshot.path)return;
      if(!next.busy||next.items.length!==snapshot.items.length){
        const y=list.scrollTop;
        snapshot=next;render();list.scrollTop=y;
      }
      if(!next.busy)return;
      statusLine.textContent='탐색 중…';
    }
  }catch{statusLine.textContent='다시 열어 주세요.'}
}
function render(){
  list.replaceChildren();
  const term=input.value.trim().toLowerCase();
  snapshot.items.forEach((item,i)=>{
    const start=item.text.toLowerCase().indexOf(term);
    if(start<0)return;
    const row=document.createElement('button');
    const number=document.createElement('span');
    const label=document.createElement('em');
    number.textContent=String(i+1).padStart(2,'0');
    if(term){
      const mark=document.createElement('mark');
      mark.textContent=item.text.slice(start,start+term.length);
      label.append(item.text.slice(0,start),mark,item.text.slice(start+term.length));
    }else label.textContent=item.text;
    if(item.current)snapshot.current=item;
    item.button=row;row.key=item.key;row.title=item.text;
    if(item.current)row.setAttribute('aria-current','true');
    row.append(number,label);
    row.onclick=()=>select('jump',item);
    list.append(row);
  });
  document.querySelector('#count').textContent=(term?list.childElementCount+' / ':'')+snapshot.items.length;
  statusLine.textContent=term&&!list.children.length?'검색 결과 없음':snapshot.items.length?'확인한 질문 · 전체 수 미확인':'확인된 질문 없음';
  list.scrollTop=0;
  if(!term)list.querySelector('[aria-current]')?.scrollIntoView({block:'center'});
}
async function load(preserve=false){
  const y=list.scrollTop;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    snapshot=await chrome.tabs.sendMessage(tabId,{type:'chatnav:list'});
    if(!snapshot?.items)throw Error();
  }catch{
    statusLine.textContent='ChatGPT 대화 탭에서 새로고침 후 열어 주세요.';
    input.disabled=true;
    return;
  }
  refreshButton.hidden=false;
  const back=document.querySelector('#back');
  back.hidden=!snapshot.canGoBack;
  back.onclick=()=>select('back');
  document.querySelector('#clear').onclick=()=>select('clear');
  refreshButton.onclick=()=>select('refresh');
  scanButton.onclick=()=>select('scan');
  input.oninput=render;
  document.onkeydown=e=>{
    if(e.isComposing)return;
    const current=document.activeElement;
    if(e.key==='Enter'&&current===input)list.firstElementChild?.click();
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      if(current===input)list.firstElementChild?.focus();
      else if(e.key==='ArrowUp')(current.previousElementSibling||input).focus();
      else current.nextElementSibling?.focus();
    }
  };
  render();
  if(preserve)list.scrollTop=y;
}
load();
