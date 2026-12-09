/* ==========================================================================
   YourJemputan — shared utilities, notifications, dialogs and validators.
   Loaded first on every page. Exposes window.SK.util, SK.UI, SK.Validate.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});

  /* ---------- Utilities ---------- */
  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  const util = {
    uid(prefix = 'id') {
      return prefix + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
    },
    /** Escape any value before it is placed inside an HTML string. */
    esc(value) {
      return String(value ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
    },
    /** Escape and keep line breaks. */
    nl2br(value) {
      return util.esc(value).replace(/\r?\n/g, '<br>');
    },
    /** Strip control characters and tags from guest-submitted text. */
    clean(value, max = 2000) {
      return String(value ?? '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/<[^>]*>/g, '')
        .trim()
        .slice(0, max);
    },
    /** Only allow http(s) links; returns '' for anything else (javascript:, data:, …). */
    safeUrl(value) {
      try {
        const u = new URL(String(value || '').trim());
        return /^https?:$/.test(u.protocol) ? u.href : '';
      } catch (e) {
        return '';
      }
    },
    phoneDigits(value) {
      return String(value || '').replace(/[^\d]/g, '');
    },
    telHref(value) {
      const d = util.phoneDigits(value);
      return d ? 'tel:+' + d : '';
    },
    waHref(value, text = '') {
      const d = util.phoneDigits(value);
      if (!d) return '';
      return 'https://wa.me/' + d + (text ? '?text=' + encodeURIComponent(text) : '');
    },
    slugify(value) {
      return String(value || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/&/g, ' dan ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
    },
    clone(obj) {
      return JSON.parse(JSON.stringify(obj));
    },
    debounce(fn, ms) {
      let t;
      const d = (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), ms);
      };
      d.flush = (...args) => {
        clearTimeout(t);
        fn(...args);
      };
      d.cancel = () => clearTimeout(t);
      return d;
    },
    getPath(obj, path) {
      return String(path)
        .split('.')
        .reduce((o, k) => (o == null ? undefined : o[k]), obj);
    },
    setPath(obj, path, value) {
      const keys = String(path).split('.');
      let o = obj;
      for (let i = 0; i < keys.length - 1; i++) {
        const k = keys[i];
        if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
        o = o[k];
      }
      o[keys[keys.length - 1]] = value;
    },
    formatBytes(n) {
      if (n < 1024) return n + ' B';
      if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
      return (n / 1048576).toFixed(1) + ' MB';
    },
    timeAgo(ts) {
      const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
      if (s < 10) return 'just now';
      if (s < 60) return s + ' sec ago';
      const m = Math.round(s / 60);
      if (m < 60) return m + ' min ago';
      const h = Math.round(m / 60);
      if (h < 24) return h + ' hr ago';
      return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    },
    /** Pick readable text (dark or light) for a background hex colour. */
    onColor(hex) {
      const m = /^#?([\da-f]{6})$/i.exec(String(hex || '').trim());
      if (!m) return '#ffffff';
      const n = parseInt(m[1], 16);
      const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
      return L > 0.42 ? '#1b1813' : '#ffffff';
    },
    isHex(v) {
      return /^#[\da-f]{6}$/i.test(String(v || '').trim());
    },
    /** Render Lucide icons for any <i data-lucide> placeholders. Safe if the CDN failed. */
    icons() {
      try {
        if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons();
      } catch (e) {
        /* icons are decorative; labels remain */
      }
    },
    async copyText(text) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          ta.remove();
          return ok;
        } catch (err) {
          return false;
        }
      }
    },
    download(filename, content, type = 'text/plain') {
      try {
        const blob = content instanceof Blob ? content : new Blob([content], { type });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 500);
        return true;
      } catch (e) {
        return false;
      }
    },
  };

  /* ---------- Notifications & dialogs ---------- */
  const TOAST_ICONS = { success: 'circle-check', error: 'circle-alert', info: 'info', warning: 'triangle-alert' };

  const UI = {
    toast(message, { type = 'success', actionLabel = '', onAction = null, duration = 3600 } = {}) {
      let host = document.querySelector('.sk-toasts');
      if (!host) {
        host = document.createElement('div');
        host.className = 'sk-toasts';
        host.setAttribute('aria-live', 'polite');
        document.body.appendChild(host);
      }
      const el = document.createElement('div');
      el.className = 'sk-toast sk-toast--' + type;
      el.setAttribute('role', type === 'error' ? 'alert' : 'status');
      el.innerHTML =
        `<i data-lucide="${TOAST_ICONS[type] || 'info'}" aria-hidden="true"></i>` +
        `<span class="sk-toast__msg">${util.esc(message)}</span>` +
        (actionLabel ? `<button type="button" class="sk-toast__action">${util.esc(actionLabel)}</button>` : '') +
        `<button type="button" class="sk-toast__close" aria-label="Dismiss notification"><i data-lucide="x" aria-hidden="true"></i></button>`;
      host.appendChild(el);
      util.icons();
      requestAnimationFrame(() => el.classList.add('is-in'));
      let timer;
      const close = () => {
        clearTimeout(timer);
        el.classList.remove('is-in');
        setTimeout(() => el.remove(), 220);
      };
      timer = setTimeout(close, duration);
      el.querySelector('.sk-toast__close').addEventListener('click', close);
      const act = el.querySelector('.sk-toast__action');
      if (act)
        act.addEventListener('click', () => {
          close();
          if (onAction) onAction();
        });
      return close;
    },

    /**
     * Generic modal. `body` is trusted HTML built by the caller (escape user values first).
     * Resolves with the clicked action's value, or null when dismissed.
     */
    modal({ title = '', body = '', actions = [{ label: 'Close', value: null }], size = '', onOpen = null } = {}) {
      return new Promise((resolve) => {
        const prevFocus = document.activeElement;
        const wrap = document.createElement('div');
        const tid = util.uid('mt');
        wrap.className = 'sk-modal-backdrop';
        wrap.innerHTML =
          `<div class="sk-modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${tid}">` +
          `<div class="sk-modal__head"><h2 id="${tid}">${util.esc(title)}</h2>` +
          `<button type="button" class="sk-icon-btn" data-close aria-label="Close dialog"><i data-lucide="x" aria-hidden="true"></i></button></div>` +
          `<div class="sk-modal__body">${body}</div>` +
          (actions.length
            ? `<div class="sk-modal__foot">${actions
                .map(
                  (a, i) =>
                    `<button type="button" class="sk-btn ${a.variant || 'sk-btn--ghost'}" data-i="${i}">${
                      a.icon ? `<i data-lucide="${a.icon}" aria-hidden="true"></i>` : ''
                    }${util.esc(a.label)}</button>`
                )
                .join('')}</div>`
            : '') +
          `</div>`;
        document.body.appendChild(wrap);
        util.icons();
        requestAnimationFrame(() => wrap.classList.add('is-open'));

        let done = false;
        const close = (value) => {
          if (done) return;
          done = true;
          document.removeEventListener('keydown', onKey, true);
          wrap.classList.remove('is-open');
          setTimeout(() => wrap.remove(), 180);
          if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
          resolve(value);
        };
        const onKey = (e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            close(null);
          } else if (e.key === 'Tab') {
            const f = [...wrap.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
              (x) => !x.disabled && x.offsetParent !== null
            );
            if (!f.length) return;
            const first = f[0];
            const last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        };
        wrap.addEventListener('mousedown', (e) => {
          if (e.target === wrap) close(null);
        });
        wrap.addEventListener('click', async (e) => {
          if (e.target.closest('[data-close]')) return close(null);
          const b = e.target.closest('[data-i]');
          if (!b) return;
          const a = actions[+b.dataset.i];
          if (a.onClick) {
            const r = await a.onClick(wrap, close);
            if (r === false) return;
          }
          close(a.value);
        });
        document.addEventListener('keydown', onKey, true);
        if (onOpen) onOpen(wrap, close);
        const f =
          wrap.querySelector('[autofocus]') ||
          wrap.querySelector('.sk-modal__foot .sk-btn:last-child') ||
          wrap.querySelector('[data-close]');
        if (f) f.focus();
      });
    },

    confirm({ title = 'Are you sure?', message = '', confirmText = 'Confirm', cancelText = 'Cancel', danger = false } = {}) {
      return UI.modal({
        title,
        size: 'sk-modal--sm',
        body: `<p class="sk-modal__text">${util.esc(message)}</p>`,
        actions: [
          { label: cancelText, value: false },
          { label: confirmText, value: true, variant: danger ? 'sk-btn--danger' : 'sk-btn--primary' },
        ],
      }).then((v) => v === true);
    },
  };

  /* ---------- Validators: return '' when valid, or a message ---------- */
  const Validate = {
    required: (v) => (String(v ?? '').trim() ? '' : 'This field is required.'),
    url: (v) =>
      !String(v || '').trim() || util.safeUrl(v) ? '' : 'Enter a full link starting with https://',
    phone: (v) =>
      !String(v || '').trim() || /^\+?[\d\s()-]{7,18}$/.test(String(v).trim())
        ? ''
        : 'Enter a valid number, e.g. +673 712 3456',
    date: (v) => (!v || !isNaN(new Date(v + 'T00:00:00').getTime()) ? '' : 'Enter a valid date.'),
    hex: (v) => (util.isHex(v) ? '' : 'Use a 6-digit hex colour, e.g. #B08D57'),
    youtube: (v) => (!String(v || '').trim() || util.youtubeId(v) ? '' : 'Paste a YouTube link, e.g. https://youtu.be/…'),
    soundcloud: (v) => (!String(v || '').trim() || util.soundcloudUrl(v) ? '' : 'Paste a link to one SoundCloud track, e.g. https://soundcloud.com/artist/song'),
    audiocom: (v) => (!String(v || '').trim() || util.audiocomId(v) ? '' : 'Paste the embed code from audio.com (Share → Embed). The page link alone won’t work.'),
    clock: (v) => (!String(v || '').trim() || util.parseClock(v) != null ? '' : 'Use minutes:seconds, e.g. 1:05'),
  };

  /** The 11-character video id from any common YouTube link (or a bare id). */
  util.youtubeId = (v) => {
    const s = String(v || '').trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/|music\.youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i.exec(s);
    return m ? m[1] : '';
  };
  /** A clean link to one SoundCloud track (profiles and playlists don't count), or ''. */
  util.soundcloudUrl = (v) => {
    let u;
    try {
      const s = String(v || '').trim();
      u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    } catch (e) {
      return '';
    }
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '');
    const parts = u.pathname.split('/').filter(Boolean);
    if (host === 'on.soundcloud.com') return parts.length === 1 ? `https://on.soundcloud.com/${parts[0]}` : '';
    if (host !== 'soundcloud.com' || parts.length < 2 || parts.length > 3) return '';
    if (/^(sets|tracks|albums|popular-tracks|likes|reposts|followers|following|comments|spotlight)$/i.test(parts[1])) return '';
    if (/^(discover|search|you|charts|stream|feed|pages|tags)$/i.test(parts[0])) return '';
    if (parts[2] && !/^s-/.test(parts[2])) return ''; // only a private link's secret may follow
    return 'https://soundcloud.com/' + parts.join('/');
  };
  /** The track number in an audio.com embed code or embed link, or ''. */
  util.audiocomId = (v) => {
    const m = /https:\/\/audio\.com\/embed\/(?:v2\/)?audio\/(\d{6,24})(?!\d)/i.exec(String(v || ''));
    return m ? m[1] : '';
  };
  /** "1:05", "01:02:03" or "65" → seconds; '' → 0; invalid → null. */
  util.parseClock = (v) => {
    const s = String(v ?? '').trim();
    if (!s) return 0;
    if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(s)) return null;
    const parts = s.split(':').map(Number);
    if (parts.slice(1).some((n) => n > 59)) return null;
    return parts.reduce((t, n) => t * 60 + n, 0);
  };

  SK.util = util;
  SK.UI = UI;
  SK.Validate = Validate;
})();
