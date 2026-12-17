const ChatNavAdapter = (() => {
  const user = '[data-user-message-bubble],[data-message-author-role="user"],[data-turn="user"]';
  const wrapper = '[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"]';
  function extract(root, cid) {
    const items = new Map();
    for (const node of root.querySelectorAll(user)) {
      if(node.parentElement?.closest(user))continue;
      const turn = node.closest(wrapper) || node;
      const owner = node.closest('[data-chatgpt-selection-conversation-id]')?.getAttribute('data-chatgpt-selection-conversation-id');
      if (owner && cid && owner !== cid) continue;
      const author=node.querySelector('[data-message-author-role="user"]')||node;
      const bubble=author.querySelector('[data-user-message-bubble]')||author;
      const msgNode=author.getAttribute('data-message-id')?author:
        bubble.getAttribute('data-message-id')?bubble:
        author.querySelector?.('[data-message-id]')||
        turn.querySelector?.('[data-message-author-role="user"][data-message-id]');
      const id = msgNode?.getAttribute('data-message-id') ||
        turn.getAttribute('data-turn-key') || turn.getAttribute('data-turn-id') || turn.getAttribute('data-testid') || bubble;
      const content = bubble.querySelector('.whitespace-pre-wrap') || bubble;
      const rawText = content.textContent.replace(/\s+/g,' ').trim();
      if (!rawText && node.matches?.('[data-turn="user"]') &&
        !node.querySelector('[data-message-author-role="user"],[data-user-message-bubble],img')) continue;
      const text = rawText || (bubble.querySelector('img')?'이미지 첨부':'파일 첨부');
      const seq=turn.getAttribute('data-testid')?.match(/^conversation-turn-(\d+)$/);
      items.set(id,{id,text,node:bubble,order:seq?Number(seq[1]):undefined});
    }
    return [...items.values()];
  }
  // Parse ChatGPT /backend-api/conversation/<cid> payload along the active branch.
  function parseConversation(data) {
    const mapping = data?.mapping;
    if (!mapping || typeof mapping !== 'object') return [];
    const chain = [];
    const seen = new Set();
    let cur = data.current_node;
    while (cur && !seen.has(cur) && mapping[cur]) {
      seen.add(cur);
      chain.push(mapping[cur]);
      cur = mapping[cur].parent;
    }
    chain.reverse();
    const rows = [];
    for (const entry of chain) {
      const msg = entry?.message;
      if (!msg || msg.author?.role !== 'user') continue;
      if (msg.metadata?.is_visually_hidden_from_conversation) continue;
      const parts = Array.isArray(msg.content?.parts) ? msg.content.parts : [];
      const textParts = parts.filter(p => typeof p === 'string').join(' ').replace(/\s+/g, ' ').trim();
      const hasImage = parts.some(p => p && typeof p === 'object' &&
        (p.content_type === 'image_asset_pointer' || String(p.content_type || '').includes('image')));
      const fallback = textParts || (typeof msg.content?.text === 'string' ? msg.content.text.replace(/\s+/g, ' ').trim() : '');
      const text = fallback || (hasImage ? '이미지 첨부' : '파일 첨부');
      const id = msg.id || entry.id;
      if (typeof id === 'string' && id) rows.push({id, text, order: undefined});
    }
    return rows;
  }
  async function fetchConversation(cid) {
    if (!cid || typeof fetch !== 'function') return null;
    try {
      const sessRes = await fetch('/api/auth/session', {credentials: 'include'});
      const token = sessRes.ok ? (await sessRes.json())?.accessToken : null;
      const headers = token ? {Authorization: 'Bearer ' + token} : {};
      const res = await fetch('/backend-api/conversation/' + encodeURIComponent(cid), {
        credentials: 'include',
        headers
      });
      if (!res.ok) return null;
      const data = await res.json();
      const rows = parseConversation(data);
      return rows.length ? rows : null;
    } catch {
      return null;
    }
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
      const merged=replacement?(replacement.order!==undefined||row.order===undefined?replacement:{...replacement,order:row.order}):row;
      result.push(...(before.get(row.id)||[]),merged);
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
      this.offsetHeights = new Map();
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
        next.some(({id, text}, i) => id !== this.rows[i]?.id || text !== this.rows[i]?.text);
      this.mounted=fresh.map(({id,node})=>[id,node]);
      this.nodes=new Map(this.mounted);
      this.rows = next;
      return changed;
    }
  }

  return {extract,parseConversation,fetchConversation,merge,user,QuestionIndex};
})();
if(typeof module!=='undefined')module.exports=ChatNavAdapter;
