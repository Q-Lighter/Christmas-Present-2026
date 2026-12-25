// Procedural canvas textures: wood, stone, paper, metal, sky, sprites, nameplate.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canvasTex(canvas, { srgb = false, repeat = null, aniso = 4, wrap = true, name = '' } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (name) t.name = name;
  t.needsUpdate = true;
  return t;
}

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function mix3(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Seeded, tileable-ish value noise. */
export function makeValueNoise(seed) {
  const rnd = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) vals[i] = rnd();

  const v = (x, y) => vals[perm[(perm[x & 255] + (y & 255)) & 511] & 255];

  return function noise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const vv = yf * yf * (3 - 2 * yf);
    const a = v(xi, yi);
    const b = v(xi + 1, yi);
    const c = v(xi, yi + 1);
    const d = v(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), vv);
  };
}

export function fbm(noise, x, y, oct = 4, lac = 2.03, gain = 0.5) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise(x * freq, y * freq);
    norm += amp;
    amp *= gain;
    freq *= lac;
  }
  return sum / norm;
}

/* ------------------------------------------------------------------ */
/* Wood                                                                */
/* ------------------------------------------------------------------ */

/**
 * Wood with colour, roughness and bump maps. Grain runs along V (vertical).
 */
export function makeWood({
  seed = 1,
  size = 512,
  base = [86, 52, 28],
  dark = [28, 15, 8],
  hi = [146, 92, 50],
  rings = 6,
  stretch = 1.3,
  contrast = 1,
  roughBase = 0.5,
  roughSpan = 0.32,
  aniso = 8,
  name = 'wood',
} = {}) {
  const rnd = mulberry32(seed * 31 + 7);
  const nA = makeValueNoise(seed * 7919 + 13);
  const nB = makeValueNoise(seed * 104729 + 71);
  const col = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const cg = col.getContext('2d');
  const rg = rough.getContext('2d');
  const bg = bump.getContext('2d');
  const cimg = cg.createImageData(size, size);
  const rimg = rg.createImageData(size, size);
  const bimg = bg.createImageData(size, size);
  const off = rnd() * 80;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = fbm(nB, u * 2.4 + off, v * 1.1, 3) - 0.5;
      const long = fbm(nA, u * 11 + warp * 3.4 + off, v * stretch, 4);
      const fine = fbm(nB, u * 44 + warp * 7, v * 3.2 + off, 2);
      const ring = 0.5 + 0.5 * Math.sin((u * rings + warp * 3.0 + long * 0.9) * Math.PI * 2);
      let h = long * 0.5 + ring * 0.32 + fine * 0.18;
      h = clamp01((h - 0.5) * contrast + 0.5);

      const k = clamp01((h - 0.22) / 0.56);
      const kk = k * k * (3 - 2 * k);
      let c = mix3(dark, base, kk);
      const hk = Math.pow(clamp01((h - 0.64) / 0.36), 2) * 0.6;
      c = mix3(c, hi, hk);
      if (rnd() > 0.988) c = [c[0] * 0.68, c[1] * 0.66, c[2] * 0.64];

      const i = (y * size + x) * 4;
      cimg.data[i] = c[0];
      cimg.data[i + 1] = c[1];
      cimg.data[i + 2] = c[2];
      cimg.data[i + 3] = 255;

      const rv = clamp01(roughBase + (0.5 - h) * roughSpan * 2) * 255;
      rimg.data[i] = rv;
      rimg.data[i + 1] = rv;
      rimg.data[i + 2] = rv;
      rimg.data[i + 3] = 255;

      const bv = h * 255;
      bimg.data[i] = bv;
      bimg.data[i + 1] = bv;
      bimg.data[i + 2] = bv;
      bimg.data[i + 3] = 255;
    }
  }
  cg.putImageData(cimg, 0, 0);
  rg.putImageData(rimg, 0, 0);
  bg.putImageData(bimg, 0, 0);

  return {
    map: canvasTex(col, { srgb: true, aniso, name: name + '-col' }),
    roughnessMap: canvasTex(rough, { aniso: 4, name: name + '-rough' }),
    bumpMap: canvasTex(bump, { aniso: 4, name: name + '-bump' }),
  };
}

/* ------------------------------------------------------------------ */
/* Stone                                                               */
/* ------------------------------------------------------------------ */

