/* ==========================================================================
   YourJemputan — generated artwork.

   Painterly SVG illustrations (roses, peonies, hydrangea, leaves, gold
   frames, lanterns, sunbursts, watercolour washes). Everything is drawn in
   code, so designs stay sharp at any size and need no image files.
   Each call gets unique gradient/filter ids so many invitations can share
   one page.
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  let uidN = 0;
  const nid = () => 'a' + (++uidN).toString(36);

  /* Deterministic random so artwork doesn't change on every re-render. */
  function rng(seed) {
    let s = seed % 2147483647 || 1;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  }
  const f = (n) => Math.round(n * 10) / 10;

  /* ---------- Shared defs ---------- */
  function defs(id, pal) {
    return (
      `<defs>` +
      `<filter id="${id}wc" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="5"/><feGaussianBlur stdDeviation="0.5"/></filter>` +
      `<filter id="${id}soft"><feGaussianBlur stdDeviation="14"/></filter>` +
      `<linearGradient id="${id}gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a2f"/><stop offset=".28" stop-color="#ecd594"/><stop offset=".5" stop-color="#b48a3c"/><stop offset=".72" stop-color="#f6e7ad"/><stop offset="1" stop-color="#9c7a3a"/></linearGradient>` +
      `<radialGradient id="${id}petal" cx=".5" cy=".85" r=".9"><stop offset="0" stop-color="${pal.deep}"/><stop offset=".55" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.light}"/></radialGradient>` +
      `<radialGradient id="${id}petal2" cx=".5" cy=".9" r="1"><stop offset="0" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.light}"/></radialGradient>` +
      `<linearGradient id="${id}leaf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${pal.leafDeep}"/><stop offset="1" stop-color="${pal.leaf}"/></linearGradient>` +
      `<radialGradient id="${id}euc" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="${pal.euc || '#b9c8bb'}"/><stop offset="1" stop-color="${pal.eucDeep || '#7d9384'}"/></radialGradient>` +
      `</defs>`
    );
  }

  /* ---------- Botanical parts ---------- */
  function leaf(id, x, y, len, ang, w = 0.32) {
    const h = len * w;
    return (
      `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">` +
      `<path d="M0 0C${f(len * 0.3)} ${f(-h)} ${f(len * 0.72)} ${f(-h)} ${f(len)} 0C${f(len * 0.72)} ${f(h)} ${f(len * 0.3)} ${f(h)} 0 0Z" fill="url(#${id}leaf)"/>` +
      `<path d="M2 0H${f(len * 0.9)}" stroke="#fff" stroke-opacity=".18" stroke-width="1"/></g>`
    );
  }
  /** Layered rose: outer cupped petals, inner ring, rolled centre. */
  function rose(id, cx, cy, r, rot = 0) {
    let s = `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${f(rot)})" filter="url(#${id}wc)">`;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 360;
      s += `<ellipse cx="0" cy="${f(-r * 0.42)}" rx="${f(r * 0.5)}" ry="${f(r * 0.6)}" transform="rotate(${f(a)})" fill="url(#${id}petal2)" opacity=".95"/>`;
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 360 + 30;
      s += `<ellipse cx="0" cy="${f(-r * 0.24)}" rx="${f(r * 0.36)}" ry="${f(r * 0.42)}" transform="rotate(${f(a)})" fill="url(#${id}petal)"/>`;
    }
    s += `<circle r="${f(r * 0.3)}" fill="url(#${id}petal)"/>`;
    s += `<path d="M${f(-r * 0.18)} ${f(r * 0.05)}C${f(-r * 0.2)} ${f(-r * 0.2)} ${f(r * 0.2)} ${f(-r * 0.22)} ${f(r * 0.16)} 0S${f(-r * 0.05)} ${f(r * 0.12)} ${f(-r * 0.04)} ${f(-r * 0.04)}" fill="none" stroke="rgba(60,10,20,.35)" stroke-width="${f(Math.max(1, r * 0.04))}" stroke-linecap="round"/>`;
    return s + `</g>`;
  }
  /** Ruffled peony: many thin petals. */
  function peony(id, cx, cy, r, seed) {
    const R = rng(seed);
    let s = `<g transform="translate(${f(cx)} ${f(cy)})" filter="url(#${id}wc)">`;
    for (let ring = 0; ring < 3; ring++) {
      const n = 9 - ring * 2;
      const rr = r * (1 - ring * 0.28);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 360 + R() * 20 + ring * 17;
        s += `<path transform="rotate(${f(a)})" d="M0 0C${f(rr * 0.35)} ${f(-rr * 0.3)} ${f(rr * 0.32)} ${f(-rr * 0.95)} 0 ${f(-rr)}C${f(-rr * 0.32)} ${f(-rr * 0.95)} ${f(-rr * 0.35)} ${f(-rr * 0.3)} 0 0Z" fill="url(#${id}${ring ? 'petal' : 'petal2'})" opacity="${ring ? 0.92 : 0.85}"/>`;
      }
    }
    return s + `<circle r="${f(r * 0.12)}" fill="#e9c46a" opacity=".8"/></g>`;
  }
  function bud(id, x, y, r, ang) {
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})" filter="url(#${id}wc)"><path d="M0 0C${f(r * 0.6)} ${f(-r * 0.4)} ${f(r * 0.4)} ${f(-r * 1.3)} 0 ${f(-r * 1.5)}C${f(-r * 0.4)} ${f(-r * 1.3)} ${f(-r * 0.6)} ${f(-r * 0.4)} 0 0Z" fill="url(#${id}petal)"/><path d="M0 2C${f(r * 0.5)} ${f(-r * 0.2)} ${f(r * 0.5)} ${f(-r * 0.6)} ${f(r * 0.2)} ${f(-r * 0.7)}M0 2C${f(-r * 0.5)} ${f(-r * 0.2)} ${f(-r * 0.5)} ${f(-r * 0.6)} ${f(-r * 0.2)} ${f(-r * 0.7)}" stroke="url(#${id}leaf)" stroke-width="${f(r * 0.25)}" fill="none"/></g>`;
  }
  function hydrangea(id, cx, cy, r, seed, color = '#7f9bd0') {
    const R = rng(seed);
    let s = `<g transform="translate(${f(cx)} ${f(cy)})" filter="url(#${id}wc)">`;
    for (let i = 0; i < 26; i++) {
      const a = R() * Math.PI * 2;
      const d = Math.sqrt(R()) * r;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const pr = r * 0.17;
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(R() * 90)})" opacity="${f(0.75 + R() * 0.25)}">`;
      for (let k = 0; k < 4; k++) s += `<ellipse cx="0" cy="${f(-pr * 0.6)}" rx="${f(pr * 0.5)}" ry="${f(pr * 0.65)}" transform="rotate(${k * 90})" fill="${color}"/>`;
      s += `<circle r="${f(pr * 0.18)}" fill="#fff" opacity=".7"/></g>`;
    }
    return s + `</g>`;
  }
  function babysBreath(x, y, seed, n = 14, spread = 40) {
    const R = rng(seed);
    let s = `<g fill="#fff" opacity=".9">`;
    for (let i = 0; i < n; i++) s += `<circle cx="${f(x + (R() - 0.5) * spread)}" cy="${f(y + (R() - 0.5) * spread)}" r="${f(1.2 + R() * 2)}"/>`;
    return s + `</g>`;
  }

  /** Eucalyptus spray: arching stem with paired round leaves, largest near the base. */
  function eucalyptus(id, x, y, len, ang, seed) {
    const R = rng(seed);
    let s = `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})">`;
    s += `<path d="M0 0Q${f(len * 0.5)} ${f(-len * 0.08)} ${f(len)} ${f(len * 0.04)}" stroke="url(#${id}leaf)" stroke-width="1.6" fill="none"/>`;
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const px = len * t;
      const py = -len * 0.08 * Math.sin(Math.PI * t);
      const r = (1 - t * 0.55) * len * 0.085;
      const side = i % 2 ? -1 : 1;
      s += `<ellipse cx="${f(px)}" cy="${f(py + side * r * 0.95)}" rx="${f(r)}" ry="${f(r * 0.88)}" fill="url(#${id}euc)" opacity="${f(0.82 + R() * 0.18)}"/>`;
      s += `<ellipse cx="${f(px + r * 0.15)}" cy="${f(py + side * r * 0.95)}" rx="${f(r * 0.45)}" ry="${f(r * 0.32)}" fill="#fff" opacity=".12"/>`;
    }
    return s + `</g>`;
  }
  /** Fern frond: fine stem with many narrow leaflets. */
  function fern(id, x, y, len, ang) {
    let s = `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})" fill="url(#${id}leaf)">`;
    s += `<path d="M0 0Q${f(len * 0.5)} ${f(-len * 0.06)} ${f(len)} 0" stroke="url(#${id}leaf)" stroke-width="1.2" fill="none"/>`;
    const n = 11;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const px = len * t;
      const l = (1 - t * 0.7) * len * 0.2;
      s += `<path d="M${f(px)} ${f(-len * 0.03)}q${f(l * 0.35)} ${f(-l * 0.5)} ${f(l * 0.25)} ${f(-l)}q${f(-l * 0.3)} ${f(l * 0.4)} ${f(-l * 0.25)} ${f(l)}Z" opacity=".9"/>`;
      s += `<path d="M${f(px)} ${f(len * 0.03)}q${f(l * 0.35)} ${f(l * 0.5)} ${f(l * 0.25)} ${f(l)}q${f(-l * 0.3)} ${f(-l * 0.4)} ${f(-l * 0.25)} ${f(-l)}Z" opacity=".75"/>`;
    }
    return s + `</g>`;
  }
  /** Berry sprig: tiny glossy berries on hair-thin stems. */
  function berries(id, x, y, seed, color) {
    const R = rng(seed);
    let s = `<g transform="translate(${f(x)} ${f(y)})">`;
    for (let i = 0; i < 7; i++) {
      const bx = (R() - 0.5) * 34;
      const by = (R() - 0.5) * 30;
      s += `<path d="M0 0L${f(bx)} ${f(by)}" stroke="url(#${id}leaf)" stroke-width=".8" opacity=".7"/>`;
      s += `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(3 + R() * 1.6)}" fill="${color}"/><circle cx="${f(bx - 1)}" cy="${f(by - 1)}" r="1" fill="#fff" opacity=".6"/>`;
    }
    return s + `</g>`;
  }
  /** Ranunculus: tight concentric petal rings. */
  function ranunculus(id, cx, cy, r) {
    let s = `<g transform="translate(${f(cx)} ${f(cy)})" filter="url(#${id}wc)"><circle r="${f(r)}" fill="url(#${id}petal2)"/>`;
    for (let i = 1; i < 6; i++) s += `<circle r="${f(r * (1 - i * 0.16))}" fill="url(#${id}petal)" stroke="rgba(255,255,255,.28)" stroke-width="1" opacity="${f(0.55 + i * 0.08)}"/>`;
    return s + `<circle r="${f(r * 0.12)}" fill="#4d5a2c" opacity=".55"/></g>`;
  }
  /** Gold-outline leaf accent for the luxurious templates. */
  function goldLeaf(id, x, y, len, ang) {
    const h = len * 0.3;
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(ang)})" fill="none" stroke="url(#${id}gold)" stroke-width="1.1"><path d="M0 0C${f(len * 0.3)} ${f(-h)} ${f(len * 0.72)} ${f(-h)} ${f(len)} 0C${f(len * 0.72)} ${f(h)} ${f(len * 0.3)} ${f(h)} 0 0Z"/><path d="M2 0H${f(len * 0.85)}" stroke-width=".7"/></g>`;
  }

  /**
   * Corner bouquet, composed to sit fully inside a 260 × 260 box with its
   * heart in the top-left corner and greenery sweeping out right and down.
   */
  function bouquet(id, pal, seed, { kind = 'rose', gold = false } = {}) {
    const R = rng(seed);
    let s = '';
    // Greenery underlayer
    s += eucalyptus(id, 30, 40, 220, 4 + R() * 6, seed + 1);
    s += eucalyptus(id, 36, 30, 215, 84 - R() * 6, seed + 2);
    s += fern(id, 46, 46, 175, 40 + (R() - 0.5) * 8);
    [[40, 120, 82, 62], [118, 36, 80, 8], [26, 70, 70, 74], [70, 26, 72, 18], [150, 105, 66, 30], [100, 150, 64, 56], [176, 60, 56, 14], [60, 178, 56, 76]].forEach(
      ([x, y, len, a]) => (s += leaf(id, x, y, len, a + (R() - 0.5) * 10))
    );
    if (gold) {
      s += goldLeaf(id, 150, 40, 72, 6) + goldLeaf(id, 40, 150, 72, 84) + goldLeaf(id, 140, 150, 54, 42);
    }
    // Flowers
    if (kind === 'peony') {
      s += peony(id, 76, 76, 58, seed);
      s += rose(id, 150, 72, 32, 40);
      s += rose(id, 72, 152, 30, 10);
      s += ranunculus(id, 128, 128, 22);
    } else if (kind === 'hydrangea') {
      s += hydrangea(id, 78, 78, 56, seed, pal.blue || '#7f9bd0');
      s += rose(id, 152, 82, 32, 20);
      s += rose(id, 82, 152, 30, 70);
      s += ranunculus(id, 136, 136, 20);
    } else {
      s += rose(id, 76, 76, 52, 15);
      s += peony(id, 150, 76, 32, seed + 5);
      s += rose(id, 76, 150, 34, 60);
      s += ranunculus(id, 130, 130, 22);
    }
    s += bud(id, 206, 52, 13, 40) + bud(id, 52, 210, 12, -40) + bud(id, 184, 112, 10, 70);
    s += berries(id, 196, 150, seed + 3, pal.berry || pal.deep) + berries(id, 150, 196, seed + 4, pal.berry || pal.deep);
    s += babysBreath(200, 26, seed + 7, 14, 40) + babysBreath(26, 200, seed + 11, 14, 40) + babysBreath(112, 112, seed + 13, 8, 70);
    return s;
  }
  /** One bouquet as its own SVG; the viewBox leaves room so nothing is clipped. */
  function bouquetSVG(pal, seed, opts) {
    const id = nid();
    return `<svg class="inv-bq__svg" viewBox="-12 -12 284 284" aria-hidden="true" focusable="false">${defs(id, pal)}${bouquet(id, pal, seed, opts)}</svg>`;
  }
  /** Corner-anchored bouquet for covers: never sliced by the screen's shape. */
  function corner(pos, pal, seed, opts, size = '') {
    return `<div class="inv-bq inv-bq--${pos}${size ? ' inv-bq--' + size : ''}"><div class="inv-bq__sway">${bouquetSVG(pal, seed, opts)}</div></div>`;
  }

  /* ---------- Palettes for painted flowers ---------- */
  const PAL = {
    blush: { light: '#fbe4df', mid: '#eab2aa', deep: '#c97f7c', leaf: '#9fb08d', leafDeep: '#5d7350', euc: '#c3d1c3', eucDeep: '#7f978a', berry: '#b4646a' },
    crimson: { light: '#e88a8f', mid: '#b52f42', deep: '#6e0f1f', leaf: '#6f8a5e', leafDeep: '#2f4429', euc: '#9fb3a2', eucDeep: '#56705f', berry: '#e3c48c' },
    peach: { light: '#fde7d6', mid: '#f4b9a0', deep: '#d98a7a', leaf: '#a9b98f', leafDeep: '#6d8058', euc: '#c9d5c6', eucDeep: '#8aa08f', berry: '#d9967f' },
    ivory: { light: '#ffffff', mid: '#f3ece1', deep: '#d9ccb6', leaf: '#8ea38a', leafDeep: '#4b6150', blue: '#8aa6d8', euc: '#b8c9c4', eucDeep: '#6f8a86', berry: '#e4c88e' },
  };

  /* ---------- Frames & motifs ---------- */
  function ovalFrame(id, w = 300, h = 400) {
    const cx = w / 2;
    const cy = h / 2;
    let beads = '';
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      beads += `<circle cx="${f(cx + Math.cos(a) * (w / 2 - 14))}" cy="${f(cy + Math.sin(a) * (h / 2 - 14))}" r="1.6"/>`;
    }
    return (
      `<g fill="none" stroke="url(#${id}gold)">` +
      `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 4}" ry="${h / 2 - 4}" stroke-width="3"/>` +
      `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 22}" ry="${h / 2 - 22}" stroke-width="1"/>` +
      `<path d="M${cx - 40} 8C${cx - 20} -10 ${cx - 6} 18 ${cx} 2C${cx + 6} 18 ${cx + 20} -10 ${cx + 40} 8" stroke-width="2"/>` +
      `<path d="M${cx - 40} ${h - 8}C${cx - 20} ${h + 10} ${cx - 6} ${h - 18} ${cx} ${h - 2}C${cx + 6} ${h - 18} ${cx + 20} ${h + 10} ${cx + 40} ${h - 8}" stroke-width="2"/>` +
      `</g><g fill="url(#${id}gold)">${beads}</g>`
    );
  }
  function sunburst(id) {
    let s = `<g stroke="url(#${id}gold)" stroke-width="1" opacity=".55">`;
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      s += `<path d="M200 0L${f(200 + Math.cos(a) * -260)} ${f(Math.sin(a) * -260)}"/>`;
    }
    s += `</g><g fill="none" stroke="url(#${id}gold)" opacity=".8"><path d="M120 0A80 80 0 0 0 280 0" stroke-width="1.5"/><path d="M150 0A50 50 0 0 0 250 0" stroke-width="1"/></g>`;
    return s;
  }
  function lantern(id, x, len, size) {
    const y = len;
    return (
      `<g transform="translate(${x} 0)"><path d="M0 0V${y}" stroke="url(#${id}gold)" stroke-width="1"/>` +
      `<circle cx="0" cy="${y + size * 0.9}" r="${size * 1.6}" fill="#ffd98a" opacity=".22" filter="url(#${id}soft)"/>` +
      `<g transform="translate(0 ${y})" fill="url(#${id}gold)"><path d="M-${size * 0.25} 0H${size * 0.25}L${size * 0.4} ${size * 0.25}H-${size * 0.4}Z"/>` +
      `<path d="M-${size * 0.55} ${size * 0.3}H${size * 0.55}L${size * 0.4} ${size * 1.55}H-${size * 0.4}Z" opacity=".95"/>` +
      `<path d="M-${size * 0.3} ${size * 0.45}H${size * 0.3}L${size * 0.22} ${size * 1.4}H-${size * 0.22}Z" fill="#fff3c9" opacity=".75"/>` +
      `<path d="M-${size * 0.45} ${size * 1.6}H${size * 0.45}L0 ${size * 2.1}Z"/></g></g>`
    );
  }
  function wash(id, colors, seed) {
    const R = rng(seed);
    let s = `<g filter="url(#${id}soft)" opacity=".7">`;
    colors.forEach((c, i) => {
      s += `<ellipse cx="${f(60 + R() * 280)}" cy="${f(i % 2 ? 420 + R() * 260 : 40 + R() * 200)}" rx="${f(90 + R() * 80)}" ry="${f(60 + R() * 60)}" fill="${c}"/>`;
    });
    return s + `</g>`;
  }
  /** Fine-line olive branch in a corner (Minimal Ivory): two arching stems with outlined leaves. */
  function lineCorner(pos, color, seed) {
    const R = rng(seed);
    const branch = (x, y, len, ang, n) => {
      let g = `<g transform="translate(${x} ${y}) rotate(${ang})"><path d="M0 0Q${f(len * 0.5)} ${f(-len * 0.12)} ${len} 0"/>`;
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        const px = len * t;
        const py = -len * 0.12 * Math.sin(Math.PI * t) * 0.9;
        const l = (1 - t * 0.5) * 30;
        const side = i % 2 ? -1 : 1;
        g += `<path transform="translate(${f(px)} ${f(py)}) rotate(${f(side * (38 + R() * 14))})" d="M0 0C${f(l * 0.3)} ${f(-l * 0.28)} ${f(l * 0.75)} ${f(-l * 0.28)} ${f(l)} 0C${f(l * 0.75)} ${f(l * 0.28)} ${f(l * 0.3)} ${f(l * 0.28)} 0 0Z"/>`;
      }
      return g + `</g>`;
    };
    let dots = '';
    for (let i = 0; i < 6; i++) dots += `<circle cx="${f(150 + R() * 80)}" cy="${f(30 + R() * 50)}" r="${f(1.4 + R())}" fill="${color}" stroke="none"/>`;
    const svg =
      `<svg class="inv-bq__svg" viewBox="-12 -12 284 284" aria-hidden="true" focusable="false"><g fill="none" stroke="${color}" stroke-width="1.05" stroke-linecap="round" opacity=".6">` +
      branch(14, 22, 236, 8, 9) + branch(22, 14, 226, 80, 9) + branch(30, 30, 150, 42, 6) + `</g><g opacity=".45">${dots}</g></svg>`;
    return `<div class="inv-bq inv-bq--line inv-bq--${pos}"><div class="inv-bq__sway">${svg}</div></div>`;
  }

  /* ---------- Full cover compositions (viewBox 400 x 760) ---------- */
  function svgWrap(id, pal, body, cls = '') {
    return `<svg class="inv-art__svg ${cls}" viewBox="0 0 400 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${defs(id, pal)}${body}</svg>`;
  }
  const COVERS = {
    deco: () => {
      const id = nid();
      const arch = (inset, sw, op) =>
        `<path d="M${40 + inset} 720V${250 + inset}A${160 - inset} ${160 - inset} 0 0 1 ${360 - inset} ${250 + inset}V720" fill="none" stroke="url(#${id}gold)" stroke-width="${sw}" opacity="${op}"/>`;
      let rays = '';
      for (let i = 1; i < 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        rays += `<path d="M200 250L${f(200 + Math.cos(a) * 140)} ${f(250 + Math.sin(a) * 140)}" />`;
      }
      return svgWrap(
        id,
        PAL.blush,
        `<radialGradient id="${id}glow" cx=".5" cy=".42" r=".5"><stop offset="0" stop-color="#f3d99a" stop-opacity=".22"/><stop offset="1" stop-color="#f3d99a" stop-opacity="0"/></radialGradient>` +
          `<rect width="400" height="760" fill="url(#${id}glow)"/>` +
          arch(0, 1.4, 0.9) + arch(10, 0.7, 0.6) + arch(22, 0.5, 0.35) +
          `<g stroke="url(#${id}gold)" stroke-width=".6" opacity=".35">${rays}</g>` +
          `<path d="M178 92L200 70L222 92L200 114Z" fill="none" stroke="url(#${id}gold)" stroke-width="1"/><path d="M193 92L200 85L207 92L200 99Z" fill="url(#${id}gold)"/>` +
          `<g fill="none" stroke="url(#${id}gold)" stroke-width="1" opacity=".8"><path d="M40 720H120M280 720H360M60 735H340"/></g>`
      );
    },
    gardenFloral: () => corner('tl', PAL.blush, 11, { kind: 'peony' }) + corner('br', PAL.blush, 23) + corner('tr', PAL.blush, 29, { kind: 'rose' }, 'sm'),
    vintageRose: () => {
      const id = nid();
      return svgWrap(
        id,
        PAL.crimson,
        `<g transform="translate(30 52)">${ovalFrame(id, 340, 640)}</g>`
      ) + corner('bl', PAL.crimson, 5, { gold: true }) + corner('tr', PAL.crimson, 9, { kind: 'peony', gold: true });
    },
    watercolor: () => {
      const id = nid();
      return svgWrap(
        id,
        PAL.peach,
        wash(id, ['#f7cfc4', '#e8d4ee', '#fbe3c8', '#d9e6d2', '#f3c6cf'], 7)
      ) + corner('tl', PAL.peach, 31, { kind: 'peony' }) + corner('br', PAL.peach, 37);
    },
    navyOval: () => {
      const id = nid();
      return svgWrap(
        id,
        PAL.ivory,
        `<g transform="translate(30 52)">${ovalFrame(id, 340, 640)}</g>`
      ) + corner('tr', PAL.ivory, 13, { kind: 'hydrangea', gold: true }) + corner('bl', PAL.ivory, 17, { kind: 'hydrangea', gold: true });
    },
    lanterns: () => {
      const id = nid();
      return svgWrap(id, PAL.blush, lantern(id, 70, 70, 22) + lantern(id, 130, 30, 16) + lantern(id, 270, 40, 18) + lantern(id, 330, 85, 24));
    },
    botanical: (th) => lineCorner('tl', th.text || '#2b2824', 3) + lineCorner('br', th.text || '#2b2824', 8),
  };

  /** Small corner sprig used on alternate sections. */
  function sprig(kind) {
    const pal = PAL[kind] || PAL.blush;
    const gold = kind === 'crimson' || kind === 'ivory';
    return `<div class="inv-bq__sway">${bouquetSVG(pal, 41, { kind: kind === 'ivory' ? 'hydrangea' : 'rose', gold })}</div>`;
  }

  /* ---------- Monograms: initials inside a template-specific emblem ---------- */
  function monogram(kind, a, b) {
    const id = nid();
    const A = String(a || '').trim().charAt(0).toUpperCase();
    const B = String(b || '').trim().charAt(0).toUpperCase();
    const g = `url(#${id}g)`;
    let frame = '';
    if (kind === 'deco') {
      const oct = (r) => {
        let d = '';
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI / 8) * (2 * i + 1);
          d += (i ? 'L' : 'M') + f(60 + Math.cos(ang) * r) + ' ' + f(60 + Math.sin(ang) * r);
        }
        return d + 'Z';
      };
      frame = `<path d="${oct(56)}" stroke="${g}" stroke-width="1.4"/><path d="${oct(50)}" stroke="${g}" stroke-width=".6"/><path d="M60 0V8M60 112V120M0 60H8M112 60H120" stroke="${g}" stroke-width="1"/>`;
    } else if (kind === 'circle') {
      frame = `<circle cx="60" cy="60" r="56" stroke="currentColor" stroke-width=".8"/><circle cx="60" cy="60" r="52" stroke="currentColor" stroke-width=".4"/>`;
    } else if (kind === 'wreath') {
      let leaves = '';
      for (let i = 0; i < 14; i++) {
        const ang = Math.PI * 0.62 + (i / 13) * Math.PI * 0.86;
        [1, -1].forEach((side) => {
          const t2 = side === 1 ? ang : Math.PI - ang;
          const x = 60 + Math.cos(t2) * 50;
          const y = 60 + Math.sin(t2) * 50;
          const rot = (t2 * 180) / Math.PI + (side === 1 ? 70 : -70);
          leaves += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="6" ry="2.4" transform="rotate(${f(rot)} ${f(x)} ${f(y)})"/>`;
        });
      }
      frame = `<g fill="currentColor" opacity=".8">${leaves}</g>`;
    } else if (kind === 'diamond') {
      frame = `<path d="M60 4L116 60L60 116L4 60Z" stroke="${g}" stroke-width="1.2"/><path d="M60 12L108 60L60 108L12 60Z" stroke="${g}" stroke-width=".5"/><g fill="${g}"><circle cx="60" cy="4" r="2.5"/><circle cx="116" cy="60" r="2.5"/><circle cx="60" cy="116" r="2.5"/><circle cx="4" cy="60" r="2.5"/></g>`;
    } else if (kind === 'star') {
      frame = `<rect x="20" y="20" width="80" height="80" stroke="${g}" stroke-width="1"/><rect x="20" y="20" width="80" height="80" transform="rotate(45 60 60)" stroke="${g}" stroke-width="1"/><circle cx="60" cy="60" r="34" stroke="${g}" stroke-width=".5"/>`;
    } else if (kind === 'oval') {
      let beads = '';
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        beads += `<circle cx="${f(60 + Math.cos(ang) * 40)}" cy="${f(60 + Math.sin(ang) * 54)}" r="1"/>`;
      }
      frame = `<ellipse cx="60" cy="60" rx="46" ry="58" stroke="${g}" stroke-width="1.3"/><g fill="${g}">${beads}</g>`;
    } else if (kind === 'celestial') {
      let stars = '';
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const r = i % 2 ? 1 : 1.8;
        stars += `<circle cx="${f(60 + Math.cos(ang) * 54)}" cy="${f(60 + Math.sin(ang) * 54)}" r="${r}"/>`;
      }
      frame = `<circle cx="60" cy="60" r="47" stroke="${g}" stroke-width="1"/><g fill="${g}">${stars}</g><path d="M66 6A8 8 0 1 1 54 6A6 6 0 1 0 66 6Z" fill="${g}" transform="translate(0 -2)"/>`;
    } else if (kind === 'rule') {
      frame = `<path d="M18 30H102M18 92H102" stroke="currentColor" stroke-width=".8"/>`;
    }
    return (
      `<svg class="inv-mono__svg" viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">` +
      `<defs><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9c7a3a"/><stop offset=".35" stop-color="#ecd594"/><stop offset=".6" stop-color="#b48a3c"/><stop offset="1" stop-color="#f1dea4"/></linearGradient></defs>` +
      frame +
      `<text x="60" y="${kind === 'rule' ? 72 : 70}" text-anchor="middle" fill="currentColor" style="font-family:var(--f-script);font-size:${kind === 'rule' ? 36 : 34}px">${A}<tspan font-size="${kind === 'rule' ? 20 : 18}" dx="2" dy="-2">&amp;</tspan><tspan dx="2" dy="2">${B}</tspan></text>` +
      `</svg>`
    );
  }

  function cover(name, theme) {
    const fn = COVERS[name];
    return fn ? fn(theme || {}) : '';
  }

  SK.Art = { cover, sprig, monogram, PAL };
})();
