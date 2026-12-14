/* ============================================================
   ARSTOK — storage.js
   Data layer for the frontend prototype.
   - Lightweight app data  -> localStorage (JSON)
   - Uploaded media files  -> IndexedDB (blobs)
   - Demo media            -> inline SVG data URIs (no network)
   NOTE: This is a single-browser prototype. Real multi-user
   storage requires a secure backend + database.
   ============================================================ */

/* ---------- localStorage helpers ---------- */

function lsKey(name) { return 'arstok_' + name; }

function lsRead(name, fallback) {
  try {
    var raw = localStorage.getItem(lsKey(name));
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    console.warn('ARSTOK storage: corrupt value for', name, e);
    return fallback;
  }
}

function lsWrite(name, value) {
  try {
    localStorage.setItem(lsKey(name), JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('ARSTOK storage: write failed', e);
    return false;
  }
}

/* ---------- collections ---------- */

function users()        { return lsRead('users', []); }
function saveUsers(v)   { return lsWrite('users', v); }

function posts()        { return lsRead('posts', []); }
function savePosts(v)   { return lsWrite('posts', v); }

function likes()        { return lsRead('likes', []); }        /* [{postId, userId}] */
function saveLikes(v)   { return lsWrite('likes', v); }

function saves()        { return lsRead('saves', []); }        /* [{postId, userId}] */
function saveSaves(v)   { return lsWrite('saves', v); }

function follows()      { return lsRead('follows', []); }      /* [{followerId, followingId}] */
function saveFollows(v) { return lsWrite('follows', v); }

function comments()        { return lsRead('comments', []); }  /* {id, postId, userId, parent, body, created} */
function saveComments(v)   { return lsWrite('comments', v); }

function notifs()        { return lsRead('notifs', []); }
function saveNotifs(v)   { return lsWrite('notifs', v); }

function convos()        { return lsRead('convos', []); }
function saveConvos(v)   { return lsWrite('convos', v); }

function reports()        { return lsRead('reports', []); }
function saveReports(v)   { return lsWrite('reports', v); }

/* ---------- session ---------- */

function session()            { return lsRead('session', null); } /* {userId} | null */
function setSession(value)    { lsWrite('session', value); }

/* ---------- IndexedDB media store ---------- */

var IDB_NAME = 'arstok_media';
var IDB_STORE = 'files';

function idbOpen() {
  return new Promise(function (resolve, reject) {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB not supported in this browser'));
      return;
    }
    var req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = function () {
      var db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = function () { resolve(req.result); };
    req.onerror = function () { reject(req.error || new Error('IndexedDB open failed')); };
  });
}

function idbPut(id, blob) {
  return idbOpen().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(blob, id);
      tx.oncomplete = function () { resolve(id); };
      tx.onerror = function () { reject(tx.error || new Error('IndexedDB write failed')); };
    });
  });
}

function idbGet(id) {
  return idbOpen().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(IDB_STORE, 'readonly');
      var req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { reject(req.error || new Error('IndexedDB read failed')); };
    });
  });
}

/* Resolve a post's media to a playable/displayable URL.
   Demo posts carry an inline SVG data URI in `src`;
   uploaded posts carry a `mediaId` stored in IndexedDB. */
function mediaURL(post) {
  if (post && post.src) return Promise.resolve(post.src);
  if (post && post.mediaId) {
    return idbGet(post.mediaId).then(function (blob) {
      return blob ? URL.createObjectURL(blob) : null;
    });
  }
  return Promise.resolve(null);
}

/* Revoke a temporary object URL (safe to call with any value). */
function revokeURL(url) {
  if (url && typeof url === 'string' && url.indexOf('blob:') === 0) {
    try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ }
  }
}

/* ---------- prototype password hashing ----------
   NOT production security. A real product must hash passwords
   on a server with bcrypt/argon2. This only avoids storing
   plain text in localStorage for the demo. */