export function makeStone({ seed = 5, size = 384, aniso = 4 } = {}) {
  const nA = makeValueNoise(seed * 131 + 5);
  const nB = makeValueNoise(seed * 733 + 11);
  const rnd = mulberry32(seed * 977);
  const col = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const cg = col.getContext('2d');
  const bg = bump.getContext('2d');
  const cimg = cg.createImageData(size, size);
  const bimg = bg.createImageData(size, size);
  const off = rnd() * 50;
  const dark = [54, 49, 46];
  const base = [112, 104, 96];
  const hi = [156, 146, 132];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const big = fbm(nA, u * 3.2 + off, v * 3.2 + off, 4);
      const fine = fbm(nB, u * 14 + off, v * 14 + off, 3);
      let h = clamp01(big * 0.68 + fine * 0.32);
      h = clamp01((h - 0.5) * 1.5 + 0.5);
      let c = mix3(dark, base, clamp01(h * 1.25));
      c = mix3(c, hi, Math.pow(clamp01((h - 0.6) / 0.4), 2) * 0.7);
      const sp = rnd();
      if (sp > 0.975) c = mix3(c, [40, 36, 34], 0.5);
      else if (sp < 0.02) c = mix3(c, [190, 180, 164], 0.45);
      const i = (y * size + x) * 4;
      cimg.data[i] = c[0];
      cimg.data[i + 1] = c[1];
      cimg.data[i + 2] = c[2];
      cimg.data[i + 3] = 255;
      const bv = h * 255;
      bimg.data[i] = bv;
      bimg.data[i + 1] = bv;
      bimg.data[i + 2] = bv;
      bimg.data[i + 3] = 255;
    }
  }
  cg.putImageData(cimg, 0, 0);
  bg.putImageData(bimg, 0, 0);
  return {
    map: canvasTex(col, { srgb: true, aniso, name: 'stone-col' }),
    bumpMap: canvasTex(bump, { aniso: 4, name: 'stone-bump' }),
  };
}

/* ------------------------------------------------------------------ */
/* Paper (parchment envelope)                                          */
/* ------------------------------------------------------------------ */

export function makePaper({ seed = 9, size = 256, aniso = 4 } = {}) {
  const rnd = mulberry32(seed);
  const n = makeValueNoise(seed * 53 + 1);
  const col = makeCanvas(size, size);
  const g = col.getContext('2d');
  g.fillStyle = '#f1e5cc';
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = fbm(n, (x / size) * 6, (y / size) * 6, 3) - 0.5;
      const i = (y * size + x) * 4;
      const d = f * 26;
      img.data[i] = clamp01((img.data[i] + d) / 255) * 255;
      img.data[i + 1] = clamp01((img.data[i + 1] + d) / 255) * 255;
      img.data[i + 2] = clamp01((img.data[i + 2] + d * 1.1) / 255) * 255;
    }
  }
  g.putImageData(img, 0, 0);
  // fibres
  for (let i = 0; i < 260; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 4 + rnd() * 14;
    const a = rnd() * Math.PI;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(160,130,86,0.18)' : 'rgba(255,248,230,0.28)';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  return canvasTex(col, { srgb: true, aniso, name: 'paper' });
}

/* ------------------------------------------------------------------ */
/* Sprites                                                             */
/* ------------------------------------------------------------------ */

export function makeSnowSprite(size = 64) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.28, 'rgba(255,255,255,0.92)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.34)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return canvasTex(c, { srgb: true, wrap: false, aniso: 1, name: 'snow' });
}

export function makeGlowSprite(size = 128, inner = 'rgba(255,255,255,0.95)') {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const r = size / 2;
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.22, 'rgba(255,255,255,0.5)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return canvasTex(c, { srgb: true, wrap: false, aniso: 1, name: 'glow' });
}

/* ------------------------------------------------------------------ */
/* Dawn window sky                                                     */
/* ------------------------------------------------------------------ */

export function makeSkyTexture(w = 256, h = 320) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const rnd = mulberry32(77);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#091226');
  sky.addColorStop(0.28, '#142448');
  sky.addColorStop(0.52, '#31446f');
  sky.addColorStop(0.68, '#8a6270');
  sky.addColorStop(0.78, '#d9946f');
  sky.addColorStop(0.86, '#f2c191');
  sky.addColorStop(0.9, '#c8d2e6');
  sky.addColorStop(1, '#9fb0cf');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // soft sun glow low on the horizon
  const sun = g.createRadialGradient(w * 0.62, h * 0.86, 2, w * 0.62, h * 0.86, w * 0.4);
  sun.addColorStop(0, 'rgba(255,226,178,0.85)');
  sun.addColorStop(0.4, 'rgba(255,190,130,0.3)');
  sun.addColorStop(1, 'rgba(255,190,130,0)');
  g.fillStyle = sun;
  g.fillRect(0, 0, w, h);

  // snowy ground
  const grd = g.createLinearGradient(0, h * 0.87, 0, h);
  grd.addColorStop(0, '#e6ecf8');
  grd.addColorStop(1, '#aab9d6');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, h * 0.88);
  g.quadraticCurveTo(w * 0.3, h * 0.855, w * 0.55, h * 0.885);
  g.quadraticCurveTo(w * 0.8, h * 0.9, w, h * 0.87);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();

  // pine silhouettes
  g.fillStyle = 'rgba(8,14,26,0.92)';
  const pines = [
    [0.1, 0.9, 0.1, 0.3],
    [0.24, 0.88, 0.12, 0.4],
    [0.42, 0.9, 0.085, 0.24],
    [0.86, 0.87, 0.14, 0.42],
    [0.98, 0.88, 0.1, 0.3],
  ];
  for (const [px, py, pw, ph] of pines) {
    const x = px * w;
    const baseY = py * h;
    const top = (py - ph) * h;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + pw * w * 0.55, baseY);
    g.lineTo(x - pw * w * 0.55, baseY);
    g.closePath();
    g.fill();
    g.fillRect(x - 2, baseY - 2, 4, h * 0.03);
  }
  // drifting snow flecks
  g.fillStyle = 'rgba(235,242,255,0.55)';
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y = rnd() * h * 0.86;
    const r = 0.5 + rnd() * 1.2;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return canvasTex(c, { srgb: true, wrap: false, aniso: 4, name: 'sky' });
}

