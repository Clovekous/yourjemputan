/* ==========================================================================
   YourJemputan — packages (pricing + feature access).

   Edit prices and features here; the home page and studio read this file.
   Payment is NOT handled in the browser: Phase 5 connects a payment
   provider and verifies payment on the server before publishing.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});

  const CURRENCIES = {
    BND: { code: 'BND', label: 'B$ BND', format: (n) => 'B$' + n },
  };
  const DEFAULT_CURRENCY = 'BND';

  /**
   * Payment is arranged on WhatsApp. Customers tap "Send to admin" and a
   * message with their design ID opens in WhatsApp; after payment the admin
   * activates the invitation in admin.html.
   * Set the admin number in international format, digits only (e.g. 6737123456).
   */
  const PAYMENT = {
    adminWhatsApp: '6738828552',
    businessName: 'YourJemputan',
  };

  /** soon: true → listed on the package but not built yet (shown with a "Soon" tag). */
  const FEATURES = [
    { id: 'calendar', label: 'Add to calendar' },
    { id: 'contacts', label: 'WhatsApp & call contacts' },
    { id: 'countdown', label: 'Countdown' },
    { id: 'navigation', label: 'Google Maps & Waze' },
    { id: 'song', label: 'Background music' },
    { id: 'effects', label: 'Animated effects' },
    { id: 'attendance', label: 'RSVP / attendance' },
    { id: 'wishes', label: 'Ucapan & doa (wishes)' },
    { id: 'gallery', label: 'Photo gallery' },
    { id: 'guestlist', label: 'Guest list & named links', soon: true },
    { id: 'moneygift', label: 'Money gift (bank QR)', soon: true },
    { id: 'wishlist', label: 'Gift wishlist', soon: true },
    { id: 'customlink', label: 'Custom link', soon: true },
  ];

  const PLANS = [
    {
      id: 'bronze',
      name: 'Bronze',
      price: { BND: 15 },
      blurb: 'The essentials for a simple, elegant invitation.',
      features: ['calendar', 'contacts', 'countdown', 'navigation', 'song'],
    },
    {
      id: 'silver',
      name: 'Silver',
      price: { BND: 20 },
      blurb: 'Collect RSVPs and wishes from every guest.',
      features: ['calendar', 'contacts', 'countdown', 'navigation', 'song', 'effects', 'attendance', 'wishes'],
    },
    {
      id: 'gold',
      name: 'Gold',
      price: { BND: 30 },
      blurb: 'Everything, including your photo gallery.',
      popular: true,
      features: FEATURES.map((f) => f.id),
    },
  ];

  function get(id) {
    return PLANS.find((p) => p.id === id) || null;
  }
  function has(planId, featureId) {
    const p = get(planId);
    return !p || p.features.includes(featureId);
  }
  function price(planId, currency = DEFAULT_CURRENCY) {
    const p = get(planId);
    const c = CURRENCIES[currency] || CURRENCIES[DEFAULT_CURRENCY];
    return p ? c.format(p.price[c.code]) : '';
  }
  /** Sections that belong to a package feature (sections not listed are always included). */
  const SECTION_FEATURE = {
    rsvp: 'attendance',
    guestbook: 'wishes',
    gallery: 'gallery',
    countdown: 'countdown',
    contact: 'contacts',
    location: 'navigation',
  };
  const sectionFeature = (sectionId) => SECTION_FEATURE[sectionId] || null;
  /** Is this section part of the package? (true when no package is chosen yet.) */
  function sectionAllowed(planId, sectionId) {
    const f = sectionFeature(sectionId);
    return !f || has(planId, f);
  }
  /** The cheapest package that includes a feature. */
  function minPlanFor(featureId) {
    return PLANS.find((p) => p.features.includes(featureId)) || null;
  }
  function featureLabel(featureId) {
    const f = FEATURES.find((x) => x.id === featureId);
    return f ? f.label : featureId;
  }

  /** Show an invitation as the given package would: hide sections and effects it doesn't include. Mutates `project`. */
  function applyToProject(project, planId) {
    if (!get(planId)) return project;
    Object.keys(SECTION_FEATURE).forEach((sec) => {
      if (!sectionAllowed(planId, sec) && project.sections[sec]) project.sections[sec].visible = false;
    });
    if (!has(planId, 'song') && project.music) project.music.enabled = false;
    if (!has(planId, 'calendar') && project.content && project.content.countdown) project.content.countdown.showCalendar = false;
    if (!has(planId, 'effects')) {
      Object.values(project.sections).forEach((s) => s.style && (s.style.animation = 'none'));
      project.theme.effect = 'none';
      project.theme.opening = 'none';
      project.theme.motion = Object.assign({}, project.theme.motion, { enabled: false });
    }
    return project;
  }

  /** A copy of the project limited to its own package (the original is untouched). */
  function enforce(project) {
    const plan = project && get(project.plan);
    if (!plan || FEATURES.every((f) => plan.features.includes(f.id))) return project;
    return applyToProject(SK.util.clone(project), plan.id);
  }

  /** WhatsApp link that sends the design ID to the admin for payment. */
  function paymentLink(project, { username = '' } = {}) {
    const num = String(PAYMENT.adminWhatsApp || '').replace(/[^\d]/g, '');
    if (!num) return '';
    const plan = get(project.plan);
    const c = project.content || {};
    const couple = c.couple ? `${c.couple.brideNick || ''} & ${c.couple.groomNick || ''}` : project.name;
    const date = c.details && c.details.date ? c.details.date.split('-').reverse().join('/') : '-';
    const text = [
      `Assalamualaikum ${PAYMENT.businessName}, saya ingin mengaktifkan jemputan digital saya.`,
      ``,
      `Kod reka bentuk: ${project.code}`,
      username ? `Username: @${username}` : '',
      `Pakej: ${plan ? `${plan.name} (${price(plan.id)})` : 'Belum dipilih'}`,
      `Pasangan: ${couple}`,
      `Tarikh majlis: ${date}`,
    ]
      .filter((l, i) => l || i === 1)
      .join('\n');
    return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  }

  /** Apply site settings saved by an admin (Firestore settings/site). */
  function applySettings(s) {
    if (!s) return;
    const num = String(s.adminWhatsApp || '').replace(/[^\d]/g, '');
    if (num) PAYMENT.adminWhatsApp = num;
    if (s.businessName) PAYMENT.businessName = String(s.businessName).slice(0, 60);
  }

  SK.Plans = {
    CURRENCIES, DEFAULT_CURRENCY, FEATURES, PLANS, PAYMENT, SECTION_FEATURE,
    get, has, price, sectionFeature, sectionAllowed, minPlanFor, featureLabel, applyToProject, enforce, paymentLink, applySettings,
  };
})();
