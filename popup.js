const input=document.querySelector('input');
const list=document.querySelector('main');
const statusLine=document.querySelector('[role=status]');
const scanButton=document.querySelector('footer button');
let tabId, snapshot;
async function select(type,item){
  try{
    const result=await chrome.tabs.sendMessage(tabId,{
      type:'chatnav:'+type,path:snapshot.path,key:item?.key,text:item?.text
    });
    if(result?.ok)return window.close();
  }catch{}
  statusLine.textContent='대화가 바뀌었습니다. 다시 열어 주세요.';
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
    row.title=item.text;
    if(item.current)row.setAttribute('aria-current','true');
    row.append(number,label);
    row.onclick=()=>select('jump',item);
    list.append(row);
  });
  document.querySelector('#count').textContent=list.childElementCount+' / '+snapshot.items.length;
  statusLine.textContent=term&&!list.children.length?'검색 결과 없음':snapshot.items.length?'확인된 질문 기준':'확인된 질문 없음';
  list.scrollTop=0;
  if(!term)list.querySelector('[aria-current]')?.scrollIntoView({block:'center'});
}
async function load(){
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
  scanButton.hidden=!snapshot.items.length&&!snapshot.path.includes('/c/');
  const back=document.querySelector('#back');
  back.hidden=!snapshot.canGoBack;
  back.onclick=()=>select('back');
  document.querySelector('#clear').onclick=()=>select('clear');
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
}
load();