/* ------------------------------------------------------------------ */
/* Wax seal "J" decal                                                  */
/* ------------------------------------------------------------------ */

export function makeSealDecal(size = 256) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // pressed inner ring
  g.strokeStyle = 'rgba(58,4,5,0.55)';
  g.lineWidth = size * 0.026;
  g.beginPath();
  g.arc(cx, cy, size * 0.4, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255,150,130,0.22)';
  g.lineWidth = size * 0.012;
  g.beginPath();
  g.arc(cx + 1.5, cy + 2, size * 0.4, 0, Math.PI * 2);
  g.stroke();

  const font = `700 ${Math.round(size * 0.6)}px Cinzel, Georgia, serif`;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const ty = cy + size * 0.035;

  // raised-light then recessed letter
  g.fillStyle = 'rgba(255,176,150,0.62)';
  g.fillText('J', cx - size * 0.014, ty - size * 0.014);
  g.fillStyle = 'rgba(34,0,0,0.7)';
  g.fillText('J', cx + size * 0.016, ty + size * 0.018);
  const grd = g.createLinearGradient(0, cy - size * 0.3, 0, cy + size * 0.3);
  grd.addColorStop(0, '#5e080b');
  grd.addColorStop(0.55, '#430507');
  grd.addColorStop(1, '#6f0b0e');
  g.fillStyle = grd;
  g.fillText('J', cx, ty);

  return canvasTex(c, { srgb: true, wrap: false, aniso: 8, name: 'seal-J' });
}

/* ------------------------------------------------------------------ */
/* Nameplate (brushed brass with optional engraved name)               */
/* ------------------------------------------------------------------ */

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

