/* ============================================================
   ARSTOK admin — PROTOTYPE moderation tools (local data only).
   A real admin panel requires a secure backend with role checks.
   ============================================================ */

function initAdmin() {
  const me = requireAuth(); if (!me) return;
  if (!me.isAdmin) {
    document.getElementById('adminRoot').innerHTML = `<div class="empty"><div class="ico">${I.shield}</div>
      <h3>Admin access required</h3><p>This area is for administrators. In this prototype, the first account you create can be promoted by adding <code>"isAdmin": true</code> to it in localStorage — or use the button below.</p>
      <button class="btn btn-primary" id="makeAdmin" style="margin-top:16px">Enable prototype admin for @${esc(me.username)}</button></div>`;
    document.getElementById('makeAdmin').addEventListener('click', () => {
      const us = Store.users();
      const u = us.find(x => x.username === me.username);
      u.isAdmin = true; Store.saveUsers(us);
      toast('Prototype admin enabled — reloading', 'success');
      setTimeout(() => location.reload(), 800);
    });
    return;
  }
  const posts = Store.posts(), users = Store.users(), comments = Store.comments(), reports = Store.reports();
  const totalComments = Object.values(comments).reduce((a, l) => a + l.length, 0);
  document.getElementById('statGrid').innerHTML = [
    ['Total users', users.length, I.user, 'var(--cyan)'],
    ['Videos', posts.filter(p => p.type === 'video').length, I.film, 'var(--purple)'],
    ['Images', posts.filter(p => p.type === 'image').length, I.image, 'var(--pink)'],
    ['Total posts', posts.length, I.grid, 'var(--blue)'],
    ['Comments', totalComments, I.comment, 'var(--success)'],
    ['Open reports', reports.filter(r => r.status === 'open').length, I.flag, 'var(--error)'],
  ].map(([l, v, ic, c]) => `<div class="card stat-card">
    <div class="ico" style="background:color-mix(in srgb,${c} 15%,transparent);color:${c}">${ic}</div>
    <div class="v">${v}</div><div class="l">${l}</div></div>`).join('');

  /* user management */
  const userBody = document.getElementById('userTable');
  userBody.innerHTML = users.map(u => `<tr>
    <td>${avatarImg(u, 'av-32')} <b>@${esc(u.username)}</b>${u.isAdmin ? ' <span class="badge badge-purple">admin</span>' : ''}${u.demo ? ' <span class="badge badge-demo">demo</span>' : ''}</td>
    <td>${esc(u.fullName)}</td>
    <td>${Store.posts().filter(p => p.userId === u.id).length}</td>
    <td>${fmtCount(followerCount(u.username))}</td>
    <td><button class="btn btn-danger btn-sm del-user" data-u="${esc(u.username)}" ${u.username === me.username ? 'disabled title="You cannot delete yourself"' : ''}>Delete</button></td>
  </tr>`).join('');
  userBody.querySelectorAll('.del-user').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Delete @' + b.dataset.u + ' and all their posts? This cannot be undone.')) return;
    const u = users.find(x => x.username === b.dataset.u);
    Store.saveUsers(users.filter(x => x.username !== b.dataset.u));
    Store.savePosts(posts.filter(p => p.userId !== u.id));
    toast('User deleted (locally)', 'success');
    setTimeout(() => location.reload(), 700);
  }));

  /* content moderation */
  const modBody = document.getElementById('modTable');
  modBody.innerHTML = posts.slice(0, 20).map(p => {
    const u = userById(p.userId);
    return `<tr><td style="max-width:260px">${esc(p.caption)}</td>
      <td>@${esc(u ? u.username : '?')}</td><td>${esc(p.type)}</td><td>${timeAgo(p.createdAt)}</td>
      <td><button class="btn btn-danger btn-sm del-post" data-id="${p.id}">Remove</button></td></tr>`;
  }).join('') || '<tr><td colspan="5" class="muted">No posts yet.</td></tr>';
  modBody.querySelectorAll('.del-post').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Remove this post?')) return;
    Store.savePosts(Store.posts().filter(p => p.id !== b.dataset.id));
    toast('Post removed (locally)', 'success');
    setTimeout(() => location.reload(), 700);
  }));

  /* reports */
  const repEl = document.getElementById('reportList');
  repEl.innerHTML = reports.length ? reports.map(r => {
    const p = postById(r.postId);
    return `<div class="card card-pad" style="margin-bottom:12px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <div style="flex:1;min-width:200px"><b>${esc(r.reason)}</b><div class="small muted">Post: ${p ? esc(p.caption) : '(deleted)'} · by @${esc(r.by)} · ${timeAgo(r.createdAt)}</div></div>
      <span class="badge ${r.status === 'open' ? 'badge-cyan' : ''}">${r.status}</span>
      ${p ? `<button class="btn btn-danger btn-sm del-post" data-id="${p.id}">Remove post</button>` : ''}
      <button class="btn btn-ghost btn-sm resolve" data-id="${r.id}">Resolve</button></div>`;
  }).join('') : `<div class="empty"><div class="ico">${I.shield}</div><h3>No reports</h3><p>Reported content will appear here.</p></div>`;
  repEl.querySelectorAll('.resolve').forEach(b => b.addEventListener('click', () => {
    const rs = Store.reports();
    const r = rs.find(x => x.id === b.dataset.id);
    r.status = 'resolved'; Store.saveReports(rs);
    toast('Report resolved', 'success'); setTimeout(() => location.reload(), 600);
  }));
  repEl.querySelectorAll('.del-post').forEach(b => b.addEventListener('click', () => {
    if (!confirm('Remove this reported post?')) return;
    Store.savePosts(Store.posts().filter(p => p.id !== b.dataset.id));
    toast('Post removed (locally)', 'success'); setTimeout(() => location.reload(), 600);
  }));
}
initAdmin();