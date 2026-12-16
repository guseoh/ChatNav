chrome.action.onClicked.addListener(async tab=>{
  if(!tab.id)return;
  try{await chrome.tabs.sendMessage(tab.id,{type:'chatnav-open'})}
  catch{await chrome.action.setTitle({tabId:tab.id,title:'ChatGPT 탭에서 새로고침 후 열어 주세요'})}
});
