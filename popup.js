// The popup shows the question list of the current conversation; clicking one jumps to it.
const list=document.querySelector('main');
const count=document.querySelector('#count');
function note(text){
  const p=document.createElement('p');p.textContent=text;
  list.replaceChildren(p);
}
async function load(){
  let tabId,state;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    tabId=tab.id;
    state=await chrome.tabs.sendMessage(tabId,{type:'chatnav:list'});
    if(!Array.isArray(state?.items))throw Error();
  }catch{
    note('ChatGPT 대화를 열면 질문 목록이 보여요.');
    return;
  }
  if(!state.items.length){note('이 대화에서 아직 질문을 찾지 못했어요.');return}
  count.textContent=state.items.length+'개';
  list.replaceChildren();
  let current;
  state.items.forEach((item,i)=>{
    const row=document.createElement('button'),number=document.createElement('span'),label=document.createElement('em');
    number.textContent=String(i+1).padStart(2,'0');
    label.textContent=item.text;
    row.title=item.sub?item.text+'\n'+item.sub:item.text;
    if(item.current){row.setAttribute('aria-current','true');current=row}
    if(item.sub){
      const body=document.createElement('div'),sub=document.createElement('small');
      sub.textContent=item.sub;body.className='titled';
      body.append(label,sub);row.append(number,body);
    }else row.append(number,label);
    row.onclick=()=>{
      chrome.tabs.sendMessage(tabId,{type:'chatnav:jump',path:state.path,key:item.key})?.catch?.(()=>{});
      window.close();
    };
    list.append(row);
  });
  current?.scrollIntoView?.({block:'center'});
}
load();