export function createNameplate(aniso = 8) {
  const W = 1024;
  const H = 368;
  const col = makeCanvas(W, H);
  const rough = makeCanvas(W, H);
  const bump = makeCanvas(W, H);
  const cg = col.getContext('2d');
  const rg = rough.getContext('2d');
  const bg = bump.getContext('2d');

  const baseCol = makeCanvas(W, H);
  const baseRough = makeCanvas(W, H);
  const baseBump = makeCanvas(W, H);
  const rnd = mulberry32(4242);

  // ---- static base layers ----
  {
    const g = baseCol.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#f0cd84');
    grad.addColorStop(0.16, '#ffe8ae');
    grad.addColorStop(0.46, '#f2cd80');
    grad.addColorStop(0.8, '#d9a854');
    grad.addColorStop(1, '#b98a3e');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    const sheen = g.createLinearGradient(0, 0, W, H);
    sheen.addColorStop(0, 'rgba(255,246,214,0.24)');
    sheen.addColorStop(0.32, 'rgba(255,246,214,0)');
    sheen.addColorStop(0.58, 'rgba(255,240,200,0.16)');
    sheen.addColorStop(1, 'rgba(56,32,8,0.22)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, W, H);

    // brushed horizontal lines
    for (let i = 0; i < 2400; i++) {
      const y = rnd() * H;
      const x0 = rnd() * W;
      const len = 50 + rnd() * 420;
      const light = rnd() > 0.5;
      g.strokeStyle = light
        ? `rgba(255,240,200,${0.03 + rnd() * 0.09})`
        : `rgba(66,40,10,${0.03 + rnd() * 0.08})`;
      g.lineWidth = 0.6 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x0 + len, y + (rnd() - 0.5) * 1.6);
      g.stroke();
    }

    // soft edge shading
    const edge = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    edge.addColorStop(0, 'rgba(46,26,6,0)');
    edge.addColorStop(1, 'rgba(40,22,4,0.46)');
    g.fillStyle = edge;
    g.fillRect(0, 0, W, H);

    // engraved border line
    g.lineJoin = 'round';
    roundRectPath(g, 22 + 2.5, 20 + 3, W - 52, H - 52, 26);
    g.strokeStyle = 'rgba(255,242,198,0.55)';
    g.lineWidth = 5;
    g.stroke();
    roundRectPath(g, 22, 20, W - 52, H - 52, 26);
    g.strokeStyle = 'rgba(62,36,8,0.82)';
    g.lineWidth = 5;
    g.stroke();
  }
  {
    const g = baseRough.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#343434');
    grad.addColorStop(0.5, '#3e3e3e');
    grad.addColorStop(1, '#303030');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) {
      const y = rnd() * H;
      const x0 = rnd() * W;
      const len = 60 + rnd() * 420;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      g.lineWidth = 0.6 + rnd();
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x0 + len, y);
      g.stroke();
    }
    roundRectPath(g, 22, 20, W - 52, H - 52, 26);
    g.strokeStyle = 'rgba(205,205,205,0.95)';
    g.lineWidth = 6;
    g.stroke();
  }
  {
    const g = baseBump.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) {
      const y = rnd() * H;
      const x0 = rnd() * W;
      const len = 60 + rnd() * 420;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(160,160,160,0.16)' : 'rgba(96,96,96,0.16)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(x0 + len, y);
      g.stroke();
    }
    roundRectPath(g, 22, 20, W - 52, H - 52, 26);
    g.strokeStyle = 'rgba(24,24,24,0.96)';
    g.lineWidth = 6;
    g.stroke();
  }

  const tex = {
    color: canvasTex(col, { srgb: true, wrap: false, aniso, name: 'plate-col' }),
    rough: canvasTex(rough, { wrap: false, aniso: 4, name: 'plate-rough' }),
    bump: canvasTex(bump, { wrap: false, aniso: 4, name: 'plate-bump' }),
  };

  let lastKey = '';

  function paint(name = '', progress = 0) {
    const key = `${name}|${progress.toFixed(3)}`;
    if (key === lastKey) return;
    lastKey = key;

    cg.drawImage(baseCol, 0, 0);
    rg.drawImage(baseRough, 0, 0);
    bg.drawImage(baseBump, 0, 0);

    if (name && progress > 0.001) {
      const cx = W / 2;
      const cy = H / 2 + 4;
      const fontOf = (fs) => `600 ${fs}px Cinzel, "Cormorant Garamond", Georgia, serif`;
      const spacingOf = (fs) => `${Math.round(fs * 0.07)}px`;
      const measure = (fs) => {
        cg.font = fontOf(fs);
        if ('letterSpacing' in cg) cg.letterSpacing = spacingOf(fs);
        return cg.measureText(name).width;
      };
      let fs = 124;
      while (fs > 40 && measure(fs) > W - 170) fs -= 2;

      const clipHalf = (W / 2) * progress;
      const contexts = [
        [cg, Math.min(1, Math.max(0.1, progress * 1.6))],
        [rg, 1],
        [bg, 1],
      ];
      for (const [g, alpha] of contexts) {
        g.save();
        g.beginPath();
        g.rect(cx - clipHalf, 0, clipHalf * 2, H);
        g.clip();
        g.font = fontOf(fs);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if ('letterSpacing' in g) g.letterSpacing = spacingOf(fs);
        g.globalAlpha = alpha;
        if (g === cg) {
          // engraved: shadowed upper-left edge, light lower-right lip, dark recessed fill
          g.fillStyle = 'rgba(38,20,4,0.55)';
          g.fillText(name, cx - fs * 0.018, cy - fs * 0.02);
          g.fillStyle = 'rgba(255,240,198,0.62)';
          g.fillText(name, cx + fs * 0.022, cy + fs * 0.022);
          const grd = g.createLinearGradient(0, cy - fs * 0.62, 0, cy + fs * 0.66);
          grd.addColorStop(0, '#3a2208');
          grd.addColorStop(0.5, '#2a1704');
          grd.addColorStop(1, '#52340d');
          g.fillStyle = grd;
          g.fillText(name, cx, cy);
        } else if (g === rg) {
          g.fillStyle = 'rgba(212,212,212,0.96)';
          g.fillText(name, cx, cy);
        } else {
          g.fillStyle = 'rgba(26,26,26,0.98)';
          g.fillText(name, cx, cy);
        }
        g.restore();
      }
    }
    tex.color.needsUpdate = true;
    tex.rough.needsUpdate = true;
    tex.bump.needsUpdate = true;
  }

  paint('', 0);
  return { paint, ...tex, width: W, height: H };
}
