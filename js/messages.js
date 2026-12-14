/* ============================================================
   ARSTOK messages — local prototype chat UI.
   Real-time messaging requires a backend (WebSockets).
   ============================================================ */

function initMessages() {
  const me = requireAuth(); if (!me) return;
  const params = new URLSearchParams(location.search);
  const listEl = document.getElementById('convoList');
  const chatEl = document.getElementById('chatPane');
  let activeId = null;

  function getOrCreateConvos() {
    let cs = Store.convos();
    /* ensure a conversation with every demo creator exists (labelled demo) */
    Store.users().filter(u => u.username !== me.username && u.demo).forEach(u => {
      if (!cs.some(c => c.members.includes(me.username) && c.members.includes(u.username))) {
        cs.push({
          id: uid(), members: [me.username, u.username], demo: true,
          messages: [{ from: u.username, text: 'Hey! Thanks for checking ARSTOK — this chat is a local prototype, messages never leave your browser.', createdAt: Date.now() - 3600000 }],
          readBy: {}
        });
      }
    });
    Store.saveConvos(cs);
    return cs;
  }
  function otherOf(c) { return c.members.find(m => m !== me.username); }
  function isUnread(c) {
    const last = c.messages[c.messages.length - 1];
    return last && last.from !== me.username && c.readBy?.[me.username] !== last.createdAt;
  }

  function renderList() {
    const cs = getOrCreateConvos().sort((a, b) => (b.messages.at(-1)?.createdAt || 0) - (a.messages.at(-1)?.createdAt || 0));
    listEl.innerHTML = cs.map(c => {
      const u = Store.users().find(x => x.username === otherOf(c));
      const last = c.messages[c.messages.length - 1];
      return `<div class="convo ${c.id === activeId ? 'active' : ''} ${isUnread(c) ? 'unread' : ''}" data-id="${c.id}" role="button" tabindex="0">
        ${avatarImg(u, 'av-40')}
        <div style="flex:1;min-width:0">
          <div style="font-weight:700;font-size:.9rem">@${esc(u ? u.username : '?')} ${c.demo ? '<span class="badge badge-demo">demo</span>' : ''}</div>
          <div class="prev">${last ? esc(last.from === me.username ? 'You: ' + last.text : last.text) : 'No messages'}</div>
        </div>
        ${isUnread(c) ? '<span class="unread-dot" aria-label="Unread"></span>' : ''}
      </div>`;
    }).join('');
    listEl.querySelectorAll('.convo').forEach(el => {
      const open = () => { activeId = el.dataset.id; renderList(); renderChat(); };
      el.addEventListener('click', open);
      el.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
    });
  }
  function renderChat() {
    const cs = getOrCreateConvos();
    const c = cs.find(x => x.id === activeId);
    if (!c) {
      chatEl.innerHTML = `<div class="empty" style="margin:auto"><div class="ico">${I.chat}</div><h3>Select a conversation</h3><p>Choose someone from the list to start chatting.</p></div>`;
      return;
    }
    const u = Store.users().find(x => x.username === otherOf(c));
    chatEl.innerHTML = `
      <div class="chat-head">${avatarImg(u, 'av-40')}
        <div><div style="font-weight:700">@${esc(u.username)}</div><div class="small" style="color:var(--faint)">${c.demo ? 'Demo conversation — stored locally' : 'Local prototype chat'}</div></div>
      </div>
      <div class="chat-body" id="chatBody">
        ${c.messages.map(m => `<div class="bubble ${m.from === me.username ? 'me' : 'them'}">${esc(m.text)}<span class="t">${timeAgo(m.createdAt)}</span></div>`).join('')}
      </div>
      <form class="chat-input" id="chatForm">
        <input class="input" id="msgInput" placeholder="Message @${esc(u.username)}…" maxlength="500" aria-label="Message">
        <button class="btn btn-primary" type="submit" aria-label="Send">${I.send}</button>
      </form>`;
    const body = chatEl.querySelector('#chatBody');
    body.scrollTop = body.scrollHeight;
    const last = c.messages[c.messages.length - 1];
    if (last && last.from !== me.username) {
      c.readBy = c.readBy || {}; c.readBy[me.username] = last.createdAt;
      Store.saveConvos(cs);
    }
    chatEl.querySelector('#chatForm').addEventListener('submit', e => {
      e.preventDefault();
      const inp = chatEl.querySelector('#msgInput');
      const text = inp.value.trim();
      if (!text) return;
      c.messages.push({ from: me.username, text, createdAt: Date.now() });
      Store.saveConvos(cs);
      inp.value = '';
      renderChat(); renderList();
      /* Simulated demo reply so the UI feels alive — clearly a prototype behaviour */
      if (c.demo) setTimeout(() => {
        const cs2 = Store.convos();
        const c2 = cs2.find(x => x.id === c.id);
        if (!c2) return;
        c2.messages.push({ from: otherOf(c2), text: 'Got it! (auto-reply from demo account — real chat needs a backend)', createdAt: Date.now() });
        Store.saveConvos(cs2);
        if (activeId === c.id) { renderChat(); } renderList();
      }, 1200);
    });
  }
  const target = params.get('to');
  if (target) {
    const cs = getOrCreateConvos();
    const c = cs.find(x => x.members.includes(target));
    if (c) activeId = c.id;
  }
  renderList(); renderChat();
}
initMessages();