const ChatNavAdapter = (() => {
  const user = '[data-user-message-bubble],[data-message-author-role="user"],[data-turn="user"],[data-message-role="user"]';
  const wrapper = '[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"],[data-message-role="user"][id]';
  function conversationRoot(doc) {
    return doc.querySelector('[data-conversation-transcript]') ||
      doc.querySelector('main') || doc;
  }
  function extract(root, cid) {
    const items = new Map();
    for (const node of root.querySelectorAll(user)) {
      if(node.parentElement?.closest(user))continue;
      const turn = node.closest(wrapper) || node;
      const owner = node.closest('[data-chatgpt-selection-conversation-id]')?.getAttribute('data-chatgpt-selection-conversation-id');
      if (owner && cid && owner !== cid) continue;
      const author=node.querySelector('[data-message-author-role="user"]')||node;
      const child=author.querySelector('[data-user-message-bubble]');
      if(turn.getAttribute('data-message-role')==='user'&&!child&&turn===author)continue;
      const bubble=child||author;
      const id = turn.getAttribute('data-turn-key') || turn.getAttribute('data-turn-id') ||
        author.getAttribute('data-message-id') || bubble.getAttribute('data-message-id') || turn.getAttribute('id') || turn.getAttribute('data-testid') || bubble;
      const content = bubble.querySelector('.whitespace-pre-wrap') || bubble;
      const words=content.textContent.replace(/\s+/g,' ').trim();
      if(!words&&!bubble.querySelector('img, [data-testid*="attachment"], a[href]'))continue;
      const text=words||(bubble.querySelector('img')?'이미지 첨부':'파일 첨부');
      const seq=turn.getAttribute('data-testid')?.match(/^conversation-turn-(\d+)$/);
      items.set(id,{id,text,node:bubble,order:seq?Number(seq[1]):undefined});
    }
    return [...items.values()];
  }
  // A DOM snapshot is partial. Only a conversation switch resets the index.
  function merge(old, fresh, direction=1) {
    if (!fresh.length) return old;
    const updates=new Map(fresh.map(row=>[row.id,row]));
    const known=new Set(old.map(row=>row.id));
    const before=new Map();
    let pending=[],anchor;
    for(const row of updates.values()){
      if(!known.has(row.id)){pending.push(row);continue}
      before.set(row.id,pending);
      pending=[];
      anchor=row;
    }
    if(!anchor)return direction<0?[...pending,...old]:[...old,...pending];
    const result=[];
    for(const row of old){
      const replacement=updates.get(row.id);
      result.push(...(before.get(row.id)||[]),replacement||row);
      if(replacement===anchor)result.push(...pending);
    }
    return result;
  }
  // Keep the question history separate from transient page nodes.
  class QuestionIndex {
    constructor(path) { this.reset(path); }

    reset(path) {
      this.path = path;
      this.rows = [];
      this.nodes = new Map();
      this.mounted=[];
      this.offsets = new Map();
      this.active = undefined;
      this.scroller = null;
      this.lastY = undefined;
    }

    update(fresh, scroller, direction) {
      const y = scroller.scrollTop;
      const dir = direction || (scroller === this.scroller && y < this.lastY ? -1 : 1);
      this.scroller = scroller;
      this.lastY = y;
      const next = merge(this.rows, fresh.map(({id, text, order}) => ({id, text, order})), dir);
      if(next.length && next.every(r=>Number.isInteger(r.order)))next.sort((a,b)=>a.order-b.order);
      const changed = next.length !== this.rows.length ||
        next.some(({id, text, order}, i) => id !== this.rows[i]?.id || text !== this.rows[i]?.text || order !== this.rows[i]?.order);
      this.mounted=fresh.map(({id,node})=>[id,node]);
      this.nodes=new Map(this.mounted);
      this.rows = next;
      return changed;
    }
  }

  return {extract,merge,user,conversationRoot,QuestionIndex};
})();
if(typeof module!=='undefined')module.exports=ChatNavAdapter;
