/* ============================================================
   ARSTOK upload — drag & drop, validation, preview, IndexedDB save
   Files are stored ONLY in this browser (IndexedDB). Nothing is
   uploaded to any server in this prototype.
   ============================================================ */

const MAX_VIDEO = 25 * 1024 * 1024; // 25 MB
const MAX_IMAGE = 8 * 1024 * 1024;  // 8 MB
const VIDEO_TYPES = ['video/mp4', 'video/webm'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

let pickedFile = null, pickedURL = null, pickedType = null;

function initUpload() {
  const me = requireAuth(); if (!me) return;
  const dz = document.getElementById('dropzone');
  const input = document.getElementById('fileInput');
  const form = document.getElementById('uploadForm');
  const preview = document.getElementById('previewArea');
  const prog = document.getElementById('uploadProg');
  const progBar = prog.querySelector('div');
  const publishBtn = document.getElementById('publishBtn');
  const cancelBtn = document.getElementById('cancelBtn');

  function reset() {
    pickedFile = null; pickedType = null;
    if (pickedURL) { revokeURL(pickedURL); pickedURL = null; }
    input.value = '';
    preview.innerHTML = '';
    prog.style.display = 'none'; progBar.style.width = '0';
    publishBtn.disabled = true;
  }
  function validate(f) {
    const isV = VIDEO_TYPES.includes(f.type), isI = IMAGE_TYPES.includes(f.type);
    if (!isV && !isI) { toast('Unsupported file. Use MP4/WebM video or JPG/PNG/WebP image.', 'error'); return null; }
    if (isV && f.size > MAX_VIDEO) { toast('Video is too large (max 25 MB for this prototype).', 'error'); return null; }
    if (isI && f.size > MAX_IMAGE) { toast('Image is too large (max 8 MB).', 'error'); return null; }
    return isV ? 'video' : 'image';
  }
  function showPreview(f, type) {
    pickedFile = f; pickedType = type;
    pickedURL = URL.createObjectURL(f);
    preview.innerHTML = type === 'video'
      ? `<video src="${pickedURL}" controls playsinline style="width:100%;max-height:420px;background:#000;border-radius:16px" aria-label="Video preview"></video>`
      : `<img src="${pickedURL}" alt="Image preview" style="width:100%;max-height:420px;object-fit:contain;background:#000;border-radius:16px">`;
    publishBtn.disabled = false;
    toast('Preview ready — check it before publishing', 'info');
  }
  function handleFile(f) {
    const type = validate(f);
    if (!type) return;
    if (pickedURL) revokeURL(pickedURL);
    showPreview(f, type);
  }

  dz.addEventListener('click', () => input.click());
  input.addEventListener('change', () => { if (input.files[0]) handleFile(input.files[0]); });
  ['dragover', 'dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) handleFile(f); });

  cancelBtn.addEventListener('click', () => {
    if (pickedFile && !confirm('Discard this upload?')) return;
    reset();
    toast('Upload cancelled');
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!pickedFile) return toast('Choose a video or photo first', 'error');
    const caption = document.getElementById('up-caption').value.trim();
    if (caption.length < 3) return toast('Please write a caption (min 3 characters)', 'error');
    const tags = document.getElementById('up-tags').value.split(/[\s,]+/).map(t => t.replace(/^#/, '').trim()).filter(Boolean).slice(0, 8).map(t => '#' + t);
    const desc = document.getElementById('up-desc').value.trim();
    const category = document.getElementById('up-category').value;
    const visibility = document.getElementById('up-visibility').value;

    publishBtn.disabled = true;
    prog.style.display = 'block';
    /* simulate progress while writing to IndexedDB (local save, not a server upload) */
    let p = 0;
    const tick = setInterval(() => { p = Math.min(p + 9, 90); progBar.style.width = p + '%'; }, 90);
    try {
      const mediaId = uid();
      await idbPut(mediaId, pickedFile);
      const posts = Store.posts();
      posts.unshift({
        id: uid(), userId: me.id, type: pickedType, mediaId, demoArt: null,
        caption, desc, tags, category, visibility, createdAt: Date.now(), baseLikes: 0, demo: false
      });
      Store.savePosts(posts);
      clearInterval(tick);
      progBar.style.width = '100%';
      toast('Saved locally to this browser — not uploaded to any server.', 'success', 4500);
      setTimeout(() => location.href = 'profile.html?u=' + encodeURIComponent(me.username), 1400);
    } catch (err) {
      clearInterval(tick);
      prog.style.display = 'none';
      publishBtn.disabled = false;
      toast('Could not save media (storage may be full).', 'error');
    }
  });
}
initUpload();