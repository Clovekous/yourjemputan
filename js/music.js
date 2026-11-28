/* ==========================================================================
   YourJemputan — background music library (catalogue only).

   No audio is bundled yet. Every entry below is catalogue metadata:
   - status 'public-domain-composition': the COMPOSITION is public domain,
     but you still need a recording you have the right to use (record your
     own, commission one, or license a recording). Add it as `src`.
   - status 'placeholder': an empty slot describing the kind of track to
     license for that category. Rename it when you add real audio.

   To activate a track: put the file in assets/music/ and set
     src: 'assets/music/your-file.mp3', licence: 'how you are allowed to use it'
   Tracks without `src` show as "Coming soon" and cannot be selected.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});

  const CATEGORIES = [
    'Romantic piano',
    'Classical wedding',
    'Elegant strings',
    'Cinematic romance',
    'Acoustic romance',
    'Modern instrumental',
    'Malay traditional instrumental',
    'Islamic-inspired',
    'Ambient & minimalist',
  ];

  const PD = 'public-domain-composition';
  const PH = 'placeholder';
  const t = (id, title, composer, category, mood, status, recommended = []) => ({
    id, title, composer, category, mood, status, recommended, src: null, licence: null,
  });

  const TRACKS = [
    // Romantic piano
    t('clair-de-lune', 'Clair de Lune', 'Claude Debussy', 'Romantic piano', 'Dreamy, moonlit', PD, ['minimal-ivory', 'royal-navy']),
    t('gymnopedie-1', 'Gymnopédie No. 1', 'Erik Satie', 'Romantic piano', 'Calm, unhurried', PD, ['minimal-ivory', 'modern-editorial']),
    t('nocturne-op9-2', 'Nocturne Op. 9 No. 2', 'Frédéric Chopin', 'Romantic piano', 'Tender, graceful', PD, ['luxury-gold', 'vintage-rose']),
    t('liebestraum-3', 'Liebestraum No. 3', 'Franz Liszt', 'Romantic piano', 'Romantic, flowing', PD, ['vintage-rose']),
    t('traumerei', 'Träumerei', 'Robert Schumann', 'Romantic piano', 'Gentle, nostalgic', PD, ['watercolor-blush']),
    // Classical wedding
    t('canon-in-d', 'Canon in D', 'Johann Pachelbel', 'Classical wedding', 'Timeless, processional', PD, ['garden-floral', 'luxury-gold']),
    t('bridal-chorus', 'Bridal Chorus', 'Richard Wagner', 'Classical wedding', 'Ceremonial', PD),
    t('wedding-march', 'Wedding March', 'Felix Mendelssohn', 'Classical wedding', 'Joyful, grand', PD),
    t('jesu-joy', 'Jesu, Joy of Man’s Desiring', 'J. S. Bach', 'Classical wedding', 'Serene, flowing', PD),
    t('queen-of-sheba', 'Arrival of the Queen of Sheba', 'George Frideric Handel', 'Classical wedding', 'Bright, festive', PD),
    // Elegant strings
    t('air-on-g', 'Air on the G String', 'J. S. Bach', 'Elegant strings', 'Elegant, still', PD, ['luxury-gold', 'royal-navy']),
    t('meditation-thais', 'Méditation from Thaïs', 'Jules Massenet', 'Elegant strings', 'Heartfelt', PD, ['vintage-rose']),
    t('salut-damour', 'Salut d’Amour', 'Edward Elgar', 'Elegant strings', 'Warm, affectionate', PD, ['garden-floral', 'watercolor-blush']),
    t('spring-vivaldi', 'Spring (The Four Seasons)', 'Antonio Vivaldi', 'Elegant strings', 'Bright, lively', PD, ['garden-floral']),
    // Cinematic romance
    t('ph-cinematic-1', 'Cinematic strings — slow build', 'To be licensed', 'Cinematic romance', 'Sweeping, emotional', PH, ['royal-navy', 'luxury-gold']),
    t('ph-cinematic-2', 'Piano & orchestra — first look', 'To be licensed', 'Cinematic romance', 'Hopeful', PH),
    t('ph-cinematic-3', 'Soft cinematic — vows theme', 'To be licensed', 'Cinematic romance', 'Intimate', PH),
    // Acoustic romance
    t('ph-acoustic-1', 'Acoustic guitar — garden morning', 'To be licensed', 'Acoustic romance', 'Light, warm', PH, ['garden-floral', 'watercolor-blush']),
    t('ph-acoustic-2', 'Fingerstyle guitar — sweet', 'To be licensed', 'Acoustic romance', 'Sweet, simple', PH),
    t('ph-acoustic-3', 'Ukulele & glockenspiel — playful', 'To be licensed', 'Acoustic romance', 'Cheerful', PH),
    // Modern instrumental
    t('ph-modern-1', 'Modern piano — minimal pulse', 'To be licensed', 'Modern instrumental', 'Contemporary', PH, ['modern-editorial']),
    t('ph-modern-2', 'Lo-fi strings — city evening', 'To be licensed', 'Modern instrumental', 'Relaxed', PH, ['modern-editorial']),
    // Malay traditional instrumental
    t('ph-malay-zapin', 'Zapin instrumental — gambus & marwas', 'To be licensed', 'Malay traditional instrumental', 'Graceful, traditional', PH, ['malay-traditional']),
    t('ph-malay-asli', 'Irama asli — seruling & biola', 'To be licensed', 'Malay traditional instrumental', 'Gentle, nostalgic', PH, ['malay-traditional']),
    t('ph-malay-kompang', 'Kompang — bersanding procession', 'To be licensed', 'Malay traditional instrumental', 'Ceremonial', PH, ['malay-traditional']),
    t('ph-malay-joget', 'Joget instrumental — lively', 'To be licensed', 'Malay traditional instrumental', 'Festive', PH),
    // Islamic-inspired
    t('ph-islamic-1', 'Nasyid-style humming — no instruments', 'To be licensed', 'Islamic-inspired', 'Peaceful, spiritual', PH, ['islamic-classic']),
    t('ph-islamic-2', 'Daf rhythm — soft', 'To be licensed', 'Islamic-inspired', 'Calm, devotional', PH, ['islamic-classic']),
    // Ambient & minimalist
    t('ph-ambient-1', 'Ambient pads — soft light', 'To be licensed', 'Ambient & minimalist', 'Airy, subtle', PH, ['minimal-ivory']),
    t('ph-ambient-2', 'Music box — lullaby', 'To be licensed', 'Ambient & minimalist', 'Delicate', PH, ['watercolor-blush']),
  ];

  const MusicLibrary = {
    CATEGORIES,
    TRACKS,
    find: (id) => TRACKS.find((x) => x.id === id) || null,
    playable: (tr) => !!(tr && tr.src),
    recommendedFor: (templateId) => TRACKS.filter((x) => x.recommended.includes(templateId)),
    search(q = '', category = '') {
      const s = q.trim().toLowerCase();
      return TRACKS.filter(
        (x) =>
          (!category || x.category === category) &&
          (!s || [x.title, x.composer, x.category, x.mood].some((v) => String(v).toLowerCase().includes(s)))
      );
    },
  };

  SK.MusicLibrary = MusicLibrary;
})();
