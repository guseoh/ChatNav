const ChatNavAdapter = (() => {
  // The search unit is the box around a whole question; a question sent as a file alone has no bubble.
  const user = '[data-chatgpt-search-unit-key$=":user"],[data-user-message-bubble],[data-message-author-role="user"],[data-turn="user"]';
  const conversationMark = '[data-chatgpt-selection-conversation-id]';
  const wrapper = '[data-turn-key],[data-turn-id],[data-testid^="conversation-turn-"]';
  const attachmentOnly = new Set(['이미지 첨부', '파일 첨부']);
  // Titles are one plain line: drop the markdown marks people type and answers use.
  function tidy(value) {
    const plainText = value
      .replace(/```[\w+-]*/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!?\[([^\]]*)\]\((?:https?:|#|\/)[^)\s]*\)/g, '$1')
      // "**bold**", but not a path glob such as src/**/*.ts
      .replace(/(^|[\s(\["'])\*\*(?=[^\s*\/])(.*?[^\s*\/])\*\*(?![*\/\w])/g, '$1$2')
      .replace(/^\s*(?:#{1,6}|>)\s+/, '')
      .replace(/\s+/g, ' ').trim();
    return plainText || value;
  }
  // An answer's first heading usually names the topic, which "다음 진행" does not.
  function firstHeading(markdown) {
    let fence;
    for (const line of markdown.split('\n')) {
      const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
      if (mark) {
        if (!fence) fence = mark;
        else if (mark[0] === fence[0] && mark.length >= fence.length) fence = undefined;
        continue;
      }
      if (fence) continue;
      const heading = line.match(/^ {0,3}#{1,4}\s+(.*?)(?:\s+#+)?\s*$/)?.[1];
      if (heading) return tidy(heading).slice(0, 120);
    }
  }
  // Headings of the answers on screen. A turn box holds its question and answer together;
  // the older layout has a turn each, matched by turn number.
  function addHeadings(root, rows) {
    const turns = new Map();
    if (rows.some(r => r.order !== undefined)) {
      for (const turn of root.querySelectorAll('[data-testid^="conversation-turn-"]')) {
        const n = turn.getAttribute('data-testid')?.match(/^conversation-turn-(\d+)$/)?.[1];
        if (n) turns.set(Number(n), turn);
      }
    }
    for (const row of rows) {
      const heading = row.node?.closest?.('[data-turn-key]')?.querySelector?.(
        '[data-chatgpt-search-unit-key$=":assistant"] :is(h1,h2,h3,h4):not(.sr-only)') ||
        turns.get(row.order + 1)?.querySelector?.(
          '[data-message-author-role="assistant"] :is(h1,h2,h3,h4):not(.sr-only)');
      const sub = heading?.textContent.replace(/\s+/g, ' ').trim().slice(0, 120);
      if (sub) row.sub = sub;
    }
  }
  // Most scans meet the same bubbles with the same text again.
  const titles = new WeakMap();
  function titleOf(bubble, raw) {
    const hit = titles.get(bubble);
    if (hit?.raw === raw) return hit.title;
    const title = tidy(raw.replace(/\s+/g,' ').trim());
    titles.set(bubble, {raw, title});
    return title;
  }
  function extract(root, cid) {
    const items = new Map();
    // Both checks below used to walk every bubble's ancestors up to the root. Matches come in
    // document order, so a nested match always follows the outer one it sits in; and the owner
    // lookup is only needed when the page marks conversations at all.
    const scoped = !!cid && (typeof root.querySelector !== 'function' || !!root.querySelector(conversationMark));
    let outer = null;
    for (const node of root.querySelectorAll(user)) {
      if (outer && outer !== node && typeof outer.contains === 'function' ? outer.contains(node) : node.parentElement?.closest(user)) continue;
      outer = node;
      // ChatGPT keeps the conversation you just left in the page, hidden.
      if (typeof node.checkVisibility === 'function' && !node.checkVisibility()) continue;
      const turn = node.closest(wrapper) || node;
      // The mark sits around the question or, in the turn box, beside it. It also catches the
      // previous conversation in the moment before the page hides it.
      const mark = scoped ? node.closest(conversationMark) || turn.querySelector?.(conversationMark) : null;
      const owner = mark?.getAttribute('data-chatgpt-selection-conversation-id');
      if (owner && cid && owner !== cid) continue;
      const author=node.querySelector('[data-message-author-role="user"]')||node;
      const bubble=author.querySelector('[data-user-message-bubble]')||author;
      const msgNode=author.getAttribute('data-message-id')?author:
        bubble.getAttribute('data-message-id')?bubble:
        author.querySelector?.('[data-message-id]')||
        turn.querySelector?.('[data-message-author-role="user"][data-message-id]');
      const keys = [msgNode?.getAttribute('data-message-id'), turn.getAttribute('data-turn-key'),
        turn.getAttribute('data-turn-id'), turn.getAttribute('data-testid')];
      const aliases = [...new Set(keys.filter(k => typeof k === 'string' && k))];
      const id = aliases[0] || bubble;
      const content = bubble.querySelector('.whitespace-pre-wrap') || bubble;
      // A search unit without a bubble holds only attachment cards: the list's label names them better.
      const bare = bubble === node && !!node.matches?.('[data-chatgpt-search-unit-key]');
      const rawText = bare ? '' : titleOf(bubble, content.textContent);
      if (!rawText && node.matches?.('[data-turn="user"]') &&
        !node.querySelector('[data-message-author-role="user"],[data-user-message-bubble],img')) continue;
      const text = rawText || (bubble.querySelector('img')?'이미지 첨부':'파일 첨부');
      const seq=turn.getAttribute('data-testid')?.match(/^conversation-turn-(\d+)$/);
      items.set(id,{id,text,node:bubble,order:seq?Number(seq[1]):undefined,aliases});
    }
    const rows = [...items.values()];
    addHeadings(root, rows);
    return rows;
  }
  function ancestry(mapping, leaf) {
    const ids = new Set();
    for (let cur = leaf; cur && !ids.has(cur) && mapping[cur]; cur = mapping[cur].parent) ids.add(cur);
    return [...ids];
  }
  // The server's current branch, unless the page shows another one: switching between the versions
  // of an edited question happens in the page only. `shown` lists message ids in page order.
  function leafFor(data, shown) {
    const mapping = data.mapping;
    let node;
    for (let i = shown.length - 1; i >= 0 && !node; i--) {
      const key = mapping[shown[i]] ? shown[i] : Object.keys(mapping).find(k => mapping[k].message?.id === shown[i]);
      if (mapping[key]?.message?.author?.role === 'user') node = key;
    }
    if (!node || ancestry(mapping, data.current_node).includes(node)) return data.current_node;
    const seen = new Set();
    while (!seen.has(node)) {
      seen.add(node);
      const child = mapping[node].children?.at(-1);
      if (!mapping[child]) break;
      node = child;
    }
    return node;
  }
  // Parse ChatGPT /backend-api/conversation/<cid> payload along one branch.
  function parseConversation(data, shown = []) {
    const mapping = data?.mapping;
    if (!mapping || typeof mapping !== 'object') return [];
    return rowsAlong(mapping, leafFor(data, shown));
  }
  function rowsAlong(mapping, leaf) {
    const chain = ancestry(mapping, leaf).reverse().map(id => mapping[id]);
    const rows = [];
    for (const entry of chain) {
      const msg = entry?.message;
      if (!msg || msg.metadata?.is_visually_hidden_from_conversation) continue;
      if (msg.author?.role === 'assistant') {
        const row = rows[rows.length - 1];
        // Tool calls and reasoning are addressed or typed differently from the answer itself.
        if (!row || row.sub || (msg.recipient && msg.recipient !== 'all') ||
          !['text', 'multimodal_text', undefined].includes(msg.content?.content_type)) continue;
        const parts = Array.isArray(msg.content?.parts) ? msg.content.parts : [];
        const sub = firstHeading(parts.filter(p => typeof p === 'string').join('\n'));
        if (sub) row.sub = sub;
        continue;
      }
      if (msg.author?.role !== 'user') continue;
      const parts = Array.isArray(msg.content?.parts) ? msg.content.parts : [];
      const textParts = parts.filter(p => typeof p === 'string').join(' ').replace(/\s+/g, ' ').trim();
      const hasImage = parts.some(p => p && typeof p === 'object' &&
        (p.content_type === 'image_asset_pointer' || String(p.content_type || '').includes('image')));
      const fallback = textParts || (typeof msg.content?.text === 'string' ? msg.content.text.replace(/\s+/g, ' ').trim() : '');
      // Without text, a file's name says more than "파일 첨부"; image names rarely do.
      const files = (Array.isArray(msg.metadata?.attachments) ? msg.metadata.attachments : []).filter(a => a?.name &&
        !String(a.mime_type || a.mimeType || '').startsWith('image/') && !/\.(png|jpe?g|gif|webp|heic)$/i.test(a.name));
      const fileLabel = files.length ? files[0].name + (files.length > 1 ? ' 외 ' + (files.length - 1) + '개' : '') : '';
      const text = fallback ? tidy(fallback) : fileLabel || (hasImage ? '이미지 첨부' : '파일 첨부');
      const id = msg.id || entry.id;
      if (typeof id !== 'string' || !id) continue;
      const row = {id, text, order: undefined};
      if (typeof entry.id === 'string' && entry.id && entry.id !== id) row.aliases = [entry.id];
      rows.push(row);
    }
    return rows;
  }
  // The session token is reused for a few minutes (kept in memory only), and calls for the same
  // conversation that overlap share one request instead of downloading the JSON again.
  let session = {token: null, at: 0};
  const inflight = new Map();
  const parsed = new WeakMap();
  async function accessToken(force) {
    if (!force && session.token && Date.now() - session.at < 5 * 60e3) return session.token;
    const res = await fetch('/api/auth/session', {credentials: 'include'});
    const token = res.ok ? (await res.json())?.accessToken || null : null;
    session = {token, at: Date.now()};
    return token;
  }
  function download(cid) {
    if (inflight.has(cid)) return inflight.get(cid);
    const job = (async () => {
      try {
        const get = token => fetch('/backend-api/conversation/' + encodeURIComponent(cid), {
          credentials: 'include',
          headers: token ? {Authorization: 'Bearer ' + token} : {}
        });
        let token = await accessToken(false);
        let res = await get(token);
        // A reused token may have expired: refresh it once.
        if ((res.status === 401 || res.status === 403) && token) res = await get(await accessToken(true));
        return res.ok ? await res.json() : null;
      } catch {
        return null;
      } finally {
        inflight.delete(cid);
      }
    })();
    inflight.set(cid, job);
    return job;
  }
  async function fetchConversation(cid, shown = []) {
    if (!cid || typeof fetch !== 'function') return null;
    const data = await download(cid);
    if (!data?.mapping || typeof data.mapping !== 'object') return null;
    try {
      const leaf = leafFor(data, shown);
      if (!parsed.has(data)) parsed.set(data, new Map());
      const branches = parsed.get(data);
      if (!branches.has(leaf)) branches.set(leaf, rowsAlong(data.mapping, leaf));
      const rows = branches.get(leaf);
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
  const plain = ({id, text, order}) => ({id, text, order});
  const positional = key => /^conversation-turn-\d+$/.test(key);
  // Keep the question history separate from transient page nodes.
  // API rows (message UUID) and DOM rows (turn key fallback) can name the same question,
  // so every known identifier maps to one canonical row id.
  class QuestionIndex {
    constructor(path) { this.reset(path); }

    reset(path) {
      this.path = path;
      this.rows = [];
      this.nodes = new Map();
      this.mounted=[];
      this.offsets = new Map();
      this.offsetHeights = new Map();
      this.aliases = new Map();
      this.apiIds = new Set();
      this.apiText = new Map();
      this.subs = new Map(); // question id -> first heading of its answer
      this.authoritative = false;
      this.active = undefined;
      this.scroller = null;
      this.lastY = undefined;
    }

    // Row ids as a Set, rebuilt only when the rows array is replaced (every change replaces it).
    rowIds() {
      if (this.idsFor !== this.rows) { this.ids = new Set(this.rows.map(r => r.id)); this.idsFor = this.rows; }
      return this.ids;
    }

    // Place of a question in the list, or -1. Indexed once per rows array, like rowIds.
    positionOf(id) {
      if (this.placesFor !== this.rows) { this.places = new Map(this.rows.map((r, i) => [r.id, i])); this.placesFor = this.rows; }
      return this.places.get(id) ?? -1;
    }

    canonical(id) {
      return this.aliases.has(id) ? this.aliases.get(id) : id;
    }

    aliasesOf(id) {
      const out = [id];
      for (const [alias, canonical] of this.aliases) if (canonical === id && alias !== id) out.push(alias);
      return out;
    }

    resolveNode(id) {
      return this.nodes.get(this.canonical(id)) || this.nodes.get(id);
    }

    // Re-key everything stored under `from` to `to`, dropping the duplicate row.
    fold(from, to) {
      if (from === to) return;
      const fromIdx = this.rows.findIndex(r => r.id === from);
      const toIdx = this.rows.findIndex(r => r.id === to);
      if (fromIdx >= 0) {
        const old = this.rows[fromIdx];
        if (toIdx < 0) {
          this.rows = this.rows.map((r, i) => i === fromIdx ? {...r, id: to} : r);
        } else {
          const kept = this.rows[toIdx];
          const order = kept.order !== undefined ? kept.order : old.order;
          this.rows = this.rows.filter((_, i) => i !== fromIdx).map(r => r.id === to ? {...r, order} : r);
        }
      }
      for (const map of [this.offsets, this.offsetHeights, this.nodes, this.subs]) {
        if (map.has(from)) {
          if (!map.has(to)) map.set(to, map.get(from));
          map.delete(from);
        }
      }
      this.mounted = this.mounted.map(([id, node]) => [id === from ? to : id, node]);
      for (const [alias, canonical] of this.aliases) if (canonical === from) this.aliases.set(alias, to);
      this.aliases.set(from, to);
    }

    // Pick the canonical id for a fresh row, folding rows that turned out to be the same question.
    claim(row) {
      const keys = [row.id, ...(Array.isArray(row.aliases) ? row.aliases : [])].filter(k => typeof k === 'string' && k);
      if (!keys.length) return row.id;
      const known = this.rowIds();
      const find = list => list.map(k => this.aliases.has(k) ? this.aliases.get(k) : known.has(k) ? k : undefined)
        .filter(k => k !== undefined);
      // A conversation-turn number names a place, not a message: an edited question takes over the
      // number of the one it replaced. It links rows only while one side has no identity of its own.
      const own = keys.filter(k => !positional(k)), mine = find(own);
      const byPlace = find(keys.filter(positional)).filter(h => !own.length || positional(h) || mine.includes(h));
      const hits = [...new Set([...mine, ...byPlace])];
      const id = hits.find(h => this.apiIds.has(h)) ?? hits.find(h => known.has(h)) ?? hits[0] ?? row.id;
      for (const other of hits) if (other !== id) this.fold(other, id);
      for (const k of keys) this.aliases.set(k, id);
      return id;
    }

    update(fresh, scroller, direction) {
      const y = scroller.scrollTop;
      const dir = direction || (scroller === this.scroller && y < this.lastY ? -1 : 1);
      this.scroller = scroller;
      this.lastY = y;
      const prev = this.rows;
      const seen = new Set(), live = [];
      let retitled = false;
      for (const row of fresh) {
        const id = this.claim(row);
        if (seen.has(id)) continue;
        seen.add(id);
        // The page cannot name an attached file, so the list's label wins over the placeholder.
        const text = (attachmentOnly.has(row.text) && this.apiText.get(id)) || row.text;
        if (row.sub && this.subs.get(id) !== row.sub) { this.subs.set(id, row.sub); retitled = true; }
        live.push({...row, id, text});
      }
      const snapshot = live.map(plain);
      let next;
      if (this.authoritative) {
        // The API list is the true order. A snapshot with no known row cannot be placed,
        // so it only refreshes rows we already know instead of being glued to either end.
        const known = this.rowIds();
        next = merge(this.rows, snapshot.some(r => known.has(r.id)) ? snapshot : snapshot.filter(r => known.has(r.id)), dir);
      } else {
        next = merge(this.rows, snapshot, dir);
        if(next.length && next.every(r=>Number.isInteger(r.order)))next.sort((a,b)=>a.order-b.order);
      }
      const changed = retitled || next.length !== prev.length ||
        next.some(({id, text}, i) => id !== prev[i]?.id || text !== prev[i]?.text);
      this.mounted=live.map(({id,node})=>[id,node]);
      this.nodes=new Map(this.mounted);
      this.rows = next;
      return changed;
    }

    // Adopt the full API list as the source of truth for membership and order.
    adopt(fetched) {
      this.apiIds = new Set(fetched.map(r => r.id));
      this.apiText = new Map(fetched.map(r => [r.id, r.text]));
      for (const r of fetched) {
        for (const k of [r.id, ...(Array.isArray(r.aliases) ? r.aliases : [])]) {
          if (typeof k !== 'string' || !k) continue;
          const current = this.aliases.has(k) ? this.aliases.get(k) : k;
          if (current !== r.id && (this.rows.some(x => x.id === current) || this.nodes.has(current))) this.fold(current, r.id);
          this.aliases.set(k, r.id);
        }
      }
      const orderMap = new Map(this.rows.map(r => [r.id, r.order]));
      const liveExtra = this.rows.filter(r => !this.apiIds.has(r.id) && this.nodes.get(r.id)?.isConnected).map(plain);
      const next = [...fetched.map(r => {
        const o = orderMap.get(r.id);
        return o !== undefined ? {...plain(r), order: o} : plain(r);
      }), ...liveExtra];
      const keep = new Set(next.map(r => r.id));
      for (const k of [...this.offsets.keys()]) if (!keep.has(k)) { this.offsets.delete(k); this.offsetHeights.delete(k); }
      for (const r of fetched) if (r.sub) this.subs.set(r.id, r.sub); else this.subs.delete(r.id);
      this.rows = next;
      this.authoritative = true;
      return next;
    }
  }

  return {tidy,firstHeading,extract,parseConversation,fetchConversation,merge,user,QuestionIndex};
})();
if(typeof module!=='undefined')module.exports=ChatNavAdapter;
