/* ============================================================
   ARSTOK — social.js
   All social interactions: like, save, follow, share,
   comments (with replies) and reporting.
   Every mutation stays inside this browser (prototype only).
   ============================================================ */

/* ---------- likes ---------- */

function toggleLike(postId, btn) {
  var me = currentUser();
  if (!me) { toast('Log in to like posts', 'error'); return false; }
  var post = postById(postId);
  if (!post) return false;

  var all = likes();
  var idx = all.findIndex(function (l) { return l.postId === postId && l.userId === me.id; });
  var nowLiked = idx === -1;
  if (nowLiked) all.push({ postId: postId, userId: me.id });
  else all.splice(idx, 1);
  saveLikes(all);

  if (nowLiked && post.userId !== me.id) {
    addNotif(post.userId, me.id, 'like', postId);
  }

  updateLikeUI(postId, nowLiked);
  document.dispatchEvent(new CustomEvent('arstok:like', { detail: { postId: postId, liked: nowLiked } }));
  return nowLiked;
}

function updateLikeUI(postId, liked) {
  var nodes = document.querySelectorAll('[data-like="' + postId + '"]');
  nodes.forEach(function (el) {
    el.classList.toggle('liked', liked);
    el.setAttribute('aria-pressed', liked ? 'true' : 'false');
    var count = el.querySelector('.count');
    if (count) count.textContent = fmtCount(likeCount(postId));
  });
}

/* ---------- saves / bookmarks ---------- */

function toggleSave(postId, btn) {
  var me = currentUser();
  if (!me) { toast('Log in to save posts', 'error'); return false; }

  var all = saves();
  var idx = all.findIndex(function (s) { return s.postId === postId && s.userId === me.id; });
  var nowSaved = idx === -1;
  if (nowSaved) all.push({ postId: postId, userId: me.id });
  else all.splice(idx, 1);
  saveSaves(all);

  var nodes = document.querySelectorAll('[data-save="' + postId + '"]');
  nodes.forEach(function (el) {
    el.classList.toggle('saved', nowSaved);
    el.setAttribute('aria-pressed', nowSaved ? 'true' : 'false');
  });

  toast(nowSaved ? 'Saved to your bookmarks' : 'Removed from bookmarks', 'success');
  document.dispatchEvent(new CustomEvent('arstok:save', { detail: { postId: postId, saved: nowSaved } }));
  return nowSaved;
}

/* ---------- follow / unfollow ---------- */

function toggleFollow(userId, btn) {
  var me = currentUser();
  if (!me) { toast('Log in to follow creators', 'error'); return false; }
  if (userId === me.id) { toast('You cannot follow yourself', 'error'); return false; }

  var all = follows();
  var idx = all.findIndex(function (f) { return f.followerId === me.id && f.followingId === userId; });
  var nowFollowing = idx === -1;
  if (nowFollowing) all.push({ followerId: me.id, followingId: userId });
  else all.splice(idx, 1);
  saveFollows(all);

  if (nowFollowing) addNotif(userId, me.id, 'follow', null);

  var nodes = document.querySelectorAll('[data-follow="' + userId + '"]');
  nodes.forEach(function (el) {
    el.classList.toggle('following', nowFollowing);
    el.textContent = nowFollowing ? 'Following' : 'Follow';
    el.setAttribute('aria-pressed', nowFollowing ? 'true' : 'false');
  });

  toast(nowFollowing ? 'Following @' + userById(userId).username : 'Unfollowed', 'success');
  document.dispatchEvent(new CustomEvent('arstok:follow', { detail: { userId: userId, following: nowFollowing } }));
  return nowFollowing;
}

/* ---------- share ---------- */

function sharePost(postId) {
  var url = location.href.split('#')[0] + '#post=' + postId;
  var done = function () { toast('Link copied to clipboard', 'success'); };
  var fallback = function () {
    /* clipboard API can be blocked — offer a manual copy field */
    var input = document.createElement('input');
    input.value = url;
    document.body.appendChild(input);
    input.select();
    try { document.execCommand('copy'); done(); }
    catch (e) { toast('Copy this link: ' + url, 'info'); }
    document.body.removeChild(input);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(fallback);
  } else {
    fallback();
  }
}

/* ---------- comments (with one level of replies) ---------- */

function commentsFor(postId) {
  return comments()
    .filter(function (c) { return c.postId === postId; })
    .sort(function (a, b) { return a.created - b.created; });
}

function commentCount(postId) {
  return commentsFor(postId).length;
}

