const ChatNavAdapter = (() => {
  const user = '[data-user-message-bubble],[data-message-author-role="user"],[data-turn="user"]';
  const wrapper = '[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"]';
  function extract(root, cid) {
    const items = new Map();
    for (const node of root.querySelectorAll(user)) {
      const turn = node.closest(wrapper) || node;
      const owner = node.closest('[data-chatgpt-selection-conversation-id]')?.getAttribute('data-chatgpt-selection-conversation-id');
      if (owner && cid && owner !== cid) continue;
      const bubble = node.querySelector('[data-user-message-bubble],[data-message-author-role="user"]') || node;
      const id = turn.getAttribute('data-turn-key') || turn.getAttribute('data-turn-id') ||
        bubble.getAttribute('data-message-id') || turn.getAttribute('data-testid') || bubble;
      const content = bubble.querySelector('.whitespace-pre-wrap') || bubble;
      const text = content.textContent.replace(/\s+/g,' ').trim() || (bubble.querySelector('img')?'이미지 첨부':'파일 첨부');
      items.set(id,{id,text,node:bubble});
    }
    return [...items.values()];
  }
  function merge(old, fresh) {
    if (!fresh.length) return old;
    const first = old.findIndex(x=>x.id===fresh[0].id);
    const last = old.findIndex(x=>x.id===fresh.at(-1).id);
    const ids = new Set(fresh.map(x=>x.id));
    if(first<0 && last<0 && !old.some(x=>ids.has(x.id))) return fresh;
    const before = first<0 ? [] : old.slice(0,first);
    const after = last<0 ? [] : old.slice(last+1);
    return [...before.filter(x=>!ids.has(x.id)),...fresh,...after.filter(x=>!ids.has(x.id))];
  }
  return {extract,merge,user};
})();
if(typeof module!=='undefined')module.exports=ChatNavAdapter;
