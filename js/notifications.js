/* ============================================================
   ARSTOK notifications — list, unread indicators, mark as read
   ============================================================ */

function initNotifications() {
  const me = requireAuth(); if (!me) return;
  const list = document.getElementById('notifList');
  const markAll = document.getElementById('markAllBtn');
  const ICONS = { like: I.heart, follow: I.user, comment: I.comment, system: I.bell };

  function render() {
    const items = Store.notifs().filter(n => n.userId === me.username || n.type === 'system');
    const unread = items.filter(n => !n.read).length;
    document.getElementById('unreadCount').textContent = unread ? unread + ' unread' : 'All caught up';
    markAll.disabled = !unread;
    if (!items.length) {
      list.innerHTML = `<div class="empty"><div class="ico">${I.bell}</div><h3>No notifications</h3><p>Likes, comments and new followers will appear here.</p></div>`;
      return;
    }
    list.innerHTML = items.map(n => {
      const actor = n.actorId ? userById(n.actorId) : null;
      return `<div class="notif-item ${n.read ? 'read' : 'unread'}" data-id="${n.id}">
        <span class="dot" aria-hidden="true"></span>
        <div class="notif-ico ${n.type}">${ICONS[n.type] || I.bell}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:.92rem">${actor ? `<b>@${esc(actor.username)}</b> ` : ''}${esc(n.text)}</div>
          <div class="small" style="color:var(--faint)">${timeAgo(n.createdAt)}</div>
        </div>
        ${n.postId && postById(n.postId) ? `<a class="btn btn-ghost btn-sm" href="profile.html?u=${encodeURIComponent(actor ? actor.username : me.username)}&post=${n.postId}">View</a>` : ''}
      </div>`;
    }).join('');
    list.querySelectorAll('.notif-item').forEach(el => el.addEventListener('click', e => {
      if (e.target.closest('a')) return;
      const ns = Store.notifs();
      const n = ns.find(x => x.id === el.dataset.id);
      if (n && !n.read) { n.read = true; Store.saveNotifs(ns); render(); }
    }));
  }
  markAll.addEventListener('click', () => {
    const ns = Store.notifs();
    ns.forEach(n => { if (n.userId === me.username || n.type === 'system') n.read = true; });
    Store.saveNotifs(ns);
    render(); toast('All notifications marked as read', 'success');
  });
  render();
}
initNotifications();