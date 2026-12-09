/* ==========================================================================
   YourJemputan — invitation renderer.

   SK.Invitation.render(project, opts) → HTML string (pure, no side effects)
   SK.Invitation.mount(el, project, opts) → renders + wires up interactions
   SK.Music → background music (uploaded audio or built-in tones)

   The same renderer powers the studio's live preview (mode 'editor'),
   the full-screen preview ('preview') and the public page ('public').
   Every piece of user text is escaped before it reaches the DOM.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const { esc, nl2br, clean, safeUrl, telHref, waHref, onColor } = SK.util;

  /* ---------- Interface wording shown to guests ---------- */
  const STR = {
    ms: {
      open: 'Buka Jemputan', tapOpen: 'Sentuh untuk membuka', with: 'dengan pasangannya', daughterOf: 'Puteri kepada', sonOf: 'Putera kepada',
      days: 'Hari', hours: 'Jam', minutes: 'Minit', seconds: 'Saat', done: 'Alhamdulillah, majlis telah berlangsung.',
      date: 'Tarikh', time: 'Masa', venue: 'Tempat', dress: 'Kod pakaian', hashtag: 'Hashtag',
      gcal: 'Google Calendar', ics: 'Simpan ke kalendar', maps: 'Google Maps', waze: 'Waze',
      rsvpName: 'Nama penuh', attend: 'Kehadiran', yes: 'Hadir', no: 'Tidak dapat hadir', pax: 'Bilangan kehadiran',
      person: 'orang', phone: 'No. telefon (pilihan)', msg: 'Mesej (pilihan)', submit: 'Hantar pengesahan',
      deadline: 'Sila sahkan sebelum', wishName: 'Nama anda', wishMsg: 'Ucapan & doa', send: 'Hantar ucapan',
      noWishes: 'Jadilah yang pertama menitipkan ucapan.', sample: 'Contoh',
      home: 'Utama', location: 'Lokasi', rsvp: 'RSVP', contact: 'Hubungi', music: 'Muzik',
      call: 'Panggil', whatsapp: 'WhatsApp',
      previewOnly: 'Mod pratonton — respons tidak direkodkan. Borang ini berfungsi sepenuhnya selepas jemputan diterbitkan.',
      rsvpThanks: 'Terima kasih! Pengesahan kehadiran anda telah diterima.',
      wishThanks: 'Terima kasih! Ucapan anda akan dipaparkan selepas diluluskan oleh tuan rumah.',
      saveFail: 'Maaf, respons tidak dapat disimpan. Sila cuba lagi.',
      needName: 'Sila isi nama anda.', needMsg: 'Sila tulis ucapan anda.',
      madeWith: 'Jemputan digital oleh YourJemputan', close: 'Tutup', prev: 'Gambar sebelumnya', next: 'Gambar seterusnya',
      photo: 'Gambar', playMusic: 'Main muzik', pauseMusic: 'Jeda muzik', calTitle: 'Majlis Perkahwinan',
    },
    en: {
      open: 'Open Invitation', tapOpen: 'Tap to open', with: 'with', daughterOf: 'Daughter of', sonOf: 'Son of',
      days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds', done: 'Alhamdulillah, the celebration has taken place.',
      date: 'Date', time: 'Time', venue: 'Venue', dress: 'Dress code', hashtag: 'Hashtag',
      gcal: 'Google Calendar', ics: 'Add to calendar', maps: 'Google Maps', waze: 'Waze',
      rsvpName: 'Full name', attend: 'Attendance', yes: 'Attending', no: 'Unable to attend', pax: 'Number of guests',
      person: 'guest(s)', phone: 'Phone number (optional)', msg: 'Message (optional)', submit: 'Send reply',
      deadline: 'Kindly reply by', wishName: 'Your name', wishMsg: 'Your wishes', send: 'Send wishes',
      noWishes: 'Be the first to leave a wish.', sample: 'Sample',
      home: 'Home', location: 'Location', rsvp: 'RSVP', contact: 'Contact', music: 'Music',
      call: 'Call', whatsapp: 'WhatsApp',
      previewOnly: 'Preview mode — responses are not recorded. This form works fully once the invitation is published.',
      rsvpThanks: 'Thank you! Your reply has been received.',
      wishThanks: 'Thank you! Your wishes will appear once approved by the hosts.',
      saveFail: 'Sorry, we could not save your response. Please try again.',
      needName: 'Please enter your name.', needMsg: 'Please write your wishes.',
      madeWith: 'Digital invitation by YourJemputan', close: 'Close', prev: 'Previous photo', next: 'Next photo',
      photo: 'Photo', playMusic: 'Play music', pauseMusic: 'Pause music', calTitle: 'Wedding of',
    },
  };

  const SAMPLE_WISHES = {
    ms: [
      { name: 'Aisyah & keluarga', message: 'Selamat pengantin baru Sarah & Adam! Semoga berbahagia hingga ke Jannah.' },
      { name: 'Hakim (rakan sekerja)', message: 'Barakallahu lakuma wa baraka alaikuma wa jama’a bainakuma fi khair.' },
      { name: 'Mak Long Zaitun', message: 'Semoga dikurniakan zuriat yang soleh dan solehah. Tahniah!' },
    ],
    en: [
      { name: 'Aisyah & family', message: 'Congratulations Sarah & Adam! Wishing you a lifetime of happiness together.' },
      { name: 'Hakim (colleague)', message: 'Barakallahu lakuma wa baraka alaikuma wa jama’a bainakuma fi khair.' },
      { name: 'Aunty Zaitun', message: 'May your home always be filled with love, laughter and barakah.' },
    ],
  };

  const BISMILLAH = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ';
  const TZ_OFFSET = { 'Asia/Brunei': '+08:00', 'Asia/Kuala_Lumpur': '+08:00', 'Asia/Kuching': '+08:00' };

  /* ---------- Dates & times (Brunei / Malaysia conventions) ---------- */
  const MONTHS = {
    ms: ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };
  const DAYS = {
    ms: ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };

  function parseDate(str) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(str || ''))) return null;
    const d = new Date(str + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtDate(str, lang, withDay = true) {
    const d = parseDate(str);
    if (!d) return '';
    const core = `${d.getDate()} ${MONTHS[lang][d.getMonth()]} ${d.getFullYear()}`;
    return withDay ? `${DAYS[lang][d.getDay()]}, ${core}` : core;
  }
  function fmtTime(str, lang) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(str || ''));
    if (!m) return '';
    const h = +m[1];
    const min = m[2];
    const h12 = h % 12 === 0 ? 12 : h % 12;
    if (lang === 'ms') {
      const part = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
      return `${h12}.${min} ${part}`;
    }
    return `${h12}:${min} ${h < 12 ? 'AM' : 'PM'}`;
  }
  function fmtRange(a, b, lang) {
    const A = fmtTime(a, lang);
    const B = fmtTime(b, lang);
    if (A && B) return `${A} – ${B}`;
    return A || B;
  }
  function hijri(str, lang) {
    const d = parseDate(str);
    if (!d) return '';
    try {
      const f = new Intl.DateTimeFormat((lang === 'ms' ? 'ms-MY' : 'en-GB') + '-u-ca-islamic-umalqura', {
        day: 'numeric', month: 'long', year: 'numeric',
      });
      if (!/islamic/.test(f.resolvedOptions().calendar)) return '';
      return f.format(d);
    } catch (e) {
      return '';
    }
  }
  function eventISO(details) {
    const off = TZ_OFFSET[details.timezone] || '+08:00';
    if (!parseDate(details.date)) return '';
    return `${details.date}T${/^\d{2}:\d{2}$/.test(details.time) ? details.time : '00:00'}:00${off}`;
  }

  /* ---------- Calendar export ---------- */
  function utcStamp(date, time, tz) {
    const off = TZ_OFFSET[tz] || '+08:00';
    const d = new Date(`${date}T${/^\d{2}:\d{2}$/.test(time) ? time : '00:00'}:00${off}`);
    return isNaN(d.getTime()) ? '' : d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }
  function calInfo(p) {
    const c = p.content;
    const d = c.details;
    const lang = p.language === 'en' ? 'en' : 'ms';
    const [a, b] = couplePair(c);
    const start = utcStamp(d.date, d.time, d.timezone);
    let end = utcStamp(d.date, d.endTime, d.timezone);
    if (!end || end <= start) {
      const s = new Date(`${d.date}T${d.time || '00:00'}:00${TZ_OFFSET[d.timezone] || '+08:00'}`);
      end = new Date(s.getTime() + 3 * 3600e3).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    }
    return {
      title: `${d.title || STR[lang].calTitle}: ${a.nick} & ${b.nick}`,
      start,
      end,
      location: [c.location.venue, c.location.address].filter(Boolean).join(', '),
      details: [c.intro.greeting, d.hashtag].filter(Boolean).join('\n'),
    };
  }
  function gcalUrl(p) {
    const i = calInfo(p);
    if (!i.start) return '';
    const q = new URLSearchParams({ action: 'TEMPLATE', text: i.title, dates: `${i.start}/${i.end}`, details: i.details, location: i.location });
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  }
  function icsText(p) {
    const i = calInfo(p);
    const e = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//YourJemputan//Wedding Invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', `UID:${p.id}@serikad`, `DTSTAMP:${stamp}`, `DTSTART:${i.start}`, `DTEND:${i.end}`,
      `SUMMARY:${e(i.title)}`, `LOCATION:${e(i.location)}`, `DESCRIPTION:${e(i.details)}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${e(i.title)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].join('\r\n');
  }

  /* ---------- Helpers ---------- */
  function couplePair(c) {
    const bride = { nick: c.couple.brideNick || 'Pengantin', full: c.couple.brideName, father: c.couple.brideFather, mother: c.couple.brideMother, photo: c.couple.bridePhotoId, role: 'bride' };
    const groom = { nick: c.couple.groomNick || 'Pengantin', full: c.couple.groomName, father: c.couple.groomFather, mother: c.couple.groomMother, photo: c.couple.groomPhotoId, role: 'groom' };
    return c.couple.nameOrder === 'groom-first' ? [groom, bride] : [bride, groom];
  }
  function lum(hex) {
    const m = /^#?([\da-f]{6})$/i.exec(hex || '');
    if (!m) return 1;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function contrast(a, b) {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  const asset = (id) => (id && SK.Assets ? SK.Assets.url(id) : null);
  const icon = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;

  /* ---------- Generated sample artwork (no external images needed) ---------- */
  const artCache = new Map();
  function sampleArt(n, th) {
    const key = [n, th.primary, th.accent, th.background, th.surface].join('|');
    if (artCache.has(key)) return artCache.get(key);
    const P = th.primary, A = th.accent, B = th.background, S = th.surface;
    const g = `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S}"/><stop offset="1" stop-color="${A}" stop-opacity=".55"/></linearGradient></defs><rect width="400" height="500" fill="url(#g)"/>`;
    const scenes = {
      1: `<path d="M110 500V230a90 90 0 0 1 180 0v270z" fill="${B}" opacity=".8"/><circle cx="200" cy="250" r="46" fill="${A}"/><path d="M0 420q100-60 200 0t200 0v80H0z" fill="${P}" opacity=".55"/><path d="M0 450q100-40 200 0t200 0v50H0z" fill="${P}"/>`,
      2: `<circle cx="170" cy="250" r="78" fill="none" stroke="${P}" stroke-width="14"/><circle cx="240" cy="250" r="78" fill="none" stroke="${A}" stroke-width="14"/><path d="M226 158l14-22 14 22-14 12z" fill="${B}" stroke="${P}" stroke-width="4"/>`,
      3: `<g stroke="${P}" stroke-width="5" fill="none"><path d="M200 470L170 260M200 470L232 250M200 470L200 230M200 470L140 300M200 470L262 300"/></g><g fill="${P}" opacity=".75"><ellipse cx="150" cy="340" rx="30" ry="11" transform="rotate(-40 150 340)"/><ellipse cx="252" cy="340" rx="30" ry="11" transform="rotate(40 252 340)"/></g><g fill="${A}"><circle cx="170" cy="240" r="34"/><circle cx="236" cy="232" r="38"/><circle cx="200" cy="200" r="32"/><circle cx="135" cy="290" r="24"/><circle cx="268" cy="290" r="26"/></g><g fill="${B}"><circle cx="170" cy="240" r="10"/><circle cx="236" cy="232" r="11"/><circle cx="200" cy="200" r="9"/></g><path d="M160 420h80l-12 50h-56z" fill="${B}"/>`,
      4: `<circle cx="300" cy="120" r="34" fill="${B}" opacity=".9"/><g fill="${P}"><path d="M120 500V330h160v170z"/><path d="M130 330a70 70 0 0 1 140 0z"/><path d="M196 230h8v34h-8z"/><rect x="60" y="250" width="22" height="250"/><path d="M56 250l15-40 15 40z"/><rect x="318" y="250" width="22" height="250"/><path d="M314 250l15-40 15 40z"/></g><path d="M178 500v-70a22 22 0 0 1 44 0v70z" fill="${A}"/>`,
      5: `<path d="M0 300q50-40 100 0t100 0 100 0 100 0v200H0z" fill="${A}" opacity=".6"/><path d="M0 350q50-40 100 0t100 0 100 0 100 0v150H0z" fill="${P}" opacity=".5"/><path d="M0 400q50-40 100 0t100 0 100 0 100 0v100H0z" fill="${P}"/><circle cx="120" cy="170" r="54" fill="${B}" opacity=".85"/>`,
      6: `<g transform="translate(200 250)">${[0, 45, 90, 135, 180, 225, 270, 315].map((r) => `<ellipse rx="40" ry="110" transform="rotate(${r})" fill="${r % 90 ? A : P}" opacity=".55"/>`).join('')}<circle r="34" fill="${B}"/><circle r="14" fill="${P}"/></g>`,
    };
    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">${g}${scenes[n] || scenes[1]}</svg>`;
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    artCache.set(key, url);
    return url;
  }

  const MAP_ART = `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
    <rect width="320" height="180" style="fill:var(--c-surface)"/>
    <path d="M-10 128C60 112 96 150 170 132S280 92 330 104" style="stroke:var(--c-accent)" stroke-width="16" fill="none" opacity=".28"/>
    <g style="stroke:var(--c-bg)" stroke-width="7" fill="none" stroke-linecap="round"><path d="M0 60H320M0 150H320M70 0V180M210 0V180M120 60L210 150"/></g>
    <g style="fill:var(--c-text)" opacity=".07"><rect x="84" y="12" width="40" height="34" rx="4"/><rect x="224" y="12" width="70" height="34" rx="4"/><rect x="12" y="74" width="44" height="60" rx="4"/><rect x="224" y="74" width="80" height="60" rx="4"/><rect x="84" y="164" width="110" height="20" rx="4"/></g>
    <g transform="translate(160 92)"><ellipse cx="0" cy="30" rx="18" ry="5" style="fill:var(--c-text)" opacity=".18"/><path d="M0 28C-16 8-22-2-22-12a22 22 0 0 1 44 0c0 10-6 20-22 40z" style="fill:var(--c-primary)"/><circle cy="-12" r="8" style="fill:var(--c-bg)"/></g></svg>`;

  /* ---------- Shared building blocks ---------- */
  function dateParts(str, lang) {
    const d = parseDate(str);
    if (!d) return null;
    return { dow: DAYS[lang][d.getDay()], day: d.getDate(), month: MONTHS[lang][d.getMonth()], year: d.getFullYear() };
  }
  const divider = (x) => `<div class="inv-divider" aria-hidden="true">${x.tpl.ornaments.divider}</div>`;
  const head = (x, title) => (title ? `<h2 class="inv-h">${esc(title)}</h2>` : '') + divider(x);
  /** Painted botanicals (public-domain plates in assets/art), placed by the base of the stem. */
  function floraHTML(list, cls) {
    if (!list || !list.length) return '';
    const base = SK.ART_BASE || 'assets/art/';
    return (
      `<div class="inv-flora-layer ${cls || ''}" aria-hidden="true">` +
      list
        .map(
          (it, i) =>
            `<img class="inv-flora" src="${esc(base + it.img + '.webp')}" alt="" decoding="async"${cls === 'is-cover' ? '' : ' loading="lazy"'} style="--x:${+it.x}%;--y:${+it.y}%;--w:${+it.w}%;--max:${+(it.max || 300)}px;--r:${+(it.r || 0)}deg;--sx:${it.flip ? -1 : 1};--o:${it.o == null ? 1 : +it.o};--i:${i}">`
        )
        .join('') +
      `</div>`
    );
  }
  /**
   * A logo saved on a plain white background (no transparency): turn the white
   * into transparency, keeping soft edges ("colour to alpha"). Returns true if done.
   */
  function knockOutWhite(ctx, w, h) {
    let img;
    try {
      img = ctx.getImageData(0, 0, w, h);
    } catch (e) {
      return false;
    }
    const d = img.data;
    // Leave it alone if it already has transparency
    for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 250) return false;
    // Only when the border is (near) white
    let edge = 0;
    let white = 0;
    const check = (x, y) => {
      const i = (y * w + x) * 4;
      edge++;
      if (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232) white++;
    };
    for (let x = 0; x < w; x += 3) check(x, 0), check(x, h - 1);
    for (let y = 0; y < h; y += 3) check(0, y), check(w - 1, y);
    if (!edge || white / edge < 0.9) return false;
    for (let i = 0; i < d.length; i += 4) {
      // Treat anything this light as paper
      const r = d[i] > 245 ? 255 : d[i];
      const g = d[i + 1] > 245 ? 255 : d[i + 1];
      const b = d[i + 2] > 245 ? 255 : d[i + 2];
      const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
      if (a <= 0) {
        d[i + 3] = 0;
        continue;
      }
      d[i] = Math.round(255 - (255 - r) / a);
      d[i + 1] = Math.round(255 - (255 - g) / a);
      d[i + 2] = Math.round(255 - (255 - b) / a);
      d[i + 3] = Math.round(a * 255);
    }
    ctx.putImageData(img, 0, 0);
    return true;
  }

  /* Logos uploaded with a white background: cleaned once per image, then reused. */
  const cleanLogos = new Map(); // original url -> transparent url (or the original when nothing to do)
  const logoJobs = new Map();
  function cleanLogo(url) {
    if (!logoJobs.has(url)) {
      logoJobs.set(
        url,
        new Promise((resolve) => {
          const img = new Image();
          if (/^https?:/.test(url)) img.crossOrigin = 'anonymous';
          img.onerror = () => {
            logoJobs.delete(url); // network hiccup: try again on the next render
            resolve(url);
          };
          img.onload = () => {
            const done = (u) => {
              cleanLogos.set(url, u);
              resolve(u);
            };
            const w = img.naturalWidth;
            const h = img.naturalHeight;
            if (!w || !h) return done(url);
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            if (!knockOutWhite(ctx, w, h)) return done(url);
            canvas.toBlob((b) => done(b ? URL.createObjectURL(b) : url), 'image/png');
          };
          img.src = url;
        })
      );
    }
    return logoJobs.get(url);
  }
  function cleanLogoImgs(root) {
    root.querySelectorAll('.inv-logo img[data-logo]').forEach((el) => {
      const url = el.dataset.logo;
      if (cleanLogos.has(url)) return; // already rendered clean
      cleanLogo(url).then((u) => {
        if (u !== url) el.src = u;
      });
    });
  }

  /** The couple's uploaded wedding logo, else the template's generated monogram. */
  function monogramHTML(x, cls) {
    const logo = x.c.cover && asset(x.c.cover.logoId);
    if (logo) {
      const s = Math.min(2, Math.max(0.5, +x.c.cover.logoScale || 1));
      return `<div class="inv-logo ${cls || ''}" style="--logo-s:${s}"><img src="${esc(cleanLogos.get(logo) || logo)}" data-logo="${esc(logo)}" alt="" decoding="async"></div>`;
    }
    if (!SK.Art || !x.tpl.monogram) return '';
    const [a, b] = couplePair(x.c);
    return `<div class="inv-mono ${cls || ''}" aria-hidden="true">${SK.Art.monogram(x.tpl.monogram, a.nick, b.nick)}</div>`;
  }
  /** audio.com has no remote control, so its own player is shown for guests to press play. */
  function audiocomHTML(x) {
    const m = x.p.music;
    const id = m && m.enabled && m.source === 'audiocom' ? SK.util.audiocomId(m.audiocomEmbed) : '';
    if (!id) return '';
    // The studio redraws on every edit, so it shows a stand-in instead of reloading the player
    const body =
      x.mode === 'editor'
        ? `<div class="inv-player__stub">${icon('audio-lines')}<span>audio.com player</span></div>`
        : `<iframe src="https://audio.com/embed/v2/audio/${id}?theme=light&amp;layout=fixed&amp;cover=true&amp;footer=true&amp;author=true&amp;watermark=true" title="${esc(x.t.music)}" loading="lazy" allow="autoplay; encrypted-media"></iframe>`;
    return `<div class="inv-player">${body}</div>`;
  }
  function musicPlayable(p) {
    const m = p.music;
    if (!m || !m.enabled) return false;
    if (m.source === 'upload') return !!asset(m.assetId);
    if (m.source === 'youtube') return !!ytConfig(m);
    if (m.source === 'soundcloud') return !!scConfig(m);
    if (m.source === 'audiocom') return false; // guests use its own player
    const tr = SK.MusicLibrary && SK.MusicLibrary.find(m.trackId);
    return !!(tr && tr.src);
  }

  /* ---------- Section renderers ---------- */
  const R = {};

  R.cover = (x) => {
    const { c, t, tpl, lang } = x;
    const cv = c.cover;
    const [a, b] = couplePair(c);
    const photo = asset(cv.imageId);
    const d = parseDate(c.details.date);
    const dp = dateParts(c.details.date, lang);
    const h = c.details.showHijri ? hijri(c.details.date, lang) : '';
    const photoHTML = photo ? `<div class="inv-cover__photo"><img src="${esc(photo)}" alt="" decoding="async"></div>` : '';
    const corner = tpl.ornaments.corner;
    const art =
      (tpl.art && SK.Art ? `<div class="inv-art inv-art--${esc(tpl.art)}" aria-hidden="true">${SK.Art.cover(tpl.art, x.p.theme)}</div>` : '') +
      (tpl.coverBg && !(photo && tpl.coverPhoto === 'bleed')
        ? `<div class="inv-cover__paint" aria-hidden="true" style="background-image:url('${esc((SK.ART_BASE || 'assets/art/') + tpl.coverBg + '.webp')}')"></div>`
        : '') +
      floraHTML(tpl.flora && tpl.flora.cover, 'is-cover');
    const frame = tpl.frame
      ? `<div class="inv-frame inv-frame--${esc(tpl.frame)}" aria-hidden="true">${tpl.frame === 'ornate' && SK.Art && SK.Art.frame ? SK.Art.frame('ornate') : ''}` +
        (tpl.frameArt || [])
          .map((it) => `<img class="inv-frame__art inv-frame__art--${esc(it.at)}" src="${esc((SK.ART_BASE || 'assets/art/') + it.img + '.webp')}" alt="" decoding="async">`)
          .join('') +
        `</div>`
      : '';
    return (
      (tpl.coverPhoto === 'bleed' ? photoHTML : '') +
      `<div class="inv-cover__pattern" aria-hidden="true"></div>` +
      art +
      `<div class="inv-cover__frame">` +
      (corner ? ['tl', 'tr', 'bl', 'br'].map((k) => `<span class="inv-orn inv-orn--${k}" aria-hidden="true">${corner}</span>`).join('') : '') +
      `<div class="inv-cover__body">` +
      frame +
      (tpl.coverPhoto === 'arch' ? photoHTML : '') +
      (c.intro.showBismillah ? `<p class="inv-cover__bismillah" lang="ar" dir="rtl">${BISMILLAH}</p>` : '') +
      (photo && !(c.cover.logoId && asset(c.cover.logoId)) ? '' : monogramHTML(x, 'inv-cover__mono')) +
      (cv.eyebrow ? `<p class="inv-cover__eyebrow">${esc(cv.eyebrow)}</p>` : '') +
      `<h1 class="inv-cover__names"><span>${esc(a.nick)}</span><span class="inv-amp">&amp;</span><span>${esc(b.nick)}</span></h1>` +
      (cv.showDate && d
        ? `<div class="inv-cover__bigdate" aria-hidden="true"><span>${String(d.getDate()).padStart(2, '0')}</span><span>${String(d.getMonth() + 1).padStart(2, '0')}</span><span>${String(d.getFullYear()).slice(-2)}</span></div>` +
          `<p class="inv-cover__date"><span>${esc(dp.dow)}</span><span class="inv-cover__day">${dp.day}</span><span>${esc(dp.month)} ${dp.year}</span></p>` +
          (h ? `<p class="inv-cover__hijri">${esc(h)}</p>` : '')
        : '') +
      divider(x) +
      `<div class="inv-cover__guest">${cv.guestLabel ? `<span>${esc(cv.guestLabel)}</span>` : ''}${x.guest ? `<strong>${esc(x.guest)}</strong>` : ''}</div>` +
      `<button type="button" class="inv-btn inv-open" data-act="open">${icon('mail-open')}<span>${esc(cv.buttonText || t.open)}</span></button>` +
      `<span class="inv-cover__cue" aria-hidden="true"><i></i></span>` +
      `</div></div>`
    );
  };

  /**
   * Parents / family names as a tidy list: one name per line, every "&" set as
   * a small ornament between partners, and a blank line starting a new group.
   */
  function hostsHTML(text) {
    const groups = String(text || '')
      .replace(/\r/g, '')
      .split(/\n\s*\n/)
      .map((block) =>
        block
          .split('\n')
          .flatMap((line) => line.split(/\s*&\s*/).flatMap((part, k) => (k ? ['&', part] : [part])))
          .map((s) => s.trim())
          .filter(Boolean)
          .filter((s, k, arr) => s !== '&' || (k > 0 && k < arr.length - 1 && arr[k - 1] !== '&')) // no stray or doubled "&"
      )
      .filter((g) => g.length);
    return groups
      .map(
        (g) =>
          `<span class="inv-hosts__group">` +
          g.map((s) => (s === '&' ? `<span class="inv-hosts__amp" aria-label="dan">&amp;</span>` : hostNameHTML(s))).join('') +
          `</span>`
      )
      .join('');
  }

  /** "Awg Ali bin Haji Abu" → the name, then "bin Haji Abu" on a smaller italic line. */
  function hostNameHTML(s) {
    const m = s.match(/^(.+?)\s+(bin|binti|bt\.?|b\.)\s+(.+)$/i);
    if (!m) return `<span class="inv-hosts__name"><span class="inv-hosts__given">${esc(s)}</span></span>`;
    const word = { bt: 'binti', 'bt.': 'binti', 'b.': 'bin' }[m[2].toLowerCase()] || m[2].toLowerCase();
    // Lineage reads in title case whatever was typed ("HAJI JAPAR", "haji japar" → "Haji Japar")
    const rest = m[3].toLowerCase().replace(/(^|[\s'’(-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase());
    return (
      `<span class="inv-hosts__name"><span class="inv-hosts__given">${esc(m[1])}</span>` +
      `<span class="inv-hosts__lineage">${esc(word)} ${esc(rest)}</span></span>`
    );
  }

  /** The couple's own alignment and font for the parents' names. */
  function hostsStyle(i) {
    const css = [];
    if (['left', 'center', 'right'].includes(i.hostsAlign)) css.push(`text-align:${i.hostsAlign}`);
    if (i.hostsAlign === 'justify') css.push('text-align:justify', 'text-align-last:center');
    if (i.hostsFont && SK.Templates.FONTS.some((f) => f.name === i.hostsFont)) css.push(`font-family:${SK.Templates.fontStack(i.hostsFont)}`);
    return css.length ? ` style="${esc(css.join(';'))}"` : '';
  }

  R.intro = (x) => {
    const { c, t } = x;
    const i = c.intro;
    const [a, b] = couplePair(c);
    return (
      (i.showBismillah ? `<p class="inv-bismillah" lang="ar" dir="rtl">${BISMILLAH}</p>` : '') +
      (i.greeting ? `<p class="inv-greeting">${esc(i.greeting)}</p>` : '') +
      divider(x) +
      (i.hosts ? `<p class="inv-hosts"${hostsStyle(i)}><span class="inv-hosts__in" style="font-size:${Math.min(1.6, Math.max(0.7, +i.hostsSize || 1))}em">${hostsHTML(i.hosts)}</span></p>` : '') +
      (i.wording ? `<p class="inv-wording">${nl2br(i.wording)}</p>` : '') +
      `<div class="inv-intro__couple"><p class="inv-intro__name">${esc(a.full || a.nick)}</p><p class="inv-intro__with">${esc(t.with)}</p><p class="inv-intro__name">${esc(b.full || b.nick)}</p></div>` +
      (i.showVerse && i.verse ? `<blockquote class="inv-verse"><p>${esc(i.verse)}</p>${i.verseRef ? `<cite>${esc(i.verseRef)}</cite>` : ''}</blockquote>` : '')
    );
  };

  R.couple = (x) => {
    const { c, t } = x;
    const person = (pp) => {
      const src = asset(pp.photo);
      const parents = [pp.father, pp.mother].filter(Boolean);
      return (
        `<div class="inv-person${src ? ' has-photo' : ''}">` +
        (src ? `<div class="inv-person__photo"><img src="${esc(src)}" alt="${esc(pp.nick)}" loading="lazy"></div>` : '') +
        `<p class="inv-person__nick">${esc(pp.nick)}</p>` +
        (pp.full ? `<p class="inv-person__full">${esc(pp.full)}</p>` : '') +
        (parents.length
          ? `<p class="inv-person__label">${esc(pp.role === 'bride' ? t.daughterOf : t.sonOf)}</p><p class="inv-person__parents">${parents.map(esc).join('<br>&amp; ')}</p>`
          : '') +
        `</div>`
      );
    };
    const [a, b] = couplePair(c);
    return head(x, c.couple.heading) + `<div class="inv-couple">${person(a)}<div class="inv-couple__amp" aria-hidden="true"><span>&amp;</span></div>${person(b)}</div>`;
  };

  R.event = (x) => {
    const { c, t, tpl, lang } = x;
    const d = c.details;
    const items = (c.events.items || []).filter((it) => it.visible !== false && (it.title || it.date));
    const evs = items.map((it) => {
      const dp = dateParts(it.date, lang);
      const h = d.showHijri ? hijri(it.date, lang) : '';
      const range = fmtRange(it.start, it.end, lang);
      return (
        `<article class="inv-ev">` +
        `<h3 class="inv-ev__title">${esc(it.title)}</h3>` +
        (dp ? `<p class="inv-ev__date"><span class="inv-ev__dow">${esc(dp.dow)}</span><span class="inv-ev__day">${dp.day}</span><span class="inv-ev__my">${esc(dp.month)} ${dp.year}</span></p>` : '') +
        (h ? `<p class="inv-ev__hijri">${esc(h)}</p>` : '') +
        (range ? `<p class="inv-ev__time"><span class="inv-sr">${esc(t.time)}: </span>${esc(range)}</p>` : '') +
        (it.venue ? `<p class="inv-ev__venue">${esc(it.venue)}</p>` : '') +
        (it.address ? `<p class="inv-ev__addr">${esc(it.address)}</p>` : '') +
        (it.note ? `<p class="inv-ev__note">${esc(it.note)}</p>` : '') +
        `</article>`
      );
    });
    const extras = [
      d.dressCode ? `<div><dt>${esc(t.dress)}</dt><dd>${esc(d.dressCode)}</dd></div>` : '',
      d.hashtag ? `<div><dt>${esc(t.hashtag)}</dt><dd>${esc(d.hashtag)}</dd></div>` : '',
    ].join('');
    return (
      head(x, c.events.heading) +
      `<div class="inv-events">${evs.join(`<div class="inv-ev__sep" aria-hidden="true">${tpl.ornaments.divider}</div>`)}</div>` +
      (extras ? `<dl class="inv-extras">${extras}</dl>` : '')
    );
  };

  R.countdown = (x) => {
    const { c, t, lang, p } = x;
    const d = c.details;
    const iso = eventISO(d);
    if (!iso) return head(x, c.countdown.heading);
    const units = [['d', t.days], ['h', t.hours], ['m', t.minutes], ['s', t.seconds]];
    const g = gcalUrl(p);
    return (
      head(x, c.countdown.heading) +
      `<p class="inv-cd__date">${esc(fmtDate(d.date, lang))}${d.time ? ' · ' + esc(fmtTime(d.time, lang)) : ''}</p>` +
      `<div class="inv-cd" data-countdown="${esc(iso)}" role="timer">${units
        .map(([u, l]) => `<div class="inv-cd__unit"><span class="inv-cd__num" data-u="${u}">00</span><span class="inv-cd__lbl">${esc(l)}</span></div>`)
        .join('')}</div>` +
      `<p class="inv-cd__done" hidden>${esc(t.done)}</p>` +
      (c.countdown.note ? `<p class="inv-muted inv-cd__note">${esc(c.countdown.note)}</p>` : '') +
      (c.countdown.showCalendar
        ? `<div class="inv-links">${g ? `<a class="inv-link" href="${esc(g)}" target="_blank" rel="noopener">${icon('calendar-plus')}<span>${esc(t.gcal)}</span></a>` : ''}` +
          `<button type="button" class="inv-link" data-act="ics">${icon('calendar-check')}<span>${esc(t.ics)}</span></button></div>`
        : '')
    );
  };

  R.schedule = (x) => {
    const { c, lang } = x;
    const items = (c.schedule.items || []).filter((it) => it.title || it.time);
    return (
      head(x, c.schedule.heading) +
      `<ol class="inv-tl">${items
        .map(
          (it) =>
            `<li class="inv-tl__item"><time class="inv-tl__time">${esc(fmtTime(it.time, lang) || it.time)}</time><span class="inv-tl__dot" aria-hidden="true"></span>` +
            `<div class="inv-tl__body"><p class="inv-tl__title">${esc(it.title)}</p>${it.desc ? `<p class="inv-tl__desc">${esc(it.desc)}</p>` : ''}</div></li>`
        )
        .join('')}</ol>`
    );
  };

  R.gallery = (x) => {
    const { c, t, p } = x;
    const layout = c.gallery.layout || 'editorial';
    const photos = (c.gallery.photos || [])
      .map((ph) => ({ ph, src: ph.assetId ? asset(ph.assetId) : ph.sample ? sampleArt(ph.sample, p.theme) : null }))
      .filter((o) => o.src);
    x.st.gallery = photos.map((o) => o.src);
    const item = (o, i, cls) =>
      `<button type="button" class="${cls}" data-act="lightbox" data-i="${i}" aria-label="${esc(t.photo)} ${i + 1}"><img src="${esc(o.src)}" alt="" loading="lazy" decoding="async">${o.ph.sample ? `<span class="inv-sample">${esc(t.sample)}</span>` : ''}</button>`;
    if (layout === 'slideshow') {
      return (
        head(x, c.gallery.heading) +
        `<div class="inv-show" data-show>${photos.map((o, i) => item(o, i, 'inv-show__slide' + (i === 0 ? ' is-active' : ''))).join('')}` +
        `<div class="inv-show__dots">${photos.map((o, i) => `<button type="button" class="inv-show__dot${i === 0 ? ' is-active' : ''}" data-act="show-go" data-i="${i}" aria-label="${esc(t.photo)} ${i + 1}"></button>`).join('')}</div></div>`
      );
    }
    return head(x, c.gallery.heading) + `<div class="inv-gallery inv-gallery--${esc(layout)}">${photos.map((o, i) => item(o, i, 'inv-gallery__item')).join('')}</div>`;
  };

  R.location = (x) => {
    const { c, t } = x;
    const l = c.location;
    const maps = safeUrl(l.mapsUrl);
    const waze = safeUrl(l.wazeUrl);
    return (
      head(x, l.heading) +
      `<div class="inv-place"><div class="inv-place__map" aria-hidden="true">${MAP_ART}</div><div class="inv-place__text">` +
      (l.venue ? `<h3 class="inv-place__venue">${esc(l.venue)}</h3>` : '') +
      (l.address ? `<p class="inv-place__addr">${nl2br(l.address)}</p>` : '') +
      (l.note ? `<p class="inv-place__note">${esc(l.note)}</p>` : '') +
      `<div class="inv-actions">` +
      (maps ? `<a class="inv-btn" href="${esc(maps)}" target="_blank" rel="noopener">${icon('map')}<span>${esc(t.maps)}</span></a>` : '') +
      (waze ? `<a class="inv-btn inv-btn--ghost" href="${esc(waze)}" target="_blank" rel="noopener">${icon('navigation')}<span>${esc(t.waze)}</span></a>` : '') +
      `</div>` +
      `</div></div>`
    );
  };

  R.rsvp = (x) => {
    const { c, t, lang, idp } = x;
    const r = c.rsvp;
    const max = Math.min(20, Math.max(1, parseInt(r.maxGuests, 10) || 1));
    let opts = '';
    for (let n = 1; n <= max; n++) opts += `<option value="${n}">${n} ${esc(t.person)}</option>`;
    return (
      head(x, r.heading) +
      (r.note ? `<p class="inv-muted">${esc(r.note)}</p>` : '') +
      `<form class="inv-form inv-reply" data-form="rsvp" novalidate>` +
      (parseDate(r.deadline) ? `<p class="inv-reply__by">${esc(t.deadline)}<strong>${esc(fmtDate(r.deadline, lang, false))}</strong></p>` : '') +
      `<div class="inv-field"><label for="${idp}-rn">${esc(t.rsvpName)}</label><input id="${idp}-rn" name="name" maxlength="80" autocomplete="name" required></div>` +
      `<fieldset class="inv-field"><legend>${esc(t.attend)}</legend><div class="inv-choice">` +
      `<label><input type="radio" name="attend" value="yes" checked><span>${esc(t.yes)}</span></label>` +
      `<label><input type="radio" name="attend" value="no"><span>${esc(t.no)}</span></label></div></fieldset>` +
      `<div class="inv-field" data-pax><label for="${idp}-rp">${esc(t.pax)}</label><select id="${idp}-rp" name="pax">${opts}</select></div>` +
      `<div class="inv-field"><label for="${idp}-rt">${esc(t.phone)}</label><input id="${idp}-rt" name="phone" type="tel" maxlength="20" autocomplete="tel" inputmode="tel"></div>` +
      `<div class="inv-field"><label for="${idp}-rm">${esc(t.msg)}</label><textarea id="${idp}-rm" name="message" rows="2" maxlength="500"></textarea></div>` +
      `<p class="inv-form__msg" role="status" aria-live="polite"></p>` +
      `<button type="submit" class="inv-btn inv-btn--block">${icon('send')}<span>${esc(t.submit)}</span></button>` +
      `</form>`
    );
  };

  R.guestbook = (x) => {
    const { c, t, idp } = x;
    const g = c.guestbook;
    const wishes = x.wishes;
    return (
      head(x, g.heading) +
      (g.note ? `<p class="inv-muted">${esc(g.note)}</p>` : '') +
      `<form class="inv-form inv-reply" data-form="wish" novalidate>` +
      `<div class="inv-field"><label for="${idp}-wn">${esc(t.wishName)}</label><input id="${idp}-wn" name="name" maxlength="60" autocomplete="name" required></div>` +
      `<div class="inv-field"><label for="${idp}-wm">${esc(t.wishMsg)}</label><textarea id="${idp}-wm" name="message" rows="3" maxlength="400" required></textarea></div>` +
      `<p class="inv-form__msg" role="status" aria-live="polite"></p>` +
      `<button type="submit" class="inv-btn inv-btn--block">${icon('feather')}<span>${esc(t.send)}</span></button>` +
      `</form>` +
      (wishes.length
        ? `<ol class="inv-book">${wishes
            .map(
              (w) =>
                `<li class="inv-book__entry"><blockquote><p>${esc(w.message)}</p></blockquote><p class="inv-book__by">${esc(w.name)}${w.sample ? ` <span class="inv-tag">${esc(t.sample)}</span>` : ''}</p></li>`
            )
            .join('')}</ol>`
        : `<p class="inv-muted inv-book__empty">${esc(t.noWishes)}</p>`)
    );
  };

  R.contact = (x) => {
    const { c, t } = x;
    const [a, b] = couplePair(c);
    const items = (c.contact.items || []).filter((it) => it.name || it.phone);
    return (
      head(x, c.contact.heading) +
      `<ul class="inv-people">${items
        .map((it) => {
          const wa = waHref(it.phone, `Assalamualaikum, berkenaan majlis ${a.nick} & ${b.nick}`);
          const tel = telHref(it.phone);
          return (
            `<li class="inv-people__row"><div class="inv-people__info"><p class="inv-people__name">${esc(it.name)}</p>` +
            (it.role ? `<p class="inv-people__role">${esc(it.role)}</p>` : '') +
            (it.phone ? `<p class="inv-people__phone">${esc(it.phone)}</p>` : '') +
            `</div><div class="inv-people__btns">` +
            (wa ? `<a class="inv-btn inv-btn--sm" href="${esc(wa)}" target="_blank" rel="noopener" aria-label="${esc(t.whatsapp)} ${esc(it.name)}">${icon('message-circle')}<span>${esc(t.whatsapp)}</span></a>` : '') +
            (tel ? `<a class="inv-btn inv-btn--sm inv-btn--ghost" href="${esc(tel)}" aria-label="${esc(t.call)} ${esc(it.name)}">${icon('phone')}<span>${esc(t.call)}</span></a>` : '') +
            `</div></li>`
          );
        })
        .join('')}</ul>`
    );
  };

  R.closing = (x) => {
    const { c, lang } = x;
    const cl = c.closing;
    const [a, b] = couplePair(c);
    return (
      monogramHTML(x, 'inv-closing__mono') +
      (cl.heading ? `<h2 class="inv-h">${esc(cl.heading)}</h2>` : '') +
      divider(x) +
      (cl.message ? `<p class="inv-closing__msg">${nl2br(cl.message)}</p>` : '') +
      (cl.doa ? `<p class="inv-doa">${nl2br(cl.doa)}</p>` : '') +
      `<p class="inv-closing__names">${esc(a.nick)} <span class="inv-amp">&amp;</span> ${esc(b.nick)}</p>` +
      (c.details.date ? `<p class="inv-closing__date">${esc(fmtDate(c.details.date, lang, false))}</p>` : '') +
      (cl.signoff ? `<p class="inv-signoff">${nl2br(cl.signoff)}</p>` : '') +
      (cl.showHashtag && c.details.hashtag ? `<p class="inv-hashtag">${esc(c.details.hashtag)}</p>` : '')
    );
  };

  /* ---------- Page assembly ---------- */
  function sectionHTML(x, id, alt) {
    const { p, opts, st } = x;
    const sec = p.sections[id];
    const s = sec.style;
    const inner = R[id](x, s);
    const motionOn = !p.theme.motion || p.theme.motion.enabled !== false;
    const anim = motionOn ? s.animation || 'none' : 'none';
    const instant = anim === 'none' || st.seen.has(id) || opts.noAnim;
    const styles = [`--sp:${Math.max(8, +s.spacing || 56)}px`, `--ss:${Math.min(1.5, Math.max(0.7, +s.fontScale || 1))}`];
    const okFont = (n) => n && SK.Templates.FONTS.some((f) => f.name === n);
    if (okFont(s.headingFont)) styles.push(`--f-display:${SK.Templates.fontStack(s.headingFont)}`);
    if (okFont(s.bodyFont)) styles.push(`--f-body:${SK.Templates.fontStack(s.bodyFont)}`, `font-family:${SK.Templates.fontStack(s.bodyFont)}`);
    if (okFont(s.scriptFont)) styles.push(`--f-script:${SK.Templates.fontStack(s.scriptFont)}`);
    const lh = +s.lineHeight >= 1 ? Math.min(2.4, +s.lineHeight) : 0;
    const ls = +s.letterSpacing > 0 ? Math.min(0.3, +s.letterSpacing) : 0;
    if (lh) styles.push(`--lh:${lh}`);
    if (ls) styles.push(`--ls:${ls}em`);
    let bg = '';
    if (s.bgType === 'color' && SK.util.isHex(s.bgColor)) {
      styles.push(`background:${s.bgColor}`);
      if (contrast(s.bgColor, p.theme.text) < 3.2) {
        const ink = onColor(s.bgColor);
        styles.push(`--c-text:${ink}`, `--c-primary:${ink}`);
      }
    } else if (s.bgType === 'image' && asset(s.bgImageId)) {
      bg = `<div class="inv-sec__bg" style="background-image:url('${esc(asset(s.bgImageId))}')"><span style="opacity:${Math.min(1, Math.max(0, +s.overlay))}"></span></div>`;
    }
    const cls = [
      'inv-sec',
      'inv-sec--' + id,
      id === 'cover' ? 'inv-cover' : '',
      alt ? 'inv-sec--alt' : '',
      'inv-al-' + (['left', 'center', 'right', 'justify'].includes(s.align) ? s.align : 'center'),
      lh ? 'has-lh' : '',
      ls ? 'has-ls' : '',
      anim !== 'none' ? 'inv-anim inv-anim--' + anim : '',
      instant ? 'is-in' : '',
      opts.mode === 'editor' && opts.selected === id ? 'is-selected' : '',
      s.bgType === 'image' && bg ? 'has-bgimg' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const tag = opts.mode === 'editor' ? `<span class="inv-sec__outline" aria-hidden="true"></span><span class="inv-sec__tag" aria-hidden="true">${esc(SK.Model.SECTIONS[id].label)}</span>` : '';
    const fl = x.tpl.flora;
    const sprig =
      (x.tpl.sprig && SK.Art && (alt || id === 'closing') && !(s.bgType === 'image' && bg)
        ? `<div class="inv-sprig${id === 'closing' ? ' inv-sprig--bl' : ''}" aria-hidden="true">${SK.Art.sprig(x.tpl.sprig)}</div>`
        : '') +
      (fl && id !== 'cover' && !(s.bgType === 'image' && bg)
        ? id === 'closing'
          ? floraHTML(fl.closing, 'is-sec')
          : alt
            ? floraHTML(fl.section, 'is-sec')
            : ''
        : '');
    return `<section class="${cls}" id="${x.idp}-${id}" data-sec="${id}" style="${styles.join(';')}">${bg}${sprig}${tag}<div class="inv-inner">${inner}</div></section>`;
  }

  const NAV_FOR = { location: 'location', rsvp: 'rsvp', contact: 'contact' };
  function navHTML(x) {
    const { p, t } = x;
    const vis = (id) => p.sections[id] && p.sections[id].visible;
    const items = [
      ['home', 'house', t.home, true],
      ['location', 'map-pin', t.location, vis('location')],
      ['rsvp', 'mail-check', t.rsvp, vis('rsvp')],
      ['contact', 'phone', t.contact, vis('contact')],
      ['music', 'music-2', t.music, musicPlayable(p)],
    ].filter((i) => i[3]);
    return `<nav class="inv-nav" aria-label="${esc(t.home)}">${items
      .map(
        ([k, ic, label]) =>
          `<button type="button" class="inv-nav__btn${k === 'music' ? ' inv-nav__music' : ''}" data-nav="${k}"${k === 'music' ? ' aria-pressed="false"' : ''}${k === 'home' ? ' aria-current="true"' : ''}>${icon(ic)}<span>${esc(label)}</span></button>`
      )
      .join('')}</nav>`;
  }

  /**
   * Envelope opening: a sealed letter. On tap the flap lifts and the real cover
   * (cloned into .inv-letter by openEnvelope) slides out and fills the screen.
   */
  function envelopeHTML(x) {
    const [a, b] = couplePair(x.c);
    const cv = x.c.cover;
    const date = fmtDate(x.c.details.date, x.lang);
    const lining = x.tpl.coverBg ? ` style="background-image:url('${esc((SK.ART_BASE || 'assets/art/') + x.tpl.coverBg + '.webp')}')"` : '';
    const initial = (s) => esc([...String(s || '').trim()][0] || '');
    const mono = monogramHTML(x, 'inv-env__mono') || `<span class="inv-env__initials">${initial(a.nick)}<i>&amp;</i>${initial(b.nick)}</span>`;
    const svg = (paths) => `<svg viewBox="0 0 100 70" preserveAspectRatio="none">${paths}</svg>`;
    return (
      `<div class="inv-gate inv-gate--envelope">` +
      `<div class="inv-env__head">` +
      (cv.eyebrow ? `<p class="inv-gate__eyebrow">${esc(cv.eyebrow)}</p>` : '') +
      `<p class="inv-gate__names"><b>${esc(a.nick)}</b><span>&amp;</span><b>${esc(b.nick)}</b></p>` +
      (date ? `<p class="inv-gate__date">${esc(date)}</p>` : '') +
      `</div>` +
      `<div class="inv-env" data-act="gate" aria-hidden="true">` +
      `<div class="inv-env__part inv-env__back"><div class="inv-env__lining"${lining}></div></div>` +
      `<div class="inv-env__part inv-env__flap">${svg('<path class="is-flap" d="M0 0H100L54 42.5Q50 46 46 42.5Z"/>')}<div class="inv-env__lining"${lining}></div></div>` +
      `<div class="inv-env__clip"><div class="inv-letter"></div></div>` +
      `<div class="inv-env__part inv-env__front">${svg('<path class="is-side" d="M0 0L53 40L0 70Z"/><path class="is-side" d="M100 0L47 40L100 70Z"/><path class="is-pocket" d="M0 70L46 34.5Q50 31.5 54 34.5L100 70Z"/>')}</div>` +
      `<div class="inv-env__seal">${mono}</div>` +
      `</div>` +
      `<div class="inv-env__foot">` +
      `<p class="inv-gate__guest">${cv.guestLabel ? `<span>${esc(cv.guestLabel)}</span>` : ''}${x.guest ? `<strong>${esc(x.guest)}</strong>` : ''}</p>` +
      `<button type="button" class="inv-btn inv-gate__btn" data-act="gate">${icon('mail-open')}<span>${esc(cv.buttonText || x.t.open)}</span></button>` +
      `</div></div>`
    );
  }

  /** Pre-opening screen: monogram, heading, names, date, guest, open button. */
  function gateHTML(x) {
    const kind = x.p.theme.opening;
    if (kind === 'envelope') return envelopeHTML(x);
    const [a, b] = couplePair(x.c);
    const cv = x.c.cover;
    const date = fmtDate(x.c.details.date, x.lang);
    const stage = {
      doors: `<div class="inv-gate__door inv-gate__door--l"></div><div class="inv-gate__door inv-gate__door--r"></div>`,
      curtain: `<div class="inv-gate__curtain inv-gate__curtain--l"></div><div class="inv-gate__curtain inv-gate__curtain--r"></div>`,
      arch: `<div class="inv-gate__veil"></div>`,
      fade: `<div class="inv-gate__veil"></div>`,
    }[kind] || `<div class="inv-gate__veil"></div>`;
    return (
      `<div class="inv-gate inv-gate--${esc(kind)}">` +
      stage +
      `<div class="inv-gate__center">` +
      monogramHTML(x, 'inv-gate__mono') +
      (cv.eyebrow ? `<p class="inv-gate__eyebrow">${esc(cv.eyebrow)}</p>` : '') +
      `<p class="inv-gate__names">${esc(a.nick)} <span>&amp;</span> ${esc(b.nick)}</p>` +
      (date ? `<p class="inv-gate__date">${esc(date)}</p>` : '') +
      `<p class="inv-gate__guest">${cv.guestLabel ? `<span>${esc(cv.guestLabel)}</span>` : ''}${x.guest ? `<strong>${esc(x.guest)}</strong>` : ''}</p>` +
      `<button type="button" class="inv-btn inv-gate__btn" data-act="gate">${icon('mail-open')}<span>${esc(cv.buttonText || x.t.open)}</span></button>` +
      `</div></div>`
    );
  }

  /**
   * Build the full invitation HTML.
   * opts: { mode, selected, guest, wishes, idPrefix, noAnim, noGate, noFx, coverOnly }
   */
  function render(p, opts = {}, st = { seen: new Set(), opened: true }) {
    const tpl = SK.Templates.get(p.templateId);
    const lang = p.language === 'en' ? 'en' : 'ms';
    const t = STR[lang];
    const th = p.theme;
    const mode = opts.mode || 'public';
    const x = {
      p, c: p.content, t, lang, tpl, opts, st, mode,
      idp: opts.idPrefix || 'inv',
      guest: clean(opts.guest || '', 60),
      wishes: opts.wishes || (mode === 'public' ? [] : SAMPLE_WISHES[lang].map((w) => Object.assign({ sample: true }, w))),
    };
    const mo = th.motion || {};
    const vars = [
      `--c-primary:${th.primary}`, `--c-accent:${th.accent}`, `--c-bg:${th.background}`, `--c-surface:${th.surface}`, `--c-text:${th.text}`,
      `--c-on-primary:${onColor(th.primary)}`,
      `--f-display:${SK.Templates.fontStack(th.displayFont)}`, `--f-body:${SK.Templates.fontStack(th.bodyFont)}`, `--f-script:${SK.Templates.fontStack(th.scriptFont)}`,
      `--fs:${+th.fontScale || 1}`,
    ].join(';');
    const attrs =
      `data-tpl="${esc(tpl.id)}" data-mode="${esc(mode)}" data-cover="${esc(tpl.coverPhoto)}" data-foil="${th.foil ? 1 : 0}" data-paper="${th.paper ? 1 : 0}" ` +
      `data-decor="${th.decor === false ? 'off' : 'on'}" data-motion="${mo.enabled === false ? 'off' : 'on'}" data-speed="${esc(mo.speed || 'normal')}" data-intensity="${esc(mo.intensity || 'normal')}" ` +
      `data-opening="${esc(th.opening || 'none')}" lang="${lang}" style="${esc(vars)}"`;
    if (opts.coverOnly) return `<div class="inv is-thumb" ${attrs}>${sectionHTML(x, 'cover', false)}</div>`;
    const visible = p.order.filter((id) => p.sections[id] && p.sections[id].visible && R[id]);
    const locked = mode !== 'editor' && !st.opened;
    return (
      `<div class="inv${locked ? ' is-locked' : ''}" ${attrs}>` +
      (locked && !opts.noGate && th.opening && th.opening !== 'none' ? gateHTML(x) : '') +
      (th.effect && th.effect !== 'none' && !opts.noFx ? `<canvas class="inv-fx" aria-hidden="true"></canvas>` : '') +
      sectionHTML(x, 'cover', false) +
      audiocomHTML(x) +
      visible.map((id, i) => sectionHTML(x, id, i % 2 === 1)).join('') +
      `<footer class="inv-credit">${esc(t.madeWith)}</footer>` +
      navHTML(x) +
      `<div class="inv-lightbox" hidden role="dialog" aria-modal="true" aria-label="${esc(t.photo)}">` +
      `<button type="button" class="inv-lightbox__btn inv-lightbox__close" data-act="lb-close" aria-label="${esc(t.close)}">${icon('x')}</button>` +
      `<button type="button" class="inv-lightbox__btn inv-lightbox__prev" data-act="lb-prev" aria-label="${esc(t.prev)}">${icon('chevron-left')}</button>` +
      `<img alt="">` +
      `<button type="button" class="inv-lightbox__btn inv-lightbox__next" data-act="lb-next" aria-label="${esc(t.next)}">${icon('chevron-right')}</button>` +
      `</div></div>`
    );
  }

  /* ---------- Mounting & interactions ---------- */
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setLock(st, locked) {
    const target = st.scroller || document.documentElement;
    target.classList.toggle('inv-scroll-locked', !!locked);
    const inv = st.root.querySelector('.inv');
    if (inv) inv.classList.toggle('is-locked', !!locked);
  }

  function scrollToEl(st, el) {
    if (!el) return;
    const behavior = reduceMotion() ? 'auto' : 'smooth';
    if (st.scroller) st.scroller.scrollTo({ top: el.offsetTop, behavior });
    else el.scrollIntoView({ behavior, block: 'start' });
  }

  /** Reveal sections as they scroll into view (scroll + rect check, works inside scaled frames). */
  function spy(st, box) {
    const secs = st.root.querySelectorAll('.inv-sec');
    const line = box.top + (box.bottom - box.top) * 0.4;
    let cur = 'cover';
    secs.forEach((el) => {
      if (el.getBoundingClientRect().top <= line) cur = el.dataset.sec;
    });
    const key = NAV_FOR[cur] || 'home';
    st.root.querySelectorAll('.inv-nav__btn:not(.inv-nav__music)').forEach((b) => {
      if (b.dataset.nav === key) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }
  function reveal(st) {
    const box = st.scroller ? st.scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    spy(st, box);
    const els = st.root.querySelectorAll('.inv-anim:not(.is-in)');
    if (!els.length) return;
    const limit = box.bottom - (box.bottom - box.top) * 0.06;
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < limit && r.bottom > box.top) {
        el.classList.add('is-in');
        st.seen.add(el.dataset.sec);
      }
    });
  }

  function observe(st) {
    if (reduceMotion()) {
      st.root.querySelectorAll('.inv-anim:not(.is-in)').forEach((el) => {
        el.classList.add('is-in');
        st.seen.add(el.dataset.sec);
      });
      return;
    }
    const target = st.scroller || window;
    if (st.scrollTarget !== target) {
      if (st.scrollTarget && st.onScroll) st.scrollTarget.removeEventListener('scroll', st.onScroll);
      let frame = 0;
      st.onScroll = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          reveal(st);
        });
      };
      target.addEventListener('scroll', st.onScroll, { passive: true });
      if (!st.scroller) window.addEventListener('resize', st.onScroll, { passive: true });
      st.scrollTarget = target;
    }
    requestAnimationFrame(() => reveal(st));
  }

  function openInvitation(st, { scroll = true } = {}) {
    st.opened = true;
    setLock(st, false);
    const m = st.project.music;
    if (m && m.enabled && Music.state !== 'playing') Music.play(st.project);
    if (!scroll) return;
    const next = st.root.querySelector('.inv-player, .inv-sec:not(.inv-cover)');
    requestAnimationFrame(() => scrollToEl(st, next));
  }
  /**
   * Play the letter opening: seal breaks, flap lifts, the cover slides out of the
   * pocket, then the envelope drops away while the cover grows to its real place.
   * Returns the length in ms (0 when this gate has no envelope).
   */
  function openEnvelope(gate, inv) {
    const env = gate.querySelector('.inv-env');
    const cover = inv && inv.querySelector('.inv-cover');
    if (!env || !cover) return 0;
    const q = (s) => env.querySelector(s);
    const letter = q('.inv-letter');
    const flap = q('.inv-env__flap');
    const W = env.offsetWidth;
    const H = env.offsetHeight;
    const gateH = gate.offsetHeight;
    const top = env.offsetTop;

    // The letter is the invitation's own cover
    const page = cover.cloneNode(true);
    page.removeAttribute('id');
    page.removeAttribute('data-sec');
    page.inert = true;
    page.classList.remove('inv-anim');
    page.classList.add('is-in');
    letter.appendChild(page);

    // Where the real cover sits, in the envelope's coordinates (previews may be scaled)
    const g = gate.getBoundingClientRect();
    const c = cover.getBoundingClientRect();
    const k = g.width / gate.offsetWidth || 1;
    const fx = (c.left - g.left) / k - env.offsetLeft;
    const fy = (c.top - g.top) / k - top;
    const Lw = cover.offsetWidth;
    const Lh = gateH;
    letter.style.width = Lw + 'px';
    letter.style.height = Lh + 'px';
    const s = (W * 0.9) / Lw;
    const x0 = W * 0.05;
    const y0 = H * 0.07;
    // Rise as far as the screen allows, keeping the foot of the letter in the pocket
    const y1 = y0 - Math.max(H * 0.3, Math.min(Lh * s - H * 0.2, top + y0 - 24));
    const at = (x, y, z) => `translate(${x}px, ${y}px) scale(${z})`;
    const drop = gateH - top + H;

    const T = { flap: 350, flapDur: 900, rise: 1150, riseDur: 1300, grow: 2650, growDur: 1250 };
    const run = (el, frames, delay, duration, easing) => el.animate(frames, { delay, duration, easing, fill: 'both' });

    gate.querySelectorAll('.inv-env__head, .inv-env__foot').forEach((el) => run(el, [{ opacity: 1 }, { opacity: 0 }], 0, 500, 'ease-out'));
    run(q('.inv-env__seal'), [
      { transform: 'scale(1)', opacity: 1 },
      { transform: 'scale(0.92)', opacity: 1, offset: 0.35 },
      { transform: 'scale(1.35)', opacity: 0 },
    ], 0, 520, 'ease-in-out');
    run(flap, [{ transform: 'perspective(1100px) rotateX(0deg)' }, { transform: 'perspective(1100px) rotateX(180deg)' }], T.flap, T.flapDur, 'cubic-bezier(0.45, 0, 0.55, 1)');
    // Edge-on: show the lining and tuck the flap behind the letter
    setTimeout(() => flap.classList.add('is-flipped'), T.flap + T.flapDur / 2);

    run(letter, [{ transform: at(x0, y0, s) }, { transform: at(x0, y1, s) }], T.rise, T.riseDur, 'cubic-bezier(0.4, 0, 0.2, 1)');
    const ease = 'cubic-bezier(0.6, 0, 0.2, 1)';
    const grow = letter.animate([{ transform: at(x0, y1, s) }, { transform: at(fx, fy, 1) }], { delay: T.grow, duration: T.growDur, easing: ease, fill: 'forwards' });
    grow.onfinish = () => letter.classList.add('is-flat');
    env.querySelectorAll('.inv-env__part').forEach((el) => run(el, [{ translate: '0 0' }, { translate: `0 ${drop}px` }], T.grow, T.growDur, ease));
    // The pocket's bottom edge hides the rest of the letter, and falls with the envelope
    run(q('.inv-env__clip'), [{ clipPath: 'inset(-4000px -4000px 0px -4000px)' }, { clipPath: `inset(-4000px -4000px ${-drop}px -4000px)` }], T.grow, T.growDur, ease);

    const end = T.grow + T.growDur;
    run(gate, [{ opacity: 1 }, { opacity: 0 }], end + 50, 300, 'linear');
    return end + 380;
  }
  /**
   * Opening sequence: (1) refined opening animation, (2) music starts on this
   * tap (autoplay-safe), (3) the cover is revealed, (4) a slow glide into the
   * announcement, (5) navigation appears.
   */
  function openGate(st) {
    const gate = st.root.querySelector('.inv-gate');
    if (!gate || gate.classList.contains('is-open')) return;
    const quick = reduceMotion() || (st.project.theme.motion && st.project.theme.motion.enabled === false);
    gate.classList.add('is-open');
    const m = st.project.music;
    if (m && m.enabled && Music.state !== 'playing') Music.play(st.project);
    st.opened = true;
    const inv = st.root.querySelector('.inv');
    let wait = 1700;
    const letter = !quick && gate.animate ? openEnvelope(gate, inv) : 0;
    if (letter) wait = letter;
    else if (inv) inv.classList.add('is-opening');
    setTimeout(() => {
      gate.remove();
      setLock(st, false);
      if (inv) inv.classList.remove('is-opening');
    }, quick ? 0 : wait);
    setTimeout(() => {
      const scroller = st.scroller || document.scrollingElement;
      if (scroller && scroller.scrollTop > 40) return;
      scrollToEl(st, st.root.querySelector('.inv-player, .inv-sec:not(.inv-cover)'));
    }, quick ? 50 : wait + 1600);
  }

  /* ---------- Slideshow gallery ---------- */
  function startShows(st) {
    clearInterval(st.showTimer);
    const show = st.root.querySelector('[data-show]');
    if (!show) return;
    const go = (i) => {
      const slides = show.querySelectorAll('.inv-show__slide');
      const dots = show.querySelectorAll('.inv-show__dot');
      if (!slides.length) return;
      st.showIndex = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('is-active', k === st.showIndex));
      dots.forEach((d, k) => d.classList.toggle('is-active', k === st.showIndex));
    };
    st.showGo = go;
    go(st.showIndex || 0);
    if (!reduceMotion()) st.showTimer = setInterval(() => show.isConnected && go(st.showIndex + 1), 4800);
  }

  /* ---------- Particle effects (falling petals, gold sparkles) ---------- */
  function startFx(st) {
    const canvas = st.root.querySelector('.inv-fx');
    if (!canvas) return;
    if (reduceMotion() || !canvas.getContext) return canvas.remove();
    const kind = st.project.theme.effect;
    const tpl = SK.Templates.get(st.project.templateId);
    const pal = (SK.Art && SK.Art.PAL[tpl.sprig]) || null;
    const colors =
      kind === 'stars'
        ? ['#fff6dc', '#f1dfae', '#ffffff']
        : kind === 'petals'
        ? pal ? [pal.light, pal.mid, pal.deep] : ['#f6cfc8', '#eab2aa', '#f9e1dc']
        : ['#f6e3a6', '#fff4cf', '#d9b46a'];
    const ctx = canvas.getContext('2d');
    const count = kind === 'petals' ? 11 : kind === 'stars' ? 26 : 14;
    if (!st.fx || st.fx.kind !== kind) {
      const R = Math.random;
      st.fx = {
        kind,
        parts: Array.from({ length: count }, () => ({
          x: R(), y: R() * 1.1 - 0.1, s: 0.6 + R() * 0.8, vy: 0.018 + R() * 0.03, sw: 0.6 + R() * 1.2,
          ph: R() * 6.28, rot: R() * 6.28, vr: (R() - 0.5) * 1.6, flip: R() * 6.28, vf: 1 + R() * 2, c: Math.floor(R() * 3),
        })),
      };
    }
    const parts = st.fx.parts;
    let last = performance.now();
    let W = 0;
    let H = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const frame = (now) => {
      if (!canvas.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw !== W || ch !== H) {
        W = cw;
        H = ch;
        canvas.width = Math.max(1, W * dpr);
        canvas.height = Math.max(1, H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const t = now / 1000;
      parts.forEach((p) => {
        p.y += kind === 'stars' ? 0 : p.vy * dt * (kind === 'petals' ? 3.2 : 0.8);
        p.rot += p.vr * dt;
        p.flip += p.vf * dt;
        if (p.y > 1.08) {
          p.y = -0.06;
          p.x = Math.random();
        }
        const x = (p.x + Math.sin(t * p.sw + p.ph) * 0.03) * W;
        const y = p.y * H;
        ctx.save();
        ctx.translate(x, y);
        if (kind === 'petals') {
          ctx.rotate(p.rot);
          ctx.scale(1, 0.35 + Math.abs(Math.cos(p.flip)) * 0.65);
          const r = 7 * p.s;
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = colors[p.c];
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.8, r * 0.7, 0, r);
          ctx.bezierCurveTo(-r * 0.8, r * 0.7, -r * 0.9, -r * 0.6, 0, -r);
          ctx.fill();
        } else if (kind === 'stars') {
          ctx.globalAlpha = 0.15 + 0.55 * Math.abs(Math.sin(t * p.sw * 0.6 + p.ph));
          ctx.fillStyle = colors[p.c];
          ctx.beginPath();
          ctx.arc(0, 0, 0.6 + p.s * 0.9, 0, 6.283);
          ctx.fill();
        } else {
          const a = 0.12 + 0.45 * Math.abs(Math.sin(t * p.sw * 0.9 + p.ph));
          const r = 2.2 * p.s;
          ctx.globalAlpha = a;
          ctx.fillStyle = colors[p.c];
          ctx.beginPath();
          ctx.moveTo(0, -r * 2);
          ctx.quadraticCurveTo(0, 0, r * 2, 0);
          ctx.quadraticCurveTo(0, 0, 0, r * 2);
          ctx.quadraticCurveTo(0, 0, -r * 2, 0);
          ctx.quadraticCurveTo(0, 0, 0, -r * 2);
          ctx.fill();
          ctx.globalAlpha = a * 0.35;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.4, 0, 6.283);
          ctx.fill();
        }
        ctx.restore();
      });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function formMsg(form, text, kind) {
    const el = form.querySelector('.inv-form__msg');
    el.textContent = text;
    el.className = 'inv-form__msg' + (kind ? ' is-' + kind : '');
  }

  async function handleForm(st, form) {
    const t = STR[st.project.language === 'en' ? 'en' : 'ms'];
    const data = new FormData(form);
    const kind = form.dataset.form;
    const name = clean(data.get('name'), kind === 'rsvp' ? 80 : 60);
    if (!name) {
      formMsg(form, t.needName, 'error');
      form.querySelector('[name="name"]').focus();
      return;
    }
    let entry;
    if (kind === 'rsvp') {
      const attending = data.get('attend') === 'yes';
      const max = Math.max(1, parseInt(st.project.content.rsvp.maxGuests, 10) || 1);
      entry = {
        name,
        attending,
        guests: attending ? Math.min(max, Math.max(1, parseInt(data.get('pax'), 10) || 1)) : 0,
        phone: clean(data.get('phone'), 20).replace(/[^\d+\s()-]/g, ''),
        message: clean(data.get('message'), 500),
      };
    } else {
      const message = clean(data.get('message'), 400);
      if (message.length < 2) {
        formMsg(form, t.needMsg, 'error');
        form.querySelector('[name="message"]').focus();
        return;
      }
      entry = { name, message, status: 'pending' };
    }
    const resetForm = () => {
      form.reset();
      const pax = form.querySelector('[data-pax]');
      if (pax) pax.hidden = false;
    };
    if (st.opts.mode !== 'public') {
      formMsg(form, t.previewOnly, 'info');
      resetForm();
      return;
    }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.classList.add('is-loading');
    let rec = null;
    try {
      rec = SK.Repo ? await SK.Repo.addEntry(kind === 'rsvp' ? 'rsvp' : 'wishes', st.project.id, entry) : SK.Storage.addEntry(kind === 'rsvp' ? 'rsvp' : 'wishes', st.project.id, entry);
    } catch (e) {
      rec = null;
    }
    btn.disabled = false;
    btn.classList.remove('is-loading');
    if (rec) {
      formMsg(form, kind === 'rsvp' ? t.rsvpThanks : t.wishThanks, 'success');
      resetForm();
    } else {
      formMsg(form, t.saveFail, 'error');
    }
  }

  function lightbox(st, i) {
    const lb = st.root.querySelector('.inv-lightbox');
    const list = st.gallery || [];
    if (!lb || !list.length) return;
    st.lbIndex = (i + list.length) % list.length;
    lb.querySelector('img').src = list[st.lbIndex];
    if (lb.hidden) {
      lb.hidden = false;
      st.lbReturn = document.activeElement;
      lb.querySelector('.inv-lightbox__close').focus();
    }
  }
  function closeLightbox(st) {
    const lb = st.root.querySelector('.inv-lightbox');
    if (!lb || lb.hidden) return;
    lb.hidden = true;
    if (st.lbReturn && st.lbReturn.focus) st.lbReturn.focus();
  }

  function bind(st) {
    const root = st.root;
    root.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-act]');
      const nav = e.target.closest('[data-nav]');
      if (a) {
        const act = a.dataset.act;
        if (act === 'open') return openInvitation(st);
        if (act === 'gate') return openGate(st);
        if (act === 'ics') {
          const ok = SK.util.download(SK.util.slugify(st.project.name || 'majlis') + '.ics', icsText(st.project), 'text/calendar');
          if (!ok && SK.UI) SK.UI.toast('Calendar file could not be downloaded here.', { type: 'error' });
          return;
        }
        if (act === 'lightbox') {
          if (st.opts.mode === 'editor') {
            if (st.opts.onSelect) st.opts.onSelect('gallery');
            return;
          }
          return lightbox(st, +a.dataset.i);
        }
        if (act === 'show-go') {
          clearInterval(st.showTimer);
          return st.showGo && st.showGo(+a.dataset.i);
        }
        if (act === 'lb-close') return closeLightbox(st);
        if (act === 'lb-prev') return lightbox(st, st.lbIndex - 1);
        if (act === 'lb-next') return lightbox(st, st.lbIndex + 1);
        return;
      }
      if (nav) {
        const k = nav.dataset.nav;
        if (k === 'music') return Music.toggle(st.project);
        const target = k === 'home' ? st.root.querySelector('.inv-cover') : st.root.querySelector(`[data-sec="${k}"]`);
        if (st.opts.mode !== 'editor' && !st.opened && k !== 'home') openInvitation(st);
        return scrollToEl(st, target);
      }
      if (st.opts.mode === 'editor' && st.opts.onSelect) {
        const sec = e.target.closest('[data-sec]');
        if (sec && !e.target.closest('input, textarea, select, button, a, label')) st.opts.onSelect(sec.dataset.sec);
      }
    });
    root.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-form]');
      if (!form) return;
      e.preventDefault();
      handleForm(st, form);
    });
    root.addEventListener('change', (e) => {
      if (e.target.name !== 'attend') return;
      const pax = e.target.form && e.target.form.querySelector('[data-pax]');
      if (pax) pax.hidden = e.target.value !== 'yes';
    });
    root.addEventListener('keydown', (e) => {
      const lb = st.root.querySelector('.inv-lightbox');
      if (!lb || lb.hidden) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeLightbox(st);
      } else if (e.key === 'ArrowLeft') lightbox(st, st.lbIndex - 1);
      else if (e.key === 'ArrowRight') lightbox(st, st.lbIndex + 1);
    });
  }

  /**
   * Render into `root` and wire up interactions.
   * opts.scrollRoot: the scrolling element (null → the window).
   */
  function mount(root, project, opts = {}) {
    const st = root.__skInv || (root.__skInv = { root, seen: new Set(), opened: false, bound: false, scrollTarget: null, onScroll: null });
    if (opts.reset) {
      st.seen = new Set();
      st.opened = false;
    }
    // Packages: features outside the invitation's package never render.
    if (SK.Plans && SK.Plans.enforce) project = SK.Plans.enforce(project);
    st.project = project;
    st.opts = opts;
    // Warm up a YouTube or SoundCloud song so it starts promptly when the guest opens the card.
    if (opts.mode !== 'editor' && project.music && project.music.enabled && project.music.source === 'youtube') {
      const cfg = ytConfig(project.music);
      if (cfg) ytPrepare(cfg).catch(() => {});
    }
    if (opts.mode !== 'editor' && project.music && project.music.enabled && project.music.source === 'soundcloud') {
      const cfg = scConfig(project.music);
      if (cfg) scPrepare(cfg).catch(() => {});
    }
    st.scroller = opts.scrollRoot === undefined ? root : opts.scrollRoot;
    const keep = st.scroller ? st.scroller.scrollTop : null;
    root.innerHTML = render(project, opts, st);
    cleanLogoImgs(root);
    if (st.scroller && keep != null) st.scroller.scrollTop = keep;
    setLock(st, opts.mode !== 'editor' && !st.opened);
    if (!st.bound) {
      bind(st);
      st.bound = true;
    }
    observe(st);
    startFx(st);
    startShows(st);
    SK.util.icons();
    tickCountdowns();
    startTicker();
    syncMusicUI();
    return st;
  }

  /** Mark a section as unseen so its entrance animation plays again. */
  function replay(root, sectionId) {
    const st = root.__skInv;
    if (!st) return;
    st.seen.delete(sectionId);
    const el = root.querySelector(`[data-sec="${sectionId}"]`);
    if (!el || !el.classList.contains('inv-anim')) return;
    el.classList.remove('is-in');
    void el.offsetWidth;
    requestAnimationFrame(() => {
      el.classList.add('is-in');
      st.seen.add(sectionId);
    });
  }

  function scrollTo(root, sectionId) {
    const st = root.__skInv;
    if (!st) return;
    scrollToEl(st, root.querySelector(`[data-sec="${sectionId}"]`));
  }

  /* ---------- Countdown ---------- */
  let ticker = null;
  function tickCountdowns() {
    document.querySelectorAll('[data-countdown]').forEach((el) => {
      const target = Date.parse(el.dataset.countdown);
      if (isNaN(target)) return;
      const diff = Math.max(0, target - Date.now());
      const v = { d: Math.floor(diff / 864e5), h: Math.floor(diff / 36e5) % 24, m: Math.floor(diff / 6e4) % 60, s: Math.floor(diff / 1e3) % 60 };
      el.querySelectorAll('[data-u]').forEach((n) => {
        const val = String(v[n.dataset.u]).padStart(2, '0');
        if (n.textContent !== val) n.textContent = val;
      });
      const done = el.nextElementSibling;
      el.hidden = diff === 0;
      if (done && done.classList.contains('inv-cd__done')) done.hidden = diff !== 0;
    });
  }
  function startTicker() {
    if (!ticker) ticker = setInterval(tickCountdowns, 1000);
  }

  /* ---------- Background music ----------
     One player for the whole page, so only one track (or preview) plays at a
     time. Tracks come from SK.MusicLibrary (js/music.js) or the couple's
     upload. Starts only after a tap (browser autoplay rules), fades in/out,
     loops, and keeps playing while guests scroll between sections. */
  const listeners = new Set();
  function fadeTo(audio, target, ms, done) {
    clearInterval(audio.__fade);
    const start = audio.volume;
    const t0 = performance.now();
    audio.__fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      audio.volume = Math.max(0, Math.min(1, start + (target - start) * k));
      if (k >= 1) {
        clearInterval(audio.__fade);
        if (done) done();
      }
    }, 40);
  }
  function sourceUrl(m) {
    if (!m) return null;
    if (m.source === 'upload') return asset(m.assetId);
    if (m.source === 'audiocom') return null;
    const tr = SK.MusicLibrary && SK.MusicLibrary.find(m.trackId);
    return tr && tr.src ? tr.src : null;
  }
  /* ---------- YouTube as a music source ----------
     A small off-screen YouTube player wrapped to behave like an <audio>
     element, so fades, looping, pause and volume reuse the code below.
     Plays only the part between the couple's start and end times. */
  function ytConfig(m) {
    const id = SK.util.youtubeId(m && m.youtubeUrl);
    if (!id) return null;
    const start = SK.util.parseClock(m.ytStart) || 0;
    const endRaw = SK.util.parseClock(m.ytEnd) || 0;
    return { id, start, end: endRaw > start ? endRaw : 0 };
  }
  let ytApiP = null;
  function ytApi() {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (!ytApiP) {
      ytApiP = new Promise((resolve, reject) => {
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (prev) prev();
          resolve(window.YT);
        };
        const sc = document.createElement('script');
        sc.src = 'https://www.youtube.com/iframe_api';
        sc.onerror = () => {
          ytApiP = null;
          reject(new Error('YouTube unavailable'));
        };
        document.head.appendChild(sc);
      });
    }
    return ytApiP;
  }
  const YTP = { key: '', ready: null, media: null, host: null };
  /** Create (or reuse) the hidden player for this video; resolves when it can play. */
  function ytPrepare(cfg) {
    if (YTP.key === cfg.id && YTP.ready) return YTP.ready;
    if (YTP.host) YTP.host.remove();
    YTP.key = cfg.id;
    const host = document.createElement('div');
    host.className = 'inv-yt';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:0;bottom:0;width:200px;height:200px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden';
    const slot = document.createElement('div');
    host.appendChild(slot);
    document.body.appendChild(host);
    YTP.host = host;
    YTP.ready = ytApi()
      .then(
        (YT) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('YouTube player timed out')), 12000);
            // eslint-disable-next-line no-new
            new YT.Player(slot, {
              width: 200,
              height: 200,
              videoId: cfg.id,
              playerVars: { start: cfg.start, controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3 },
              events: {
                onReady: (e) => {
                  clearTimeout(timer);
                  resolve(e.target);
                },
                onError: () => {
                  clearTimeout(timer);
                  reject(new Error('This YouTube video can’t be played here'));
                },
                onStateChange: (e) => {
                  if (e.data === 0 && YTP.media) YTP.media._ended();
                },
              },
            });
          })
      )
      .catch((e) => {
        YTP.key = '';
        YTP.ready = null;
        throw e;
      });
    return YTP.ready;
  }
  /** <audio>-like wrapper around a YouTube player, limited to [start, end]. */
  function ytMedia(player, cfg) {
    const { start, end } = cfg;
    let vol = 1;
    let watch = null;
    const ended = [];
    const media = {
      loop: true,
      preload: 'auto',
      get volume() {
        return vol;
      },
      set volume(v) {
        vol = Math.max(0, Math.min(1, v));
        try {
          player.setVolume(Math.round(vol * 100));
        } catch (e) {
          /* player gone */
        }
      },
      get currentTime() {
        try {
          return Math.max(0, player.getCurrentTime() - start);
        } catch (e) {
          return 0;
        }
      },
      set currentTime(t) {
        player.seekTo(start + t, true);
      },
      get duration() {
        let d = 0;
        try {
          d = player.getDuration() || 0;
        } catch (e) {
          /* not loaded */
        }
        return Math.max(0, (end || d) - start);
      },
      play() {
        try {
          if (player.getCurrentTime() < start - 0.5 || (end && player.getCurrentTime() >= end)) player.seekTo(start, true);
          player.unMute();
          player.playVideo();
        } catch (e) {
          return Promise.reject(e);
        }
        clearInterval(watch);
        watch = setInterval(() => {
          if (end && player.getCurrentTime && player.getCurrentTime() >= end) media._ended();
        }, 250);
        return new Promise((resolve, reject) => {
          let n = 0;
          const iv = setInterval(() => {
            const st = player.getPlayerState();
            if (st === 1) {
              clearInterval(iv);
              resolve();
            } else if (++n > 50) {
              clearInterval(iv);
              reject(new Error('Playback was blocked'));
            }
          }, 100);
        });
      },
      pause() {
        clearInterval(watch);
        try {
          player.pauseVideo();
        } catch (e) {
          /* player gone */
        }
      },
      addEventListener(type, fn) {
        if (type === 'ended') ended.push(fn);
      },
      _ended() {
        if (media.loop) {
          player.seekTo(start, true);
          player.playVideo();
        } else {
          media.pause();
          ended.forEach((fn) => fn());
        }
      },
    };
    YTP.media = media;
    return media;
  }

  /* ---------- SoundCloud as a music source ----------
     The same idea with SoundCloud's official widget. The widget only reports
     its position through events, so the wrapper keeps the latest values. */
  function scConfig(m) {
    const url = SK.util.soundcloudUrl(m && m.soundcloudUrl);
    if (!url) return null;
    const start = SK.util.parseClock(m.ytStart) || 0;
    const endRaw = SK.util.parseClock(m.ytEnd) || 0;
    return { url, start, end: endRaw > start ? endRaw : 0 };
  }
  let scApiP = null;
  function scApi() {
    if (window.SC && window.SC.Widget) return Promise.resolve(window.SC);
    if (!scApiP) {
      scApiP = new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://w.soundcloud.com/player/api.js';
        sc.onload = () => resolve(window.SC);
        sc.onerror = () => {
          scApiP = null;
          reject(new Error('SoundCloud unavailable'));
        };
        document.head.appendChild(sc);
      });
    }
    return scApiP;
  }
  /** Short and private links → the track address the widget understands. */
  async function scResolve(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('https://soundcloud.com/oembed?format=json&url=' + encodeURIComponent(url), { signal: ctrl.signal });
      const src = /src="([^"]+)"/.exec((await res.json()).html || '');
      const track = src && new URL(src[1].replace(/&amp;/g, '&')).searchParams.get('url');
      return track || url;
    } catch (e) {
      return url;
    } finally {
      clearTimeout(timer);
    }
  }
  const SCP = { key: '', ready: null, host: null };
  function scPrepare(cfg) {
    if (SCP.key === cfg.url && SCP.ready) return SCP.ready;
    if (SCP.host) SCP.host.remove();
    SCP.key = cfg.url;
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:fixed;left:0;bottom:0;width:200px;height:200px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden';
    document.body.appendChild(host);
    SCP.host = host;
    const ready = Promise.all([scApi(), scResolve(cfg.url)])
      .then(
        ([SC, track]) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('SoundCloud player timed out')), 12000);
            const frame = document.createElement('iframe');
            frame.allow = 'autoplay; encrypted-media';
            frame.tabIndex = -1;
            frame.width = 200;
            frame.height = 200;
            frame.src =
              'https://w.soundcloud.com/player/?url=' + encodeURIComponent(track) +
              '&auto_play=false&hide_related=true&show_comments=false&show_user=false&show_reposts=false&visual=false';
            host.appendChild(frame);
            const w = SC.Widget(frame);
            w.bind(SC.Widget.Events.READY, () => {
              clearTimeout(timer);
              resolve(w);
            });
            w.bind(SC.Widget.Events.ERROR, () => {
              clearTimeout(timer);
              reject(new Error('This SoundCloud track can’t be played here'));
            });
          })
      )
      .catch((e) => {
        host.remove();
        if (SCP.host === host) {
          SCP.key = '';
          SCP.ready = null;
          SCP.host = null;
        }
        throw e;
      });
    SCP.ready = ready;
    return ready;
  }
  /** <audio>-like wrapper around a SoundCloud widget, limited to [start, end]. */
  function scMedia(w, cfg) {
    const { start, end } = cfg;
    const E = window.SC.Widget.Events;
    let vol = 1;
    let pos = start;
    let dur = 0;
    let seeking = null; // { to, until }: ignore stale positions while a jump settles
    let waiting = null; // pending play()
    const ended = [];
    const seek = (sec) => {
      seeking = { to: sec, until: performance.now() + 2500 };
      pos = sec;
      w.seekTo(sec * 1000);
    };
    // One wrapper at a time listens to the (reused) widget
    [E.PLAY_PROGRESS, E.FINISH].forEach((ev) => w.unbind(ev));
    w.getDuration((ms) => {
      dur = (ms || 0) / 1000;
    });
    const media = {
      loop: true,
      preload: 'auto',
      get volume() {
        return vol;
      },
      set volume(v) {
        vol = Math.max(0, Math.min(1, v));
        w.setVolume(Math.round(vol * 100));
      },
      get currentTime() {
        return Math.max(0, pos - start);
      },
      set currentTime(t) {
        seek(start + t);
      },
      get duration() {
        return Math.max(0, (end || dur) - start);
      },
      play() {
        w.setVolume(Math.round(vol * 100));
        w.play();
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            waiting = null;
            w.pause();
            reject(new Error('Playback was blocked'));
          }, 8000);
          waiting = () => {
            clearTimeout(timer);
            waiting = null;
            resolve();
          };
        });
      },
      pause() {
        w.pause();
      },
      addEventListener(type, fn) {
        if (type === 'ended') ended.push(fn);
      },
    };
    const finish = () => {
      if (media.loop) {
        seek(start);
        w.play();
      } else {
        w.pause();
        ended.forEach((fn) => fn());
      }
    };
    w.bind(E.PLAY_PROGRESS, (e) => {
      const t = (e.currentPosition || 0) / 1000;
      if (waiting && t > 0) waiting();
      if (seeking) {
        if (Math.abs(t - seeking.to) > 2 && performance.now() < seeking.until) return;
        seeking = null;
      }
      // The widget can only jump once it is playing
      if (t < start - 0.5) return seek(start);
      pos = t;
      if (end && t >= end) finish();
    });
    w.bind(E.FINISH, finish);
    return media;
  }

  const fadeMs = (sec, def) => Math.round(Math.min(10, Math.max(0.3, +sec || def)) * 1000);

  const Music = {
    state: 'stopped', // stopped | playing | paused
    current: null, // { key }
    _audio: null,
    _target: 0.6,
    _fade: true,
    /** Play a project's chosen music. */
    play(project) {
      const m = project && project.music;
      if (!m || !m.enabled) return Promise.resolve(false);
      if (m.source === 'youtube') {
        const cfg = ytConfig(m);
        if (!cfg) return Promise.resolve(false);
        return Music.playMedia(() => ytPrepare(cfg).then((pl) => ytMedia(pl, cfg)), {
          key: 'yt:' + cfg.id,
          volume: +m.volume || 0.6,
          loop: m.loop !== false,
          fade: m.fade !== false,
          fadeIn: fadeMs(m.fadeIn, 2),
          fadeOut: fadeMs(m.fadeOut, 3),
        });
      }
      if (m.source === 'soundcloud') {
        const cfg = scConfig(m);
        if (!cfg) return Promise.resolve(false);
        return Music.playMedia(() => scPrepare(cfg).then((w) => scMedia(w, cfg)), {
          key: 'sc:' + cfg.url,
          volume: +m.volume || 0.6,
          loop: m.loop !== false,
          fade: m.fade !== false,
          fadeIn: fadeMs(m.fadeIn, 2),
          fadeOut: fadeMs(m.fadeOut, 3),
        });
      }
      return Music.playUrl(sourceUrl(m), {
        key: m.source === 'upload' ? 'upload' : m.trackId,
        volume: +m.volume || 0.6,
        loop: m.loop !== false,
        fade: m.fade !== false,
        fadeIn: fadeMs(m.fadeIn, 2),
        fadeOut: fadeMs(m.fadeOut, 3),
      });
    },
    /** Low-level: play any URL (also used for previews in the studio). */
    async playUrl(url, opts = {}) {
      if (!url) {
        Music.stop(true);
        return false;
      }
      return Music.playMedia(() => new Audio(url), Object.assign({ key: url }, opts));
    },
    /** Play any <audio>-like media made by `make` (sync or async). */
    async playMedia(make, { key = '', volume = 0.6, loop = true, fade = true, fadeIn = 1800, fadeOut = 2500 } = {}) {
      Music.stop(true);
      const token = {};
      Music._token = token;
      let audio = null;
      try {
        audio = await make();
      } catch (e) {
        audio = null;
        Music.lastError = e && e.message;
      }
      if (Music._token !== token || !audio) return false;
      audio.loop = loop;
      audio.preload = 'auto';
      Music._target = Math.min(1, Math.max(0, volume));
      Music._fade = fade;
      Music._fadeIn = fadeIn;
      Music._fadeOut = fadeOut;
      audio.volume = fade ? 0 : Music._target;
      audio.addEventListener('ended', () => {
        if (Music._audio === audio) {
          Music.state = 'stopped';
          Music.current = null;
          emit();
        }
      });
      Music._audio = audio;
      Music.current = { key };
      try {
        await audio.play();
        if (Music._audio !== audio) return false;
        if (fade) fadeTo(audio, Music._target, fadeIn);
        Music.state = 'playing';
        Music._watchEnds(audio);
      } catch (e) {
        Music._audio = null;
        Music.current = null;
        Music.state = 'stopped';
      }
      emit();
      return Music.state === 'playing';
    },
    /** Fade out before the track ends, and back in when it loops to the start. */
    _watchEnds(audio) {
      clearInterval(Music._watch);
      let last = audio.currentTime || 0;
      let out = false;
      Music._watch = setInterval(() => {
        if (Music._audio !== audio) return clearInterval(Music._watch);
        const t = audio.currentTime || 0;
        const d = audio.duration;
        if (Music._fade && Music.state === 'playing') {
          if (t + 0.4 < last) {
            // Looped (or rewound): rise again
            out = false;
            fadeTo(audio, Music._target, Music._fadeIn);
          } else if (!out && isFinite(d) && d > 1) {
            const left = (d - t) * 1000;
            if (left <= Math.min(Music._fadeOut, (d * 1000) / 3)) {
              out = true;
              fadeTo(audio, 0, Math.max(150, left - 150));
            }
          }
        }
        last = t;
      }, 200);
    },
    pause() {
      if (Music.state !== 'playing' || !Music._audio) return;
      const a = Music._audio;
      if (Music._fade) fadeTo(a, 0, 500, () => a.pause());
      else a.pause();
      Music.state = 'paused';
      emit();
    },
    resume() {
      if (Music.state !== 'paused' || !Music._audio) return;
      const a = Music._audio;
      a.play().catch(() => {});
      if (Music._fade) fadeTo(a, Music._target, 900);
      else a.volume = Music._target;
      Music.state = 'playing';
      emit();
    },
    toggle(project) {
      if (Music.state === 'playing') Music.pause();
      else if (Music.state === 'paused') Music.resume();
      else Music.play(project);
    },
    stop(immediate = false) {
      Music._token = null;
      clearInterval(Music._watch);
      const a = Music._audio;
      if (a) {
        if (Music._fade && !immediate && Music.state === 'playing') fadeTo(a, 0, 500, () => a.pause());
        else {
          clearInterval(a.__fade);
          a.pause();
        }
      }
      Music._audio = null;
      const was = Music.state;
      Music.state = 'stopped';
      Music.current = null;
      if (was !== 'stopped') emit();
    },
    setVolume(v) {
      Music._target = v;
      if (Music._audio && Music.state === 'playing') Music._audio.volume = v;
    },
    progress() {
      const a = Music._audio;
      return a ? { time: a.currentTime || 0, duration: isFinite(a.duration) ? a.duration : 0 } : { time: 0, duration: 0 };
    },
    seek(ratio) {
      const a = Music._audio;
      if (a && isFinite(a.duration)) a.currentTime = a.duration * Math.min(1, Math.max(0, ratio));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  function emit() {
    syncMusicUI();
    listeners.forEach((fn) => {
      try {
        fn(Music.state);
      } catch (e) {
        /* ignore listener errors */
      }
    });
  }
  function syncMusicUI() {
    document.querySelectorAll('.inv-nav__music').forEach((b) => {
      const on = Music.state === 'playing';
      b.classList.toggle('is-playing', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  SK.Invitation = {
    knockOutWhite,
    render, mount, replay, scrollTo, STR, SAMPLE_WISHES,
    fmtDate, fmtTime, hijri, gcalUrl, icsText, sampleArt, couplePair, musicPlayable,
  };
  SK.Music = Music;
})();
