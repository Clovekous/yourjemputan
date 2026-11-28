/* ==========================================================================
   YourJemputan — template designs.

   A template is presentation only: default colours, fonts, section style,
   ornaments and a CSS class (see css/templates.css). It never stores
   wedding content, so switching templates keeps every word and photo.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const { clone } = SK.util;

  /* ---------- Fonts available in the studio (all loaded from Google Fonts) ---------- */
  const FONTS = [
    { name: 'Cormorant Garamond', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Playfair Display', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Lora', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Amiri', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Bodoni Moda', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'EB Garamond', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Libre Baskerville', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'DM Serif Display', fallback: 'Georgia, serif', kind: 'Serif' },
    { name: 'Cinzel', fallback: 'Georgia, serif', kind: 'Display' },
    { name: 'Marcellus', fallback: 'Georgia, serif', kind: 'Display' },
    { name: 'Italiana', fallback: 'Georgia, serif', kind: 'Display' },
    { name: 'Jost', fallback: 'system-ui, sans-serif', kind: 'Sans' },
    { name: 'Inter', fallback: 'system-ui, sans-serif', kind: 'Sans' },
    { name: 'Montserrat', fallback: 'system-ui, sans-serif', kind: 'Sans' },
    { name: 'Manrope', fallback: 'system-ui, sans-serif', kind: 'Sans' },
    { name: 'Great Vibes', fallback: 'cursive', kind: 'Script' },
    { name: 'Alex Brush', fallback: 'cursive', kind: 'Script' },
    { name: 'Parisienne', fallback: 'cursive', kind: 'Script' },
    { name: 'Pinyon Script', fallback: 'cursive', kind: 'Script' },
    { name: 'Allura', fallback: 'cursive', kind: 'Script' },
  ];
  function fontStack(name) {
    const f = FONTS.find((x) => x.name === name);
    return `'${(f ? f.name : name).replace(/'/g, '')}', ${f ? f.fallback : 'serif'}`;
  }

  /* ---------- Colour palettes offered as one-click presets ---------- */
  const PALETTES = [
    { name: 'Champagne', primary: '#9c7a45', accent: '#cdb38a', background: '#fbf8f2', surface: '#f3ece0', text: '#2c2620' },
    { name: 'Sage garden', primary: '#5f7a52', accent: '#cf948e', background: '#fbf8f1', surface: '#eef1e7', text: '#36402f' },
    { name: 'Dusty rose', primary: '#9b5961', accent: '#d2ab9d', background: '#fcf7f4', surface: '#f5e9e4', text: '#3f2a2c' },
    { name: 'Midnight gold', primary: '#d1ae6a', accent: '#9a8056', background: '#15120e', surface: '#201b15', text: '#efe6d4' },
    { name: 'Songket maroon', primary: '#7b1e2c', accent: '#c39233', background: '#fbf4e6', surface: '#f4e8d2', text: '#3a1b16' },
    { name: 'Emerald', primary: '#0f4a43', accent: '#b38b3c', background: '#f7f3e9', surface: '#ece6d6', text: '#1d2b28' },
    { name: 'Navy & silver', primary: '#1f2f4d', accent: '#8f9bb0', background: '#f6f7f9', surface: '#eaedf2', text: '#1b2333' },
    { name: 'Terracotta', primary: '#a34b27', accent: '#d6a47a', background: '#f6f0e8', surface: '#ece2d4', text: '#2a1d16' },
  ];

  /* ---------- Ornaments (inline SVG, coloured with currentColor / theme vars) ---------- */
  const svg = (vb, body, cls = '') =>
    `<svg class="${cls}" viewBox="${vb}" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;

  function blossom(cx, cy, r) {
    let s = '';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      s += `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${(r * 0.78).toFixed(1)}"/>`;
    }
    return `<g style="fill:var(--c-accent)" stroke="none" opacity=".9">${s}</g><circle cx="${cx}" cy="${cy}" r="${(r * 0.5).toFixed(1)}" style="fill:var(--c-bg)" stroke="none"/>`;
  }
  function leaf(x, y, rot, len = 11) {
    return `<ellipse cx="${x}" cy="${y}" rx="${len}" ry="${(len * 0.38).toFixed(1)}" transform="rotate(${rot} ${x} ${y})"/>`;
  }
  function rebung() {
    let s = '<path d="M0 17H160" stroke-width=".8"/>';
    for (let x = 4; x < 160; x += 14) {
      if (x > 66 && x < 90) continue;
      s += `<path d="M${x} 17L${x + 6} 7L${x + 12} 17" stroke-width=".9"/><path d="M${x + 3.5} 17L${x + 6} 12L${x + 8.5} 17Z" fill="currentColor" stroke="none"/>`;
    }
    s += '<path d="M80 1L88 10L80 19L72 10Z" stroke-width=".9"/><path d="M80 5.5L84 10L80 14.5L76 10Z" fill="currentColor" stroke="none"/>';
    return s;
  }
  function bunga() {
    let s = '';
    for (let i = 0; i < 4; i++) s += `<path transform="rotate(${i * 90} 22 22)" d="M22 4c5 6 5 12 0 18-5-6-5-12 0-18z"/>`;
    return s + '<circle cx="22" cy="22" r="2.6" fill="currentColor" stroke="none"/><path d="M22 44V60M44 22H60" stroke-width=".8"/>';
  }

  const ORN = {
    decoDivider: svg(
      '0 0 160 20',
      '<path d="M0 10H60M100 10H160" stroke-width=".8"/><path d="M80 1.5L88.5 10L80 18.5L71.5 10Z" stroke-width=".9"/><path d="M80 6L84 10L80 14L76 10Z" fill="currentColor" stroke="none"/><circle cx="66" cy="10" r="1.6" fill="currentColor" stroke="none"/><circle cx="94" cy="10" r="1.6" fill="currentColor" stroke="none"/>'
    ),
    decoCorner: svg(
      '0 0 60 60',
      '<path d="M1.5 58V1.5H58" stroke-width=".9"/><path d="M7 58V7H58" stroke-width=".7"/><path d="M13 34V13H34" stroke-width=".9"/><circle cx="13" cy="13" r="2.6" fill="currentColor" stroke="none"/>'
    ),
    hairline: svg('0 0 160 20', '<path d="M56 10H104" stroke-width=".8"/>'),
    floralCorner: svg(
      '0 0 140 140',
      '<path d="M2 138C26 112 46 84 62 56S96 14 134 6" stroke-width="1.1"/><path d="M40 92C30 70 34 52 44 40M78 34C92 40 108 40 122 30" stroke-width=".9"/>' +
        `<g fill="currentColor" stroke="none" opacity=".85">${leaf(24, 112, -52)}${leaf(36, 104, 20)}${leaf(46, 82, -64)}${leaf(56, 72, 8)}${leaf(36, 64, -95, 9)}${leaf(84, 30, -18)}${leaf(96, 38, 30, 9)}${leaf(110, 18, -10)}${leaf(118, 30, 24, 8)}</g>` +
        blossom(64, 54, 7) +
        blossom(42, 40, 5.5) +
        blossom(128, 8, 5) +
        blossom(18, 124, 4.5)
    ),
    floralDivider: svg(
      '0 0 160 20',
      `<path d="M20 10H140" stroke-width=".8"/><g fill="currentColor" stroke="none" opacity=".85">${leaf(48, 7, -24, 7)}${leaf(58, 13, 24, 7)}${leaf(102, 7, 24, 7)}${leaf(112, 13, -24, 7)}</g>${blossom(80, 10, 4.2)}`
    ),
    rebungDivider: svg('0 0 160 20', rebung()),
    bungaCorner: svg('0 0 60 60', bunga()),
    ruleDivider: svg('0 0 160 20', '<path d="M0 10H160" stroke-width="1"/>'),
    starDivider: svg(
      '0 0 160 20',
      '<path d="M0 10H62M98 10H160" stroke-width=".8"/><g transform="translate(80 10)" stroke-width=".9"><rect x="-6.5" y="-6.5" width="13" height="13"/><rect x="-6.5" y="-6.5" width="13" height="13" transform="rotate(45)"/><circle r="2" fill="currentColor" stroke="none"/></g><circle cx="68" cy="10" r="1.4" fill="currentColor" stroke="none"/><circle cx="92" cy="10" r="1.4" fill="currentColor" stroke="none"/>'
    ),
    star: svg(
      '0 0 40 40',
      '<g transform="translate(20 20)" stroke-width="1"><rect x="-12" y="-12" width="24" height="24"/><rect x="-12" y="-12" width="24" height="24" transform="rotate(45)"/><circle r="5"/></g>'
    ),
  };

  /* ---------- The six templates ---------- */
  const TEMPLATES = [
    {
      id: 'luxury-gold',
      name: 'Luxury Gold',
      tier: 'premium',
      description: 'Midnight ground, art-deco gold frame and Cinzel capitals.',
      monogram: 'deco', art: 'deco', sprig: null,
      coverPhoto: 'bleed',
      theme: {
        primary: '#d1ae6a',
        accent: '#9a8056',
        background: '#15120e',
        surface: '#1e1a14',
        text: '#efe6d4',
        displayFont: 'Cinzel',
        bodyFont: 'Cormorant Garamond',
        scriptFont: 'Cormorant Garamond',
        effect: 'sparkles', opening: 'doors', foil: true, paper: false, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1.06,
      },
      style: { align: 'center', spacing: 64, animation: 'blur' },
      ornaments: { divider: ORN.decoDivider, corner: ORN.decoCorner },
    },
    {
      id: 'minimal-ivory',
      name: 'Minimalist Ivory',
      tier: 'free',
      description: 'Quiet ivory paper, hairlines and generous white space.',
      monogram: 'circle', art: 'botanical', sprig: null,
      coverPhoto: 'bleed',
      theme: {
        primary: '#2b2824',
        accent: '#a3907a',
        background: '#faf8f3',
        surface: '#f2eee6',
        text: '#2b2824',
        displayFont: 'Italiana',
        bodyFont: 'Jost',
        scriptFont: 'Italiana',
        effect: 'none', opening: 'fade', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 72, animation: 'fade' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'garden-floral',
      name: 'Garden Floral',
      tier: 'free',
      description: 'Sage leaves, blush blossoms and an arched portrait.',
      monogram: 'wreath', art: 'gardenFloral', sprig: 'blush',
      coverPhoto: 'arch',
      theme: {
        primary: '#5f7a52',
        accent: '#cf948e',
        background: '#fbf8f1',
        surface: '#eef1e7',
        text: '#36402f',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Lora',
        scriptFont: 'Great Vibes',
        effect: 'petals', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'normal', intensity: 'normal' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 60, animation: 'bloom' },
      ornaments: { divider: ORN.floralDivider, corner: '' },
    },
    {
      id: 'malay-traditional',
      name: 'Traditional Malay',
      tier: 'premium',
      description: 'Songket bands, pucuk rebung borders, maroon and gold.',
      monogram: 'diamond', art: null, sprig: null,
      coverPhoto: 'arch',
      theme: {
        primary: '#7b1e2c',
        accent: '#c39233',
        background: '#fbf4e6',
        surface: '#f4e8d2',
        text: '#3a1b16',
        displayFont: 'Marcellus',
        bodyFont: 'Lora',
        scriptFont: 'Alex Brush',
        effect: 'none', opening: 'doors', foil: true, paper: true, decor: true,
        motion: { enabled: true, speed: 'normal', intensity: 'normal' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 60, animation: 'fade-up' },
      ornaments: { divider: ORN.rebungDivider, corner: ORN.bungaCorner },
    },
    {
      id: 'modern-editorial',
      name: 'Modern Editorial',
      tier: 'premium',
      description: 'Magazine masthead, oversized numerals, left-aligned type.',
      monogram: 'rule', art: null, sprig: null,
      coverPhoto: 'bleed',
      theme: {
        primary: '#151515',
        accent: '#a34b27',
        background: '#f3f0ea',
        surface: '#e9e4da',
        text: '#151515',
        displayFont: 'Playfair Display',
        bodyFont: 'Inter',
        scriptFont: 'Playfair Display',
        effect: 'none', opening: 'fade', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'normal', intensity: 'normal' },
        fontScale: 0.96,
      },
      style: { align: 'left', spacing: 64, animation: 'mask' },
      ornaments: { divider: ORN.ruleDivider, corner: '' },
    },
    {
      id: 'islamic-classic',
      name: 'Classic Islamic',
      tier: 'free',
      description: 'Emerald mihrab arch, geometric stars and Amiri lettering.',
      monogram: 'star', art: 'lanterns', sprig: null,
      coverPhoto: 'arch',
      theme: {
        primary: '#0f4a43',
        accent: '#b38b3c',
        background: '#f7f3e9',
        surface: '#ece6d6',
        text: '#1d2b28',
        displayFont: 'Amiri',
        bodyFont: 'Lora',
        scriptFont: 'Amiri',
        effect: 'none', opening: 'arch', foil: true, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 60, animation: 'fade' },
      ornaments: { divider: ORN.starDivider, corner: ORN.star },
    },
    {
      id: 'vintage-rose',
      name: 'Vintage Rose',
      tier: 'premium',
      description: 'Oxblood velvet, ornate gold oval and painted crimson roses.',
      monogram: 'oval', art: 'vintageRose', sprig: 'crimson',
      coverPhoto: 'arch',
      theme: {
        primary: '#e3c48c',
        accent: '#c39a58',
        background: '#3a0f17',
        surface: '#47151f',
        text: '#f4e8dc',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Lora',
        scriptFont: 'Pinyon Script',
        effect: 'petals', opening: 'doors', foil: true, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'normal' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 64, animation: 'fade-up' },
      ornaments: { divider: ORN.decoDivider, corner: '' },
    },
    {
      id: 'watercolor-blush',
      name: 'Watercolour Blush',
      tier: 'premium',
      description: 'Soft peach and lilac washes with painted peonies.',
      monogram: 'wreath', art: 'watercolor', sprig: 'peach',
      coverPhoto: 'arch',
      theme: {
        primary: '#a8636f',
        accent: '#d7a49b',
        background: '#fdf8f4',
        surface: '#f8ece7',
        text: '#4a3a3d',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Lora',
        scriptFont: 'Parisienne',
        effect: 'petals', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'normal' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 60, animation: 'watercolor' },
      ornaments: { divider: ORN.floralDivider, corner: '' },
    },
    {
      id: 'royal-navy',
      name: 'Royal Navy',
      tier: 'premium',
      description: 'Midnight navy, gold oval and ivory roses with blue hydrangea.',
      monogram: 'celestial', art: 'navyOval', sprig: 'ivory',
      coverPhoto: 'arch',
      theme: {
        primary: '#e4c88e',
        accent: '#b99c60',
        background: '#0f1d36',
        surface: '#162a4c',
        text: '#eef1f6',
        displayFont: 'Cinzel',
        bodyFont: 'Cormorant Garamond',
        scriptFont: 'Great Vibes',
        effect: 'stars', opening: 'curtain', foil: true, paper: false, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1.05,
      },
      style: { align: 'center', spacing: 64, animation: 'blur' },
      ornaments: { divider: ORN.decoDivider, corner: '' },
    },
  ];

  const EFFECTS = [
    { value: 'none', label: 'None' },
    { value: 'petals', label: 'Floating petals' },
    { value: 'sparkles', label: 'Soft gold shimmer' },
    { value: 'stars', label: 'Celestial stars' },
  ];
  const OPENINGS = [
    { value: 'none', label: 'None — open on the cover' },
    { value: 'doors', label: 'Royal double doors' },
    { value: 'envelope', label: 'Luxury envelope' },
    { value: 'curtain', label: 'Soft curtain reveal' },
    { value: 'arch', label: 'Architectural arch reveal' },
    { value: 'fade', label: 'Cinematic fade' },
  ];
  const SPEEDS = [
    { value: 'slow', label: 'Slow & cinematic' },
    { value: 'normal', label: 'Balanced' },
    { value: 'fast', label: 'Quick' },
  ];
  const INTENSITIES = [
    { value: 'subtle', label: 'Subtle' },
    { value: 'normal', label: 'Moderate' },
    { value: 'dramatic', label: 'Expressive' },
  ];

  const ANIMATIONS = [
    { value: 'none', label: 'None' },
    { value: 'fade', label: 'Elegant fade-in' },
    { value: 'fade-up', label: 'Slow upward reveal' },
    { value: 'blur', label: 'Soft blur-to-focus' },
    { value: 'mask', label: 'Masked text reveal' },
    { value: 'zoom', label: 'Slow cinematic zoom' },
    { value: 'bloom', label: 'Floral bloom' },
    { value: 'arch', label: 'Architectural arch reveal' },
    { value: 'watercolor', label: 'Watercolour reveal' },
    { value: 'slide', label: 'Gentle slide' },
  ];

  function get(id) {
    return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
  }

  function defaultStyle(templateId, sectionId) {
    const t = get(templateId);
    return {
      align: t.style.align,
      spacing: t.style.spacing,
      fontScale: 1,
      bgType: 'default',
      bgColor: t.theme.surface,
      bgImageId: null,
      overlay: sectionId === 'cover' ? 0.45 : 0.82,
      animation: sectionId === 'cover' ? 'fade' : t.style.animation,
    };
  }

  /** Switch template: adopt its colours, fonts and section styles; content is untouched. */
  function applyTemplate(project, templateId) {
    const t = get(templateId);
    project.templateId = t.id;
    project.theme = clone(t.theme);
    Object.keys(project.sections).forEach((id) => {
      project.sections[id].style = defaultStyle(t.id, id);
    });
  }

  SK.Templates = { list: TEMPLATES, get, defaultStyle, applyTemplate, FONTS, fontStack, PALETTES, ANIMATIONS, EFFECTS, OPENINGS, SPEEDS, INTENSITIES, ORN };
})();
