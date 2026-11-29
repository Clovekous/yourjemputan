/* ==========================================================================
   YourJemputan — persistence layer (Phase 1: this device only).

   SK.Storage  → invitation projects, published snapshots, RSVP & guestbook
                 entries in localStorage.
   SK.Assets   → uploaded images and audio as Blobs in IndexedDB, referenced
                 from projects by asset id (never embedded in project JSON).

   Phase 4 swaps both for Supabase (tables + Storage buckets) behind the same
   function names, so the studio and renderer do not change.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const { uid, clone } = SK.util;

  const NS = 'serikad:v1:';
  const KEY_INDEX = NS + 'projects';
  const KEY_LAST = NS + 'lastProject';
  const projectKey = (id) => NS + 'project:' + id;
  const entriesKey = (kind, id) => NS + kind + ':' + id;

  /* ---------- localStorage with in-memory fallback ---------- */
  const mem = new Map();
  let persistent = true;

  function isQuota(e) {
    return e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
  }
  function lsGet(key) {
    try {
      const v = window.localStorage.getItem(key);
      return v === null && mem.has(key) ? mem.get(key) : v;
    } catch (e) {
      persistent = false;
      return mem.has(key) ? mem.get(key) : null;
    }
  }
  /** Returns { ok, quota } — quota=true when the browser storage is full. */
  function lsSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return { ok: true };
    } catch (e) {
      if (isQuota(e)) return { ok: false, quota: true };
      persistent = false;
      mem.set(key, value);
      return { ok: true };
    }
  }
  function lsRemove(key) {
    mem.delete(key);
    try {
      window.localStorage.removeItem(key);
    } catch (e) {
      persistent = false;
    }
  }
  function readJSON(key, fallback) {
    const raw = lsGet(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  /* ---------- Projects ---------- */
  function readIndex() {
    const list = readJSON(KEY_INDEX, []);
    return Array.isArray(list) ? list : [];
  }
  function writeIndex(list) {
    return lsSet(KEY_INDEX, JSON.stringify(list));
  }
  function summary(p) {
    return {
      id: p.id,
      name: p.name,
      templateId: p.templateId,
      status: p.status,
      slug: p.slug,
      updatedAt: p.updatedAt,
      publishedAt: p.publishedAt || null,
    };
  }

  const Storage = {
    get persistent() {
      return persistent;
    },
    listProjects() {
      return readIndex().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    },
    getProject(id) {
      const p = readJSON(projectKey(id), null);
      return p && SK.Model ? SK.Model.migrate(p) : p;
    },
    /** Saves a project. Returns { ok, quota }. */
    saveProject(project) {
      const res = lsSet(projectKey(project.id), JSON.stringify(project));
      if (!res.ok) return res;
      const list = readIndex().filter((x) => x.id !== project.id);
      list.push(summary(project));
      return writeIndex(list);
    },
    deleteProject(id) {
      lsRemove(projectKey(id));
      lsRemove(entriesKey('rsvp', id));
      lsRemove(entriesKey('wishes', id));
      writeIndex(readIndex().filter((x) => x.id !== id));
      if (Storage.getLastProjectId() === id) lsRemove(KEY_LAST);
    },
    duplicateProject(id) {
      const src = Storage.getProject(id);
      if (!src) return null;
      const copy = clone(src);
      copy.id = uid('inv');
      copy.name = (src.name || 'Invitation') + ' (copy)';
      copy.slug = (src.slug || 'jemputan') + '-' + copy.id.slice(-4);
      copy.status = 'draft';
      copy.published = null;
      copy.publishedAt = null;
      copy.createdAt = copy.updatedAt = Date.now();
      const res = Storage.saveProject(copy);
      return res.ok ? copy : null;
    },
    getLastProjectId() {
      return lsGet(KEY_LAST);
    },
    setLastProjectId(id) {
      lsSet(KEY_LAST, id);
    },
    allAssetIds() {
      const ids = new Set();
      readIndex().forEach((s) => {
        const p = readJSON(projectKey(s.id), null);
        if (!p || !SK.Model) return;
        SK.Model.collectAssetIds(p).forEach((x) => ids.add(x));
        if (p.published && p.published.data) SK.Model.collectAssetIds(p.published.data).forEach((x) => ids.add(x));
      });
      return ids;
    },

    /* ---------- Guest submissions (Phase 1: stored on this device) ---------- */
    listEntries(kind, projectId) {
      const list = readJSON(entriesKey(kind, projectId), []);
      return Array.isArray(list) ? list : [];
    },
    addEntry(kind, projectId, entry) {
      const list = Storage.listEntries(kind, projectId);
      const rec = Object.assign({ id: uid(kind === 'rsvp' ? 'rsvp' : 'wish'), createdAt: Date.now() }, entry);
      list.push(rec);
      const res = lsSet(entriesKey(kind, projectId), JSON.stringify(list));
      return res.ok ? rec : null;
    },
  };

  /* ---------- Assets in IndexedDB (memory fallback) ---------- */
  const DB_NAME = 'serikad-assets';
  const STORE = 'assets';
  let db = null;
  let assetMode = 'memory';
  const memBlobs = new Map();
  const cache = new Map(); // id -> { url, type, name, size }

  function idbRequest(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function store(mode) {
    return db.transaction(STORE, mode).objectStore(STORE);
  }
  function remember(id, rec) {
    if (!rec || !rec.blob) return;
    const prev = cache.get(id);
    if (prev) return;
    cache.set(id, { url: URL.createObjectURL(rec.blob), type: rec.type, name: rec.name, size: rec.size });
  }

  /* ---------- Cloud uploads: Cloudinary (free plan, unsigned preset) ---------- */
  const cloudinary = () => {
    const c = SK.CLOUDINARY || {};
    return c.cloudName && c.uploadPreset ? c : null;
  };
  /** Serve photos in the best format and quality for each guest's device. */
  function deliveryUrl(url, type) {
    if (!/^image\//.test(type) || /\.gif(\?|$)/i.test(url)) return url;
    return url.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
  }
  async function cloudUpload(blob, meta) {
    const c = cloudinary();
    if (!c) throw new Error('Photo uploads aren’t switched on yet. Please contact YourJemputan.');
    const A = SK.Auth;
    const form = new FormData();
    form.append('file', blob, meta.name || 'upload');
    form.append('upload_preset', c.uploadPreset);
    form.append('folder', 'yourjemputan/' + ((A && A.user && A.user.uid) || 'guest'));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000); // never spin forever
    let res;
    try {
      res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(c.cloudName)}/auto/upload`, { method: 'POST', body: form, signal: ctrl.signal });
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? 'Upload took too long. Check your connection and try again.' : 'Upload failed. Check your connection and try again.');
    } finally {
      clearTimeout(timer);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.secure_url) {
      const msg = (data.error && data.error.message) || '';
      if (/file size|too large/i.test(msg)) throw new Error('That file is too large. Photos and music must be 10 MB or smaller.');
      if (/format/i.test(msg)) throw new Error('That file type isn’t supported. Use JPG, PNG or WebP photos, or MP3/M4A music.');
      throw new Error('Upload failed' + (msg ? ': ' + msg : '. Please try again.'));
    }
    return deliveryUrl(data.secure_url, blob.type);
  }

  const Assets = {
    get mode() {
      return assetMode;
    },
    async init() {
      if (db) return;
      try {
        if (!window.indexedDB) throw new Error('no idb');
        db = await Promise.race([
          new Promise((resolve, reject) => {
            const r = indexedDB.open(DB_NAME, 1);
            r.onupgradeneeded = () => r.result.createObjectStore(STORE);
            r.onsuccess = () => resolve(r.result);
            r.onerror = () => reject(r.error);
            r.onblocked = () => reject(new Error('blocked'));
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 2500)),
        ]);
        assetMode = 'idb';
      } catch (e) {
        db = null;
        assetMode = 'memory';
      }
    },
    async put(blob, meta = {}) {
      const id = uid('ast');
      const A = SK.Auth;
      if (A && A.enabled && A.user) {
        // Signed in: host the file so guests can see it.
        const url = await cloudUpload(blob, meta);
        cache.set(id, { url, type: blob.type, name: meta.name || '', size: blob.size });
        return id;
      }
      const rec = { blob, type: blob.type, name: meta.name || '', size: blob.size, createdAt: Date.now() };
      if (assetMode === 'idb') {
        try {
          await idbRequest(store('readwrite').put(rec, id));
        } catch (e) {
          memBlobs.set(id, rec);
        }
      } else {
        memBlobs.set(id, rec);
      }
      remember(id, rec);
      return id;
    },
    async load(ids) {
      const todo = [...new Set(ids)].filter((id) => id && !cache.has(id));
      for (const id of todo) {
        let rec = memBlobs.get(id);
        if (!rec && assetMode === 'idb') {
          try {
            rec = await idbRequest(store('readonly').get(id));
          } catch (e) {
            rec = null;
          }
        }
        remember(id, rec);
      }
    },
    url(id) {
      const c = id && cache.get(id);
      return c ? c.url : null;
    },
    /** Register hosted asset URLs saved with a project ({ id: { url, name, size, type } }). */
    register(map) {
      if (!map || typeof map !== 'object') return;
      Object.keys(map).forEach((id) => {
        const v = map[id];
        if (!v) return;
        const rec = typeof v === 'string' ? { url: v } : v;
        if (rec.url && /^https:\/\//.test(rec.url)) cache.set(id, rec);
      });
    },
    /** Hosted URLs for the given asset ids (cloud uploads only). */
    urlsFor(ids) {
      const out = {};
      ids.forEach((id) => {
        const c = cache.get(id);
        if (c && /^https:\/\//.test(c.url)) out[id] = { url: c.url, name: c.name || '', size: c.size || 0, type: c.type || '' };
      });
      return out;
    },
    info(id) {
      return (id && cache.get(id)) || null;
    },
    /** Delete every stored asset that no project references any more. */
    async gc(keepIds) {
      if (assetMode !== 'idb') return;
      try {
        const keys = await idbRequest(store('readonly').getAllKeys());
        const stale = keys.filter((k) => !keepIds.has(k));
        if (!stale.length) return;
        const s = store('readwrite');
        stale.forEach((k) => s.delete(k));
      } catch (e) {
        /* best effort */
      }
    },
  };

  SK.Storage = Storage;
  SK.Assets = Assets;
})();