/* Build the comment overlay. Self-contained so it works on any page. */
function openComments(postId) {
  var me = currentUser();
  if (!me) { toast('Log in to comment', 'error'); return; }
  var post = postById(postId);
  if (!post) return;

  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay comment-overlay';
  overlay.innerHTML =
    '<div class="modal comment-modal" role="dialog" aria-modal="true" aria-label="Comments">' +
    '  <div class="modal-head"><h3>Comments</h3>' +
    '    <button type="button" class="icon-btn" data-close aria-label="Close comments">&times;</button></div>' +
    '  <div class="comment-list" data-list></div>' +
    '  <form class="comment-form" data-form>' +
    '    <input type="text" name="body" maxlength="500" placeholder="Add a comment..." aria-label="Comment text" required>' +
    '    <button type="submit" class="btn btn-primary">Post</button>' +
    '  </form>' +
    '</div>';
  document.body.appendChild(overlay);

  var list = overlay.querySelector('[data-list]');
  var form = overlay.querySelector('[data-form]');
  var replyTo = null;

  function close() { overlay.remove(); }
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay || e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });

  function draw() {
    render(list, postId, me, function (parentId) {
      replyTo = parentId;
      form.querySelector('input').placeholder = 'Reply to comment...';
      form.querySelector('input').focus();
    });
    var badge = document.querySelector('[data-comment-count="' + postId + '"]');
    if (badge) badge.textContent = fmtCount(commentCount(postId));
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = form.querySelector('input');
    var body = input.value.trim();
    if (!body) return;
    var all = comments();
    all.push({
      id: uid(),
      postId: postId,
      userId: me.id,
      parent: replyTo,
      body: body,
      created: Date.now()
    });
    saveComments(all);
    if (post.userId !== me.id) {
      addNotif(post.userId, me.id, replyTo ? 'reply' : 'comment', postId);
    }
    input.value = '';
    replyTo = null;
    input.placeholder = 'Add a comment...';
    draw();
    toast('Comment posted', 'success');
  });

  draw();
}

/* Render the comment list (escaped output — no raw innerHTML of user text). */
function render(listEl, postId, me, onReply) {
  var list = commentsFor(postId);
  if (!list.length) {
    listEl.innerHTML = '<p class="empty-state">No comments yet. Be the first to say something.</p>';
    return;
  }
  listEl.innerHTML = '';

  list.forEach(function (c) {
    var author = userById(c.userId);
    var item = document.createElement('div');
    item.className = 'comment-item' + (c.parent ? ' is-reply' : '');

    var img = document.createElement('img');
    img.className = 'avatar sm';
    img.src = avatarImg(author);
    img.alt = '';
    img.width = 32; img.height = 32;

    var body = document.createElement('div');
    body.className = 'body';

    var who = document.createElement('div');
    who.className = 'who';
    who.textContent = author ? '@' + author.username : 'unknown user';

    var txt = document.createElement('p');
    txt.className = 'txt';
    txt.textContent = c.body; /* textContent = XSS-safe */

    var meta = document.createElement('div');
    meta.className = 'meta';
    var time = document.createElement('span');
    time.className = 'time';
    time.textContent = timeAgo(c.created);
    meta.appendChild(time);
    if (!c.parent) {
      var replyBtn = document.createElement('button');
      replyBtn.type = 'button';
      replyBtn.className = 'link-btn';
      replyBtn.textContent = 'Reply';
      replyBtn.addEventListener('click', function () { onReply(c.id); });
      meta.appendChild(replyBtn);
    }

    body.appendChild(who);
    body.appendChild(txt);
    body.appendChild(meta);
    item.appendChild(img);
    item.appendChild(body);
    listEl.appendChild(item);
  });
}

/* ---------- report content (feeds the admin dashboard) ---------- */

function reportPost(postId) {
  var me = currentUser();
  if (!me) { toast('Log in to report content', 'error'); return; }
  if (!postById(postId)) return;

  var reasons = ['Spam or scam', 'Harassment or hate', 'Nudity or explicit content', 'Violence', 'Misinformation', 'Other'];
  var overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML =
    '<div class="modal" role="dialog" aria-modal="true" aria-label="Report post">' +
    '  <div class="modal-head"><h3>Report this post</h3>' +
    '    <button type="button" class="icon-btn" data-close aria-label="Close">&times;</button></div>' +
    '  <form data-form class="report-form">' +
    '    <label for="report-reason">Reason</label>' +
    '    <select id="report-reason" required>' +
    reasons.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r) + '</option>'; }).join('') +
    '    </select>' +
    '    <label for="report-detail">Details (optional)</label>' +
    '    <textarea id="report-detail" rows="3" maxlength="500" placeholder="Tell us what happened"></textarea>' +
    '    <p class="hint">Prototype feature: reports are stored locally and shown in the admin dashboard.</p>' +
    '    <button type="submit" class="btn btn-danger">Submit report</button>' +
    '  </form>' +
    '</div>';
  document.body.appendChild(overlay);

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay || e.target.closest('[data-close]')) overlay.remove();
  });

  overlay.querySelector('[data-form]').addEventListener('submit', function (e) {
    e.preventDefault();
    var all = reports();
    all.push({
      id: uid(),
      postId: postId,
      byUserId: me.id,
      reason: overlay.querySelector('#report-reason').value,
      detail: overlay.querySelector('#report-detail').value.trim(),
      status: 'open',
      created: Date.now()
    });
    saveReports(all);
    overlay.remove();
    toast('Report submitted. Our (prototype) moderators will review it.', 'success');
  });
}