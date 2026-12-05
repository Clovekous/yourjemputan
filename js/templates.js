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
    diamondRule: svg('0 0 160 20', '<path d="M28 10H72M88 10H132" stroke-width=".9"/><path d="M80 4.5L85.5 10L80 15.5L74.5 10Z" fill="currentColor" stroke="none"/>'),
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

  /* ---------- The designs ----------
     Stationery-style designs built on public-domain botanical paintings
     (assets/art, see CREDITS.md), printed onto the card with multiply.

     flora.cover / flora.section / flora.closing: painted botanicals placed by
     the base of their stem. x / y = where the stem starts (% of the card),
     w = width (% of the card, capped by max px), r = rotation in degrees
     (0 = flower pointing up), flip = mirror, o = opacity.
     frame: decorative frame around the cover text.
     frameArt: paintings printed inside the frame, pinned to its corners
     (at: tl / tr / bl / br), so they stay put however tall the card grows.
  */
  const TEMPLATES = [
    {
      id: 'luxury-gold',
      name: 'Ivory & Gold',
      tier: 'premium',
      description: 'Ivory paper, an ornate gold frame and Redouté white roses.',
      monogram: 'deco', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'ornate',
      flora: {
        cover: [
          { img: 'rose-white', x: -6, y: 44, w: 46, max: 280, r: 14 },
          { img: 'gypsophila', x: 8, y: 50, w: 22, max: 140, r: -6, o: 0.75 },
          { img: 'rose-white', x: 106, y: 98, w: 46, max: 280, r: -14, flip: true },
          { img: 'gypsophila', x: 92, y: 104, w: 22, max: 140, r: 6, flip: true, o: 0.75 },
        ],
        section: [{ img: 'rose-white', x: 103, y: 104, w: 34, max: 210, r: -32, flip: true }],
        closing: [{ img: 'rose-white', x: -2, y: 102, w: 40, max: 240, r: 28 }],
      },
      theme: {
        primary: '#a6834a',
        accent: '#c7aa72',
        background: '#fbf7ef',
        surface: '#f5eee1',
        text: '#5a4a35',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'EB Garamond',
        scriptFont: 'Pinyon Script',
        effect: 'sparkles', opening: 'doors', foil: true, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1.04,
      },
      style: { align: 'center', spacing: 64, animation: 'blur' },
      ornaments: { divider: ORN.decoDivider, corner: '' },
    },
    {
      id: 'minimal-ivory',
      name: 'Vine Monogram',
      tier: 'free',
      description: 'Soft greige paper with a trailing vine pattern and your monogram or logo.',
      monogram: 'vine', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: null,
      pattern: 'vine',
      flora: { cover: [], section: [], closing: [] },
      theme: {
        primary: '#6a2b33',
        accent: '#b8aa93',
        background: '#efe9df',
        surface: '#e8e1d4',
        text: '#2f2b27',
        displayFont: 'Playfair Display',
        bodyFont: 'Jost',
        scriptFont: 'Playfair Display',
        effect: 'none', opening: 'fade', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 72, animation: 'fade' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'garden-floral',
      name: 'Sage Fern Garden',
      tier: 'free',
      description: 'Pale sage paper framed with Victorian ferns, cosmos and baby’s breath.',
      monogram: null, art: null, sprig: null,
      coverPhoto: 'arch',
      frame: null,
      flora: {
        cover: [
          { img: 'fern-arch', x: -4, y: 2, w: 30, max: 190, r: 160, flip: true },
          { img: 'cosmos', x: 22, y: -3, w: 30, max: 190, r: 172 },
          { img: 'gypsophila', x: 74, y: -3, w: 28, max: 180, r: -174, o: 0.8 },
          { img: 'fern-straight', x: 104, y: 4, w: 14, max: 90, r: -156 },
          { img: 'fern-straight', x: -4, y: 66, w: 14, max: 90, r: 24 },
          { img: 'fern-arch', x: 104, y: 98, w: 30, max: 190, r: -20 },
          { img: 'cosmos', x: 80, y: 104, w: 30, max: 190, r: -8, flip: true },
          { img: 'gypsophila', x: 24, y: 104, w: 28, max: 180, r: 8, o: 0.8 },
        ],
        section: [{ img: 'fern-arch', x: 103, y: 104, w: 28, max: 170, r: -32, flip: true }, { img: 'gypsophila', x: -3, y: 104, w: 30, max: 190, r: 32, o: 0.8 }],
        closing: [{ img: 'cosmos', x: -4, y: 104, w: 34, max: 210, r: 26 }],
      },
      theme: {
        primary: '#45523a',
        accent: '#bf8b7a',
        background: '#eceee2',
        surface: '#e4e8d8',
        text: '#3e4636',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'EB Garamond',
        scriptFont: 'Cormorant Garamond',
        effect: 'petals', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'normal', intensity: 'normal' },
        fontScale: 1.02,
      },
      style: { align: 'center', spacing: 60, animation: 'bloom' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'malay-traditional',
      name: 'Songket Rose',
      tier: 'premium',
      description: 'Maroon and gold songket ornament with Redouté crimson roses.',
      monogram: 'diamond', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'songket',
      flora: {
        cover: [
          { img: 'rose-red', x: 0, y: 104, w: 52, max: 300, r: 22 },
          { img: 'rose-red', x: 100, y: -4, w: 44, max: 260, r: -160 },
        ],
        section: [{ img: 'rose-red', x: 103, y: 104, w: 30, max: 190, r: -32, flip: true }],
        closing: [{ img: 'rose-red', x: -3, y: 103, w: 36, max: 220, r: 26 }],
      },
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
      style: { align: 'center', spacing: 56, animation: 'fade-up' },
      ornaments: { divider: ORN.rebungDivider, corner: ORN.bungaCorner },
    },
    {
      id: 'modern-editorial',
      name: 'Photo Story',
      tier: 'premium',
      description: 'Your favourite photo, full screen, with handwritten names. Moody and modern.',
      monogram: null, art: null, sprig: null,
      coverPhoto: 'bleed',
      frame: null,
      coverBg: 'bg-monet',
      flora: { cover: [], section: [], closing: [] },
      theme: {
        primary: '#2d2a26',
        accent: '#8f8274',
        background: '#f3f0ea',
        surface: '#e9e4dc',
        text: '#2d2a26',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Jost',
        scriptFont: 'Allura',
        effect: 'none', opening: 'fade', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'normal' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 64, animation: 'mask' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'islamic-classic',
      name: 'Sage & Ivory Arch',
      tier: 'premium',
      description: 'Ivory arch, sage and gold, Bismillah calligraphy and white blooms.',
      monogram: 'star', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'arch',
      flora: {
        cover: [
          { img: 'rose-white', x: 6, y: 106, w: 48, max: 290, r: 26 },
          { img: 'gypsophila', x: 40, y: 106, w: 30, max: 190, r: 8, o: 0.8 },
          { img: 'rose-white', x: 94, y: 106, w: 44, max: 270, r: -22, flip: true },
        ],
        section: [{ img: 'gypsophila', x: 103, y: 104, w: 30, max: 190, r: -32, flip: true, o: 0.85 }],
        closing: [{ img: 'rose-white', x: -3, y: 104, w: 38, max: 230, r: 26 }],
      },
      theme: {
        primary: '#4f6650',
        accent: '#b08d57',
        background: '#f5f2e9',
        surface: '#e6eadf',
        text: '#33402f',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'EB Garamond',
        scriptFont: 'Pinyon Script',
        effect: 'none', opening: 'arch', foil: true, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1.02,
      },
      style: { align: 'center', spacing: 64, animation: 'arch' },
      ornaments: { divider: ORN.starDivider, corner: '' },
    },
    {
      id: 'vintage-rose',
      name: 'Blush Engraving',
      tier: 'premium',
      description: 'Blush paper with rose-tinted antique botanical engravings and burgundy script.',
      monogram: null, art: null, sprig: null,
      coverPhoto: 'arch',
      frame: null,
      tint: 'blush',
      flora: {
        cover: [
          {img: 'peony-blush', x: -9.2, y: -6.9, w: 48.7, max: 285, r: 150},
          {img: 'rose-pink-blush', x: 101.0, y: -5.7, w: 46.2, max: 270, r: -150, flip: true},
          {img: 'rose-pink-blush', x: -6.1, y: 108.2, w: 46.2, max: 270, r: 30},
          {img: 'peony-blush', x: 106.5, y: 112.8, w: 48.7, max: 285, r: -30, flip: true},
        ],
        section: [{ img: 'wildrose-blush', x: 103, y: 104, w: 32, max: 200, r: -32, flip: true }],
        closing: [{ img: 'peony-blush', x: -3, y: 104, w: 38, max: 230, r: 24 }],
      },
      theme: {
        primary: '#8a2d3c',
        accent: '#c98f86',
        background: '#f1e4dc',
        surface: '#eadad0',
        text: '#5b3a37',
        displayFont: 'Playfair Display',
        bodyFont: 'EB Garamond',
        scriptFont: 'Pinyon Script',
        effect: 'petals', opening: 'curtain', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'normal' },
        fontScale: 1.02,
      },
      style: { align: 'center', spacing: 64, animation: 'fade-up' },
      ornaments: { divider: ORN.floralDivider, corner: '' },
    },
    {
      id: 'watercolor-blush',
      name: 'Wildflower Meadow',
      tier: 'free',
      description: 'A painted wildflower frame — cosmos, lavender, wild roses — on textured ivory.',
      monogram: 'initials', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: null,
      flora: {
        cover: [
          { img: 'cosmos', x: -6.4, y: -4.5, w: 35.4, max: 207, r: 150 },
          { img: 'wildrose', x: 100.2, y: -6.6, w: 35.4, max: 207, r: -150, flip: true },
          { img: 'fern-lace', x: -17.1, y: 34.8, w: 26.7, max: 156, r: 100 },
          { img: 'gypsophila', x: 118.2, y: 37.0, w: 28.7, max: 168, r: -100, o: 0.85 },
          { img: 'cosmos', x: -21.2, y: 73.7, w: 31.8, max: 186, r: 70 },
          { img: 'fern-lace', x: 116.2, y: 69.8, w: 26.7, max: 156, r: -80, flip: true },
          { img: 'wildrose', x: -5.7, y: 106.6, w: 35.4, max: 207, r: 40 },
          { img: 'cosmos', x: 98.6, y: 110.1, w: 35.4, max: 207, r: -35, flip: true },
          { img: 'gypsophila', x: 47.1, y: 111.2, w: 28.7, max: 168, r: 0, o: 0.85 },
          { img: 'wildrose', x: 51.6, y: -7.9, w: 26.7, max: 156, r: 180 },
        ],
        section: [{ img: 'cosmos', x: 103, y: 104, w: 26, max: 170, r: -32, flip: true }],
        closing: [{ img: 'wildrose', x: -3, y: 104, w: 32, max: 200, r: 26 }],
      },
      theme: {
        primary: '#a04a5f',
        accent: '#8c9467',
        background: '#f8f5ef',
        surface: '#f1ede4',
        text: '#6b6a4e',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Cormorant Garamond',
        scriptFont: 'Allura',
        effect: 'petals', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'normal', intensity: 'normal' },
        fontScale: 1.04,
      },
      style: { align: 'center', spacing: 60, animation: 'watercolor' },
      ornaments: { divider: ORN.floralDivider, corner: '' },
    },
    {
      id: 'royal-navy',
      name: 'Lace Garden',
      tier: 'premium',
      description: 'An ivory lace oval laid over Monet’s painted garden. Romantic and timeless.',
      monogram: null, art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'lace',
      coverBg: 'bg-monet',
      flora: {
        cover: [],
        section: [{ img: 'fern-lace', x: 103, y: 104, w: 28, max: 180, r: -32, flip: true, o: 0.9 }],
        closing: [{ img: 'fern-lace', x: -3, y: 104, w: 32, max: 200, r: 26, o: 0.9 }],
      },
      theme: {
        primary: '#3e4b34',
        accent: '#9c9b7c',
        background: '#f1ede4',
        surface: '#e7e3d7',
        text: '#3b3a32',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Cormorant Garamond',
        scriptFont: 'Pinyon Script',
        effect: 'none', opening: 'curtain', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1.04,
      },
      style: { align: 'center', spacing: 64, animation: 'blur' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'peony-pill',
      name: 'Peony & Hydrangea',
      tier: 'premium',
      description: 'Redouté peonies and hydrangeas around a gold-lined pill frame.',
      monogram: null, art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'pill',
      flora: {
        cover: [
          {img: 'peony', x: -13.7, y: 5.6, w: 38.5, max: 225, r: 135},
          {img: 'hydrangea', x: 110.2, y: 25.3, w: 33.3, max: 195, r: -110, flip: true},
          {img: 'hydrangea', x: -9.5, y: 63.2, w: 30.8, max: 180, r: 70},
          {img: 'peony', x: 114.1, y: 89.2, w: 38.5, max: 225, r: -50, flip: true},
          {img: 'rose-pink', x: 48.5, y: 109.0, w: 30.8, max: 180, r: 0},
          {img: 'rose-pink', x: 58.7, y: -0.1, w: 24.4, max: 142, r: 170, flip: true},
        ],
        section: [{ img: 'hydrangea', x: 103, y: 104, w: 28, max: 180, r: -32, flip: true }],
        closing: [{ img: 'peony', x: -3, y: 104, w: 36, max: 220, r: 26 }],
      },
      theme: {
        primary: '#a8876f',
        accent: '#c9a96e',
        background: '#fbf6f1',
        surface: '#f5ece4',
        text: '#86705f',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Cormorant Garamond',
        scriptFont: 'Cormorant Garamond',
        effect: 'petals', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'normal' },
        fontScale: 1.04,
      },
      style: { align: 'center', spacing: 64, animation: 'bloom' },
      ornaments: { divider: ORN.hairline, corner: '' },
    },
    {
      id: 'mh-greenery',
      name: 'Ivy & Fern Card',
      tier: 'premium',
      description: 'A cream card with watercolour ivy and fern corners on a soft-focus greenery backdrop.',
      monogram: 'interlace', art: null, sprig: null,
      coverPhoto: 'arch',
      frame: 'card',
      frameArt: [
        { img: 'mh-leaves-top', at: 'tl' },
        { img: 'mh-leaves-bottom', at: 'br' },
      ],
      coverBg: 'bg-greenery',
      flora: {
        cover: [],
        section: [{ img: 'mh-leaves-bottom', x: 82, y: 101, w: 38, max: 230 }],
        closing: [{ img: 'mh-leaves-bottom', x: 18, y: 101, w: 40, max: 240, flip: true }],
      },
      theme: {
        primary: '#4b4d3a',
        accent: '#7f8166',
        background: '#fbf9ef',
        surface: '#f0f0e3',
        text: '#4b4c3d',
        displayFont: 'Cormorant Garamond',
        bodyFont: 'Jost',
        scriptFont: 'Pinyon Script',
        effect: 'none', opening: 'envelope', foil: false, paper: true, decor: true,
        motion: { enabled: true, speed: 'slow', intensity: 'subtle' },
        fontScale: 1,
      },
      style: { align: 'center', spacing: 64, animation: 'fade-up' },
      ornaments: { divider: ORN.diamondRule, corner: '' },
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

  /* ---------- Designs the admin has hidden from customers (settings/site) ---------- */
  const hidden = new Set();
  function setHidden(ids) {
    hidden.clear();
    (Array.isArray(ids) ? ids : []).forEach((id) => TEMPLATES.some((t) => t.id === id) && hidden.add(id));
    if (hidden.size >= TEMPLATES.length) hidden.clear(); // never hide everything
  }
  const isHidden = (id) => hidden.has(id);
  /** Designs customers can choose. `keep` is always included (e.g. the invitation's current design). */
  function visible(keep) {
    return TEMPLATES.filter((t) => !hidden.has(t.id) || t.id === keep);
  }
  /** First design customers can choose (fallback when a requested one is hidden). */
  const firstVisible = () => visible()[0] || TEMPLATES[0];

  function defaultStyle(templateId, sectionId) {
    const t = get(templateId);
    return {
      align: t.style.align,
      spacing: t.style.spacing,
      fontScale: 1,
      lineHeight: 0, // 0 = the design's own line spacing
      letterSpacing: 0, // 0 = the design's own letter spacing
      headingFont: '', // '' = the design's fonts
      bodyFont: '',
      scriptFont: '',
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

  SK.Templates = { list: TEMPLATES, get, setHidden, isHidden, visible, firstVisible, defaultStyle, applyTemplate, FONTS, fontStack, PALETTES, ANIMATIONS, EFFECTS, OPENINGS, SPEEDS, INTENSITIES, ORN };
})();