function hashPass(password) {
  var str = 'arstok::' + String(password);
  var h1 = 0x811c9dc5, h2 = 0x1000193;
  for (var i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i);
    h1 = ((h1 ^ c) * 0x01000193) >>> 0;
    h2 = ((h2 + c * 31) * 0x85ebca6b) >>> 0;
  }
  return 'v1.' + h1.toString(16) + '.' + h2.toString(16);
}

/* ---------- demo art generators (deterministic SVG) ---------- */

function seedNum(seed) {
  var n = 0;
  var s = String(seed);
  for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
  return n;
}

/* Abstract neon gradient artwork used for demo posts. */
function demoArt(seed) {
  var n = seedNum(seed);
  var hue1 = 250 + (n % 80);          /* purple range */
  var hue2 = 170 + (n % 60);          /* cyan range   */
  var cx = 20 + (n % 60);
  var cy = 20 + ((n >> 3) % 60);
  var r = 55 + ((n >> 5) % 40);
  var svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1280" viewBox="0 0 720 1280">' +
    '<defs><radialGradient id="g" cx="' + cx + '%" cy="' + cy + '%" r="' + r + '%">' +
    '<stop offset="0%" stop-color="hsl(' + hue1 + ',90%,60%)" stop-opacity="0.9"/>' +
    '<stop offset="55%" stop-color="hsl(' + ((hue1 + hue2) / 2) + ',85%,45%)" stop-opacity="0.55"/>' +
    '<stop offset="100%" stop-color="#080810"/>' +
    '</radialGradient></defs>' +
    '<rect width="720" height="1280" fill="#080810"/>' +
    '<rect width="720" height="1280" fill="url(#g)"/>' +
    '<circle cx="' + (100 + (n % 500)) + '" cy="' + (150 + ((n >> 7) % 900)) + '" r="' + (60 + (n % 140)) + '" fill="none" stroke="hsl(' + hue2 + ',95%,65%)" stroke-opacity="0.35" stroke-width="2"/>' +
    '<circle cx="' + (80 + ((n >> 2) % 560)) + '" cy="' + (200 + ((n >> 9) % 800)) + '" r="' + (30 + ((n >> 4) % 90)) + '" fill="hsl(' + hue1 + ',90%,65%)" fill-opacity="0.18"/>' +
    '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* Simple neon initial-avatar used for demo users. */
function demoAvatar(seed) {
  var n = seedNum(seed);
  var hue = 200 + (n % 140);
  var letter = String(seed).trim().charAt(0).toUpperCase() || 'A';
  var svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">' +
    '<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="hsl(' + hue + ',85%,55%)"/>' +
    '<stop offset="100%" stop-color="hsl(' + ((hue + 60) % 360) + ',85%,45%)"/>' +
    '</linearGradient></defs>' +
    '<rect width="160" height="160" rx="80" fill="url(#a)"/>' +
    '<text x="80" y="104" font-family="Arial, sans-serif" font-size="72" font-weight="700" fill="#080810" text-anchor="middle">' + letter + '</text>' +
    '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* ---------- first-run demo seed data ----------
   Clearly demo content: generated art, fictional creators. */
function seedData() {
  if (users().length > 0) return; /* already seeded */

  var names = [
    { full: 'Aria Nova',     user: 'arianova',   bio: 'Motion designer. Neon nights and slow motion.' },
    { full: 'Kai Rivers',    user: 'kairivers',  bio: 'Street photography after dark.' },
    { full: 'Lena Ortiz',    user: 'lenaortiz',  bio: 'Dancer. Choreographer. Coffee first.' },
    { full: 'Dmitri Vale',   user: 'dmitrivale', bio: 'Synthwave producer. New track every Friday.' },
    { full: 'Sofia Blue',    user: 'sofiablue',  bio: 'Fashion films and film grain.' },
    { full: 'Noah Kim',      user: 'noahkim',    bio: 'Tech reviews, no hype.' }
  ];

  var now = Date.now();
  var demoUsers = names.map(function (n, i) {
    return {
      id: 'u' + (i + 1),
      fullName: n.full,
      username: n.user,
      email: n.user + '@demo.arstok',
      passHash: hashPass('demo1234'),
      bio: n.bio,
      avatar: demoAvatar(n.user),
      created: now - (i + 3) * 86400000,
      isAdmin: false
    };
  });
  saveUsers(demoUsers);

  var captions = [
    { cap: 'City lights from the rooftop', tags: ['neon', 'nightlife', 'cinematic'], type: 'video', cat: 'Entertainment' },
    { cap: 'Midnight alley walk, 120fps', tags: ['streetphotography', 'night'], type: 'video', cat: 'Travel' },
    { cap: 'New choreo drop — learn it with me', tags: ['dance', 'tutorial'], type: 'video', cat: 'Dance' },
    { cap: 'Studio session for the new EP', tags: ['music', 'synthwave'], type: 'video', cat: 'Music' },
    { cap: 'Backstage before the runway', tags: ['fashion', 'bts'], type: 'photo', cat: 'Fashion' },
    { cap: 'Rain on glass, slowed down', tags: ['aesthetic', 'rain'], type: 'video', cat: 'Entertainment' },
    { cap: 'Honest review after 30 days', tags: ['tech', 'review'], type: 'video', cat: 'Tech' },
    { cap: 'Golden hour, no filter needed', tags: ['photography', 'sunset'], type: 'photo', cat: 'Photography' },
    { cap: 'One take, zero cuts', tags: ['dance', 'onetake'], type: 'video', cat: 'Dance' },
    { cap: 'The gear I actually use', tags: ['tech', 'gear'], type: 'photo', cat: 'Tech' }
  ];

  var demoPosts = captions.map(function (c, i) {
    var u = demoUsers[i % demoUsers.length];
    return {
      id: 'p' + (i + 1),
      userId: u.id,
      type: c.type,
      caption: c.cap,
      description: 'Demo content generated for the ARSTOK prototype — no real upload behind this post.',
      hashtags: c.tags,
      category: c.cat,
      visibility: 'public',
      src: demoArt('post' + (i + 1)),
      mediaId: null,
      created: now - (i + 1) * 3600000
    };
  });
  savePosts(demoPosts);

  /* a few demo likes / follows so counts look alive */
  var demoLikes = [];
  demoPosts.forEach(function (p, i) {
    demoUsers.forEach(function (u, j) {
      if ((i + j) % 3 !== 0) demoLikes.push({ postId: p.id, userId: u.id });
    });
  });
  saveLikes(demoLikes);

  var demoFollows = [];
  demoUsers.forEach(function (u, i) {
    demoUsers.forEach(function (v, j) {
      if (i !== j && (i + j) % 2 === 0) demoFollows.push({ followerId: u.id, followingId: v.id });
    });
  });
  saveFollows(demoFollows);

  var demoComments = [
    { id: 'c1', postId: 'p1', userId: 'u2', parent: null, body: 'The color grade here is unreal.', created: now - 3000000 },
    { id: 'c2', postId: 'p1', userId: 'u4', parent: 'c1', body: 'Right? Feels like a film still.', created: now - 2400000 },
    { id: 'c3', postId: 'p3', userId: 'u5', parent: null, body: 'Learning this routine tonight!', created: now - 1800000 },
    { id: 'c4', postId: 'p7', userId: 'u1', parent: null, body: 'Finally an honest review.', created: now - 900000 }
  ];
  saveComments(demoComments);

  saveNotifs([
    { id: 'n1', userId: 'u1', actorId: 'u2', type: 'follow', postId: null, read: false, created: now - 7200000 },
    { id: 'n2', userId: 'u1', actorId: 'u3', type: 'like', postId: 'p1', read: false, created: now - 5400000 },
    { id: 'n3', userId: 'u1', actorId: 'u4', type: 'comment', postId: 'p1', read: true, created: now - 3600000 }
  ]);

  saveReports([]);
}