/* ==========================================================================
   YourJemputan — invitation data model.

   One JSON shape for every invitation project. Content (what the couple
   writes) lives in `content`, presentation lives in `theme` + `sections`,
   and template designs live separately in templates.js — so any template
   can render any project.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const { uid, clone } = SK.util;

  const SCHEMA_VERSION = 1;
  /** Bumped when template designs change; older invitations adopt the new template colours & fonts once. */
  const DESIGN_VERSION = 3;

  /** Reorderable invitation sections (cover is always first). */
  const SECTION_ORDER = ['intro', 'couple', 'event', 'countdown', 'schedule', 'gallery', 'location', 'rsvp', 'guestbook', 'contact', 'closing'];

  const SECTIONS = {
    cover: { label: 'Cover page', icon: 'mail-open', fixed: true },
    intro: { label: 'Announcement', icon: 'scroll-text' },
    couple: { label: 'Couple', icon: 'heart' },
    event: { label: 'Event details', icon: 'calendar-heart' },
    countdown: { label: 'Countdown', icon: 'hourglass' },
    schedule: { label: 'Wedding schedule', icon: 'list-ordered' },
    gallery: { label: 'Photo gallery', icon: 'images' },
    location: { label: 'Location', icon: 'map-pin' },
    rsvp: { label: 'RSVP', icon: 'clipboard-check' },
    guestbook: { label: 'Guestbook', icon: 'message-square-heart' },
    contact: { label: 'Contact', icon: 'phone' },
    closing: { label: 'Closing message', icon: 'sparkles' },
  };

  const LIMITS = { gallery: 12, events: 5, schedule: 12, contacts: 5 };

  /* ---------- Wording that changes with the invitation language ---------- */
  const WORDING = {
    ms: {
      'details.title': 'Walimatul Urus',
      'cover.eyebrow': 'Walimatul Urus',
      'cover.buttonText': 'Buka Jemputan',
      'cover.guestLabel': 'Kepada tetamu yang dihormati',
      'intro.greeting': 'Assalamualaikum Warahmatullahi Wabarakatuh',
      'intro.wording':
        "Dengan penuh kesyukuran ke hadrat Ilahi, kami sekeluarga dengan segala hormatnya menjemput Dato' | Datin | Tuan | Puan | Encik | Cik serta seisi keluarga ke Majlis Perkahwinan puteri kesayangan kami",
      'intro.verse':
        'Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.',
      'intro.verseRef': 'Surah Ar-Rum, ayat 21',
      'couple.heading': 'Pasangan Mempelai',
      'events.heading': 'Butiran Majlis',
      'countdown.heading': 'Menghitung Hari',
      'countdown.note': 'Menanti detik bahagia bersama anda',
      'schedule.heading': 'Atur Cara Majlis',
      'gallery.heading': 'Galeri Kenangan',
      'location.heading': 'Lokasi Majlis',
      'rsvp.heading': 'Sahkan Kehadiran',
      'rsvp.note': 'Mohon sahkan kehadiran anda bagi memudahkan urusan persiapan majlis.',
      'guestbook.heading': 'Ucapan & Doa',
      'guestbook.note': 'Titipkan ucapan dan doa restu buat pasangan mempelai.',
      'contact.heading': 'Hubungi Kami',
      'closing.heading': 'Terima Kasih',
      'closing.message':
        "Kehadiran serta doa restu Dato' | Datin | Tuan | Puan | Encik | Cik amatlah kami hargai dan didahului dengan ucapan terima kasih.",
      'closing.doa':
        'Ya Allah, berkatilah majlis ini, kurniakanlah kebahagiaan kepada kedua-dua mempelai dan jadikanlah mereka pasangan yang sakinah, mawaddah wa rahmah.',
      'closing.signoff': 'Ikhlas daripada,\nKeluarga Haji Ismail & Hajah Siti Rohani',
    },
    en: {
      'details.title': 'The Wedding Reception',
      'cover.eyebrow': 'The Wedding of',
      'cover.buttonText': 'Open Invitation',
      'cover.guestLabel': 'Dear honoured guest',
      'intro.greeting': 'Assalamualaikum Warahmatullahi Wabarakatuh',
      'intro.wording':
        'With gratitude to Allah SWT, our family cordially invites you and your family to the wedding reception of our beloved daughter',
      'intro.verse':
        'And among His signs is that He created for you spouses from among yourselves so that you may find tranquillity in them, and He placed between you affection and mercy.',
      'intro.verseRef': 'Surah Ar-Rum, verse 21',
      'couple.heading': 'The Bride & Groom',
      'events.heading': 'Wedding Details',
      'countdown.heading': 'Counting the Days',
      'countdown.note': 'We can’t wait to celebrate with you',
      'schedule.heading': 'Programme',
      'gallery.heading': 'Our Moments',
      'location.heading': 'Venue',
      'rsvp.heading': 'Kindly Reply',
      'rsvp.note': 'Please let us know if you can join us so we can prepare for your arrival.',
      'guestbook.heading': 'Wishes & Prayers',
      'guestbook.note': 'Leave a message and a prayer for the newlyweds.',
      'contact.heading': 'Contact Us',
      'closing.heading': 'Thank You',
      'closing.message': 'Your presence and prayers mean the world to us. Thank you for celebrating this day with our family.',
      'closing.doa':
        'May Allah bless this union, grant the couple lasting happiness, and make theirs a marriage of sakinah, mawaddah and rahmah.',
      'closing.signoff': 'With love,\nThe family of Haji Ismail & Hajah Siti Rohani',
    },
  };

  const EVENT_TITLES = {
    ms: { akad: 'Majlis Akad Nikah', bersanding: 'Majlis Bersanding', menantu: 'Majlis Menyambut Menantu' },
    en: { akad: 'Akad Nikah (Solemnisation)', bersanding: 'Majlis Bersanding (Reception)', menantu: "Groom's Family Reception" },
  };

  /* ---------- Sample content: a Malay Muslim wedding in Brunei ---------- */
  function sampleContent(lang = 'ms') {
    const w = WORDING[lang] || WORDING.ms;
    const ev = EVENT_TITLES[lang] || EVENT_TITLES.ms;
    const ms = lang === 'ms';
    return {
      details: {
        title: w['details.title'],
        date: '2027-03-20',
        time: '11:00',
        endTime: '16:00',
        timezone: 'Asia/Brunei',
        hashtag: '#SarahAdamBersatu',
        dressCode: ms ? 'Sedondon pastel — krim, sage & dusty pink' : 'Pastel tones — cream, sage & dusty pink',
        showHijri: true,
      },
      cover: {
        eyebrow: w['cover.eyebrow'],
        buttonText: w['cover.buttonText'],
        guestLabel: w['cover.guestLabel'],
        showDate: true,
        imageId: null,
        logoId: null,
        logoScale: 1,
      },
      intro: {
        showBismillah: true,
        greeting: w['intro.greeting'],
        hosts: 'Haji Ismail bin Haji Osman\n&\nHajah Siti Rohani binti Abdullah',
        hostsAlign: '', // '' follows the section; left | center | right | justify
        hostsSize: 1,
        hostsFont: '', // '' = the design's heading font
        wording: w['intro.wording'],
        showVerse: true,
        verse: w['intro.verse'],
        verseRef: w['intro.verseRef'],
      },
      couple: {
        heading: w['couple.heading'],
        nameOrder: 'bride-first',
        brideName: 'Nur Sarah Aqilah binti Haji Ismail',
        brideNick: 'Sarah',
        brideFather: 'Haji Ismail bin Haji Osman',
        brideMother: 'Hajah Siti Rohani binti Abdullah',
        bridePhotoId: null,
        groomName: 'Muhammad Adam Haziq bin Abdul Rahman',
        groomNick: 'Adam',
        groomFather: 'Abdul Rahman bin Haji Yusof',
        groomMother: 'Noraini binti Haji Ahmad',
        groomPhotoId: null,
      },
      events: {
        heading: w['events.heading'],
        items: [
          {
            id: uid('ev'),
            title: ev.akad,
            date: '2027-03-19',
            start: '20:00',
            end: '22:00',
            venue: 'Masjid Al-Muhsinin',
            address: 'Kampung Seri Mentari, Bandar Seri Begawan',
            note: ms ? 'Selepas solat Isyak · Ahli keluarga terdekat' : 'After Isyak prayer · Close family',
            visible: true,
          },
          {
            id: uid('ev'),
            title: ev.bersanding,
            date: '2027-03-20',
            start: '11:00',
            end: '16:00',
            venue: 'Dewan Seri Kencana',
            address: 'Lot 18, Jalan Seri Mentari, Bandar Seri Begawan',
            note: ms ? 'Ketibaan pengantin: 12.30 tengah hari' : 'Arrival of the couple: 12.30 pm',
            visible: true,
          },
          {
            id: uid('ev'),
            title: ev.menantu,
            date: '2027-03-27',
            start: '11:00',
            end: '15:00',
            venue: ms ? 'Kediaman Pihak Lelaki' : "Groom's family residence",
            address: 'Simpang 42, Kampung Kiarong, Bandar Seri Begawan',
            note: '',
            visible: false,
          },
        ],
      },
      countdown: { heading: w['countdown.heading'], note: w['countdown.note'], showCalendar: true },
      schedule: {
        heading: w['schedule.heading'],
        items: ms
          ? [
              { id: uid('sc'), time: '11:00', title: 'Ketibaan tetamu & jamuan makan', desc: '' },
              { id: uid('sc'), time: '12:30', title: 'Ketibaan pengantin', desc: 'Diiringi paluan kompang' },
              { id: uid('sc'), time: '13:00', title: 'Istiadat bersanding & merenjis', desc: '' },
              { id: uid('sc'), time: '14:00', title: 'Sesi bergambar bersama keluarga', desc: '' },
              { id: uid('sc'), time: '16:00', title: 'Majlis bersurai', desc: '' },
            ]
          : [
              { id: uid('sc'), time: '11:00', title: 'Guests arrive · lunch is served', desc: '' },
              { id: uid('sc'), time: '12:30', title: 'Arrival of the couple', desc: 'Accompanied by kompang drums' },
              { id: uid('sc'), time: '13:00', title: 'Bersanding & merenjis ceremony', desc: '' },
              { id: uid('sc'), time: '14:00', title: 'Family photographs', desc: '' },
              { id: uid('sc'), time: '16:00', title: 'End of reception', desc: '' },
            ],
      },
      gallery: {
        heading: w['gallery.heading'],
        layout: 'editorial',
        photos: [1, 2, 3, 4, 5, 6].map((n) => ({ id: uid('ph'), sample: n, assetId: null })),
      },
      location: {
        heading: w['location.heading'],
        venue: 'Dewan Seri Kencana',
        address: 'Lot 18, Jalan Seri Mentari, Kampung Seri Mentari, Bandar Seri Begawan BE1318, Brunei Darussalam',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Bandar+Seri+Begawan',
        wazeUrl: 'https://waze.com/ul?q=Bandar%20Seri%20Begawan',
        note: ms ? 'Tempat letak kereta disediakan di hadapan dewan.' : 'Parking is available in front of the hall.',
      },
      rsvp: { heading: w['rsvp.heading'], note: w['rsvp.note'], deadline: '2027-03-06', maxGuests: 5 },
      guestbook: { heading: w['guestbook.heading'], note: w['guestbook.note'] },
      contact: {
        heading: w['contact.heading'],
        items: [
          { id: uid('ct'), name: 'Haji Ismail', role: ms ? 'Bapa pengantin perempuan' : "Bride's father", phone: '+673 712 0001' },
          { id: uid('ct'), name: 'Hajah Siti Rohani', role: ms ? 'Ibu pengantin perempuan' : "Bride's mother", phone: '+673 712 0002' },
          { id: uid('ct'), name: 'Hafiz', role: ms ? 'Abang pengantin' : "Bride's brother", phone: '+673 712 0003' },
        ],
      },
      closing: {
        heading: w['closing.heading'],
        message: w['closing.message'],
        doa: w['closing.doa'],
        signoff: w['closing.signoff'],
        showHashtag: true,
      },
    };
  }

  /** Replace language-dependent wording with defaults for `lang`, keeping names, dates and places. */
  function applyWording(project, lang) {
    const w = WORDING[lang];
    if (!w) return;
    Object.keys(w).forEach((key) => {
      const [group, field] = key.split('.');
      const target = group === 'events' ? project.content.events : project.content[group];
      if (target) target[field] = w[key];
    });
    const ev = EVENT_TITLES[lang];
    const types = ['akad', 'bersanding', 'menantu'];
    project.content.events.items.forEach((it, i) => {
      const known = types.find((t) => Object.values(EVENT_TITLES).some((set) => set[t] === it.title));
      if (known) it.title = ev[known];
      else if (i < 3 && !it.title) it.title = ev[types[i]];
    });
    project.language = lang;
  }

  /** Short, readable design ID for payment & admin lookup, e.g. YJ-7K3Q9P. */
  function designCode() {
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let out = '';
    const rnd = window.crypto && crypto.getRandomValues ? crypto.getRandomValues(new Uint32Array(6)) : Array.from({ length: 6 }, () => Math.random() * 1e9);
    for (let i = 0; i < 6; i++) out += abc[Math.floor(rnd[i]) % abc.length];
    return 'YJ-' + out;
  }

  function newProject(templateId = 'luxury-gold', lang = 'ms') {
    const tpl = SK.Templates.get(templateId);
    const now = Date.now();
    const content = sampleContent(lang);
    const p = {
      schemaVersion: SCHEMA_VERSION,
      designVersion: DESIGN_VERSION,
      id: uid('inv'),
      code: designCode(),
      name: 'Sarah & Adam',
      slug: 'sarah-dan-adam',
      templateId: tpl.id,
      plan: null,
      status: 'draft',
      language: lang,
      createdAt: now,
      updatedAt: now,
      publishedAt: null,
      published: null,
      theme: clone(tpl.theme),
      music: { enabled: false, source: 'library', trackId: null, assetId: null, youtubeUrl: '', soundcloudUrl: '', audiocomEmbed: '', ytStart: '', ytEnd: '', volume: 0.6, loop: true, fade: true, fadeIn: 2, fadeOut: 3 },
      order: SECTION_ORDER.slice(),
      sections: {},
      content,
    };
    ['cover', ...SECTION_ORDER].forEach((id) => {
      p.sections[id] = { visible: true, style: SK.Templates.defaultStyle(tpl.id, id) };
    });
    return p;
  }

  /** Bring older or partial projects up to the current shape. */
  function migrate(p) {
    if (!p || typeof p !== 'object') return p;
    const base = newProject(p.templateId || 'luxury-gold', p.language || 'ms');
    p.schemaVersion = SCHEMA_VERSION;
    if (!p.code) p.code = designCode();
    p.theme = Object.assign({}, base.theme, p.theme || {});
    if ((p.designVersion || 0) < DESIGN_VERSION) {
      // Template designs were refreshed: adopt the new palette & fonts, keep motion choices.
      const motion = p.theme.motion;
      p.theme = Object.assign(clone(base.theme), motion ? { motion } : {});
      p.designVersion = DESIGN_VERSION;
    }
    p.music = Object.assign({}, base.music, p.music || {});
    p.content = p.content || {};
    Object.keys(base.content).forEach((k) => {
      p.content[k] = Object.assign({}, base.content[k], p.content[k] || {});
    });
    p.sections = p.sections || {};
    ['cover', ...SECTION_ORDER].forEach((id) => {
      const s = p.sections[id] || {};
      p.sections[id] = { visible: s.visible !== false, style: Object.assign({}, base.sections[id].style, s.style || {}) };
    });
    const order = Array.isArray(p.order) ? p.order.filter((id) => SECTION_ORDER.includes(id)) : [];
    SECTION_ORDER.forEach((id) => {
      if (!order.includes(id)) order.push(id);
    });
    p.order = order;
    return p;
  }

  function collectAssetIds(p) {
    const ids = [];
    if (!p || !p.content) return ids;
    const c = p.content;
    [c.cover && c.cover.imageId, c.cover && c.cover.logoId, c.couple && c.couple.bridePhotoId, c.couple && c.couple.groomPhotoId, p.music && p.music.assetId].forEach(
      (x) => x && ids.push(x)
    );
    ((c.gallery && c.gallery.photos) || []).forEach((ph) => ph.assetId && ids.push(ph.assetId));
    Object.values(p.sections || {}).forEach((s) => s && s.style && s.style.bgImageId && ids.push(s.style.bgImageId));
    return ids;
  }

  /** Checks that must pass before publishing. Returns a list of { section, message }. */
  function publishIssues(p) {
    const c = p.content;
    const issues = [];
    const need = (val, section, message) => {
      if (!String(val || '').trim()) issues.push({ section, message });
    };
    need(c.couple.brideName, 'couple', "Bride's full name is missing.");
    need(c.couple.groomName, 'couple', "Groom's full name is missing.");
    need(c.couple.brideNick, 'couple', "Bride's nickname is missing (shown on the cover).");
    need(c.couple.groomNick, 'couple', "Groom's nickname is missing (shown on the cover).");
    need(c.details.date, 'details', 'Wedding date is missing.');
    need(c.details.time, 'details', 'Wedding start time is missing.');
    if (p.sections.location.visible) need(c.location.venue, 'location', 'Venue name is missing.');
    ['mapsUrl', 'wazeUrl'].forEach((k) => {
      if (c.location[k] && !SK.util.safeUrl(c.location[k]))
        issues.push({ section: 'location', message: (k === 'mapsUrl' ? 'Google Maps' : 'Waze') + ' link must start with https://' });
    });
    c.contact.items.forEach((it, i) => {
      if (it.phone && SK.Validate.phone(it.phone)) issues.push({ section: 'contact', message: `Contact ${i + 1} has an invalid phone number.` });
    });
    if (!p.order.some((id) => p.sections[id].visible)) issues.push({ section: 'cover', message: 'Show at least one section after the cover.' });
    return issues;
  }

  SK.Model = {
    SCHEMA_VERSION,
    SECTION_ORDER,
    SECTIONS,
    LIMITS,
    WORDING,
    EVENT_TITLES,
    newProject,
    designCode,
    sampleContent,
    applyWording,
    migrate,
    collectAssetIds,
    publishIssues,
  };
})();
