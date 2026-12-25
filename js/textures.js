import * as THREE from 'three';
import { TAU, clamp, lerp, mulberry32, smoothstep } from './utils/math.js';

const TAU_F = TAU;

export function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function canvasTexture(canvas, options = {}) {
  const {
    srgb = true,
    repeat = null,
    anisotropy = 4,
    wrap = THREE.RepeatWrapping,
    flipY = true
  } = options;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = wrap;
  texture.wrapT = wrap;
  if (repeat) texture.repeat.set(repeat[0], repeat[1]);
  texture.anisotropy = anisotropy;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.flipY = flipY;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Turn a greyscale height/bump canvas into a tangent-space normal map
 * canvas. Neighbours wrap, so tiling wood and metal textures stay seamless.
 */
export function heightToNormalCanvas(srcCanvas, strength = 2.2) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const src = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const heightAt = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (heightAt(x + 1, y) - heightAt(x - 1, y)) * strength;
      const dy = (heightAt(x, y + 1) - heightAt(x, y - 1)) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * w + x) * 4;
      img.data[idx] = byte(((-dx * inv) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = byte(((-dy * inv) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = byte(((inv) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/* ---------------- Deterministic value noise ---------------- */

function hash2(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function vnoise(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, seed = 1, octaves = 3) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * vnoise(x * freq, y * freq, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16)
  ];
}

function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function byte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/* ---------------- Procedural wood ---------------- */

export function createWoodCanvases(options = {}) {
  const {
    w = 768,
    h = 384,
    seed = 1,
    palette = ['#2c1308', '#633014', '#8f4c20'],
    grain = 24,
    vertical = false,
    bend = 4.2,
    knots = [],
    roughBase = 110,
    roughSpread = 70,
    contrast = 1,
    streakFreq = 52
  } = options;

  const colorCanvas = makeCanvas(w, h);
  const roughCanvas = makeCanvas(w, h);
  const bumpCanvas = makeCanvas(w, h);
  const cctx = colorCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const cimg = cctx.createImageData(w, h);
  const rimg = rctx.createImageData(w, h);
  const bimg = bctx.createImageData(w, h);

  const dark = hexToRgb(palette[0]);
  const mid = hexToRgb(palette[1]);
  const light = hexToRgb(palette[2]);
  const aspect = w / h;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const along = vertical ? v : u;
      const across = vertical ? u : v;

      const warp =
        (fbm(along * 2.2, across * 1.8, seed, 3) - 0.5) * 2.0 +
        (fbm(along * 6.4, across * 7.2, seed + 13, 2) - 0.5) * 0.5;

      let coord = across * grain + warp * 2.1;
      let knotShade = 0;

      for (let k = 0; k < knots.length; k++) {
        const knot = knots[k];
        const dx = (u - knot.x) * aspect;
        const dy = v - knot.y;
        const rr = Math.sqrt(dx * dx + dy * dy);
        const influence = 1 - smoothstep(0, knot.r * 2.3, rr);
        if (influence > 0.001) {
          const rings = Math.sin(rr * knot.rings + warp * 3.0);
          coord += rings * influence * 2.4;
          knotShade += influence * (0.3 + 0.35 * Math.sin(rr * knot.rings * 1.7));
        }
      }

      const phase = coord * TAU_F;
      const band = 0.5 + 0.5 * Math.sin(phase);
      const band2 = 0.5 + 0.5 * Math.sin(phase * 2.7 + fbm(along * 3.0, across * 9.0, seed + 7, 2) * 4.0);
      const t = clamp((band * 0.72 + band2 * 0.28 - 0.06) * contrast, 0, 1);

      let col = t < 0.58 ? mixRgb(dark, mid, t / 0.58) : mixRgb(mid, light, (t - 0.58) / 0.42);

      const streak = fbm(along * 2.3, across * streakFreq, seed + 9, 2);
      const shade = (0.8 + 0.36 * streak + 0.18 * (band2 - 0.5)) * (1 - knotShade * 0.32);
      col = [col[0] * shade * 1.03, col[1] * shade, col[2] * shade * 0.95];

      const idx = (y * w + x) * 4;
      cimg.data[idx] = byte(col[0]);
      cimg.data[idx + 1] = byte(col[1]);
      cimg.data[idx + 2] = byte(col[2]);
      cimg.data[idx + 3] = 255;

      const rough = clamp((roughBase + (1 - t) * roughSpread + (streak - 0.5) * 34) / 255, 0.12, 0.95);
      const rb = byte(rough * 255);
      rimg.data[idx] = rb;
      rimg.data[idx + 1] = rb;
      rimg.data[idx + 2] = rb;
      rimg.data[idx + 3] = 255;

      const bump = byte(74 + t * 140 + (streak - 0.5) * 34);
      bimg.data[idx] = bump;
      bimg.data[idx + 1] = bump;
      bimg.data[idx + 2] = bump;
      bimg.data[idx + 3] = 255;
    }
  }

  cctx.putImageData(cimg, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  return { color: colorCanvas, roughness: roughCanvas, bump: bumpCanvas };
}

export function createWoodSet(options = {}, anisotropy = 4) {
  const canvases = createWoodCanvases(options);
  const repeat = options.repeat || [1, 1];
  const set = {
    map: canvasTexture(canvases.color, { srgb: true, repeat, anisotropy }),
    roughnessMap: canvasTexture(canvases.roughness, { srgb: false, repeat, anisotropy }),
    bumpMap: canvasTexture(canvases.bump, { srgb: false, repeat, anisotropy }),
    canvases
  };
  // Only the visible hero woods pay for a normal map at start-up.
  if (options.normalStrength) {
    set.normalMap = canvasTexture(
      heightToNormalCanvas(canvases.bump, options.normalStrength),
      { srgb: false, repeat, anisotropy }
    );
  }
  return set;
}

/* ---------------- Brushed / metal noise ---------------- */

export function createBrushedCanvases(size = 256, seed = 5) {
  const roughCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const rctx = roughCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const rimg = rctx.createImageData(size, size);
  const bimg = bctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const streak =
        (vnoise(u * 2.4, v * 92, seed) - 0.5) * 0.8 +
        (vnoise(u * 6.0, v * 220, seed + 3) - 0.5) * 0.32;
      const blotch = (fbm(u * 3.0, v * 3.0, seed + 11, 2) - 0.5) * 0.3;
      const rough = clamp(0.34 + streak * 0.34 + blotch * 0.24, 0.12, 0.78);
      const bump = clamp(0.5 + streak * 0.6 + blotch * 0.2, 0, 1);
      const idx = (y * size + x) * 4;
      const rb = byte(rough * 255);
      const bb = byte(bump * 255);
      rimg.data[idx] = rb;
      rimg.data[idx + 1] = rb;
      rimg.data[idx + 2] = rb;
      rimg.data[idx + 3] = 255;
      bimg.data[idx] = bb;
      bimg.data[idx + 1] = bb;
      bimg.data[idx + 2] = bb;
      bimg.data[idx + 3] = 255;
    }
  }

  rctx.putImageData(rimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  return { roughness: roughCanvas, bump: bumpCanvas };
}

export function createBrushedSet(size = 256, seed = 5, anisotropy = 4, repeat = [1, 1]) {
  const canvases = createBrushedCanvases(size, seed);
  return {
    roughnessMap: canvasTexture(canvases.roughness, { srgb: false, repeat, anisotropy }),
    bumpMap: canvasTexture(canvases.bump, { srgb: false, repeat, anisotropy })
  };
}

/* ---------------- Parchment ---------------- */

export function createParchmentCanvas(w = 640, h = 880, seed = 3, heavy = true) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const low = [224, 202, 160];
  const high = [246, 231, 201];

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const n1 = fbm(u * 3.1, v * 3.1, seed, 3);
      const n2 = fbm(u * 10, v * 10, seed + 9, 2);
      const fibreA = vnoise(u * 150, v * 6, seed + 21) - 0.5;
      const fibreB = vnoise(u * 6, v * 150, seed + 31) - 0.5;
      const mix = clamp(0.3 + n1 * 0.58 + n2 * 0.22, 0, 1);
      const col = mixRgb(low, high, mix);
      const fibre = 1 + fibreA * 0.02 + fibreB * 0.016 + (n2 - 0.5) * 0.075;
      const idx = (y * w + x) * 4;
      img.data[idx] = byte(col[0] * fibre);
      img.data[idx + 1] = byte(col[1] * fibre);
      img.data[idx + 2] = byte(col[2] * (fibre - 0.012));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const min = Math.min(w, h);
  const rnd = mulberry32(seed * 7919 + 13);

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';

  // Tea and water stains (subtle, uneven).
  const stains = heavy ? 10 : 5;
  for (let i = 0; i < stains; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = min * (0.1 + rnd() * 0.23);
    const alpha = (heavy ? 0.06 : 0.045) + rnd() * 0.05;
    const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, r);
    g.addColorStop(0, `rgba(112, 74, 34, ${alpha})`);
    g.addColorStop(0.62, `rgba(132, 92, 48, ${alpha * 0.62})`);
    g.addColorStop(0.88, `rgba(120, 80, 38, ${alpha * 0.4})`);
    g.addColorStop(1, 'rgba(140, 100, 56, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    if (rnd() > 0.62) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * TAU_F);
      ctx.scale(1, 0.7 + rnd() * 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.72 + rnd() * 0.15), 0, TAU_F);
      ctx.strokeStyle = `rgba(102, 66, 30, ${0.022 + rnd() * 0.028})`;
      ctx.lineWidth = Math.max(0.9, min * 0.0032);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Soft vertical fold memory.
  if (heavy) {
    const fold = ctx.createLinearGradient(w * 0.5 - 10, 0, w * 0.5 + 10, 0);
    fold.addColorStop(0, 'rgba(112, 76, 40, 0)');
    fold.addColorStop(0.46, 'rgba(112, 76, 40, 0.09)');
    fold.addColorStop(0.52, 'rgba(255, 246, 224, 0.12)');
    fold.addColorStop(0.6, 'rgba(112, 76, 40, 0)');
    ctx.fillStyle = fold;
    ctx.fillRect(w * 0.5 - 12, 0, 24, h);
  }

  // Aged edges.
  const edge = ctx.createRadialGradient(w * 0.5, h * 0.48, min * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
  edge.addColorStop(0, 'rgba(72, 42, 16, 0)');
  edge.addColorStop(0.66, 'rgba(98, 58, 22, 0.15)');
  edge.addColorStop(0.88, 'rgba(82, 46, 16, 0.36)');
  edge.addColorStop(1, 'rgba(60, 32, 10, 0.52)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Foxing specks and a few larger age spots.
  const specks = heavy ? 150 : 60;
  for (let i = 0; i < specks; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const edgeBias = Math.pow(rnd(), 0.55);
    const px = lerp(x, rnd() > 0.5 ? w * 0.03 : w * 0.97, edgeBias * 0.35);
    const py = lerp(y, rnd() > 0.5 ? h * 0.03 : h * 0.97, edgeBias * 0.35);
    const radius = (0.5 + rnd() * (rnd() > 0.92 ? 4.6 : 1.7)) * (w / 640);
    const g = ctx.createRadialGradient(px, py, 0, px, py, radius);
    g.addColorStop(0, `rgba(112, 68, 28, ${0.1 + rnd() * 0.16})`);
    g.addColorStop(1, 'rgba(112, 68, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  }

  return canvas;
}

/* ---------------- Frosted dawn window view ---------------- */

export function createDawnCanvas(w = 512, h = 704) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(90210);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0c1a3a');
  sky.addColorStop(0.24, '#243a6d');
  sky.addColorStop(0.45, '#666a9f');
  sky.addColorStop(0.59, '#c48e9f');
  sky.addColorStop(0.68, '#f1b69d');
  sky.addColorStop(0.74, '#f8d4b3');
  sky.addColorStop(0.8, '#d7e1ef');
  sky.addColorStop(1, '#a9bcd8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // A few fading stars.
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w;
    const y = rnd() * h * 0.36;
    const a = 0.18 + rnd() * 0.55;
    ctx.fillStyle = `rgba(226, 236, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.7 + rnd() * 1.2, 0, TAU_F);
    ctx.fill();
  }

  // Low winter sun behind the hills.
  const sunX = w * 0.66;
  const sunY = h * 0.69;
  const glow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, w * 0.42);
  glow.addColorStop(0, 'rgba(255, 238, 208, 0.95)');
  glow.addColorStop(0.18, 'rgba(255, 207, 158, 0.6)');
  glow.addColorStop(0.52, 'rgba(248, 164, 124, 0.2)');
  glow.addColorStop(1, 'rgba(248, 150, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Distant snowy ridge lines.
  const ridge = (baseY, amp, color, seed) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) {
      const t = x / w;
      const y = baseY - (fbm(t * 4.5, 0.2, seed, 3) - 0.45) * amp - Math.sin(t * 6.3 + seed) * amp * 0.17;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  ridge(h * 0.72, h * 0.1, 'rgba(74, 92, 136, 0.82)', 5);
  ridge(h * 0.765, h * 0.07, 'rgba(53, 72, 112, 0.92)', 11);

  // Snow field.
  const snow = ctx.createLinearGradient(0, h * 0.76, 0, h);
  snow.addColorStop(0, '#d6e2f2');
  snow.addColorStop(0.45, '#b9cbe4');
  snow.addColorStop(1, '#8ea5c8');
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.79);
  for (let x = 0; x <= w; x += 8) {
    const t = x / w;
    ctx.lineTo(x, h * 0.79 + Math.sin(t * 6.0 + 1.3) * 11 + (fbm(t * 5, 0.5, 23, 2) - 0.5) * 22);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const drawPine = (x, baseY, height, width, color, snowAlpha = 0.5) => {
    const layers = 5;
    ctx.fillStyle = color;
    ctx.fillRect(x - width * 0.035, baseY - height * 0.2, width * 0.07, height * 0.2);
    for (let i = 0; i < layers; i++) {
      const t = i / layers;
      const cy = baseY - height * (0.14 + t * 0.68);
      const half = width * (0.5 - t * 0.34);
      const top = cy - height * 0.27;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x + half, cy + height * 0.07);
      ctx.lineTo(x + half * 0.4, cy + height * 0.02);
      ctx.lineTo(x + half * 0.95, cy + height * 0.14);
      ctx.lineTo(x - half * 0.95, cy + height * 0.14);
      ctx.lineTo(x - half * 0.4, cy + height * 0.02);
      ctx.lineTo(x - half, cy + height * 0.07);
      ctx.closePath();
      ctx.fill();

      if (snowAlpha > 0) {
        ctx.fillStyle = `rgba(223, 234, 249, ${snowAlpha})`;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x - half * 0.92, cy + height * 0.065);
        ctx.lineTo(x - half * 0.35, cy + height * 0.02);
        ctx.closePath();
        ctx.fill();
      }
    }
  };

  // Mid-ground pines.
  const trees = [
    [0.1, 0.82, 0.26, 0.17], [0.2, 0.82, 0.2, 0.13], [0.31, 0.815, 0.24, 0.15],
    [0.76, 0.82, 0.22, 0.14], [0.88, 0.825, 0.28, 0.17], [0.97, 0.83, 0.2, 0.13]
  ];
  for (const [tx, ty, th, tw] of trees) {
    drawPine(tx * w, ty * h, th * h, tw * w, 'rgba(25, 43, 66, 0.94)', 0.42);
  }

  // Large foreground pines framing the dawn.
  drawPine(w * 0.06, h * 0.985, h * 0.54, w * 0.42, '#0d1b2e', 0.52);
  drawPine(w * 0.97, h * 0.99, h * 0.6, w * 0.48, '#0b1729', 0.44);
  drawPine(w * 0.82, h * 0.94, h * 0.32, w * 0.26, '#122238', 0.45);

  // Drift highlights.
  const drift = ctx.createLinearGradient(0, h * 0.86, 0, h);
  drift.addColorStop(0, 'rgba(255, 235, 214, 0.22)');
  drift.addColorStop(1, 'rgba(98, 124, 168, 0.1)');
  ctx.fillStyle = drift;
  ctx.fillRect(0, h * 0.86, w, h * 0.14);

  // Gently falling snow outside.
  for (let i = 0; i < 80; i++) {
    const x = rnd() * w;
    const y = rnd() * h * 0.92;
    const r = 0.8 + rnd() * 2.3;
    ctx.fillStyle = `rgba(244, 248, 255, ${0.22 + rnd() * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU_F);
    ctx.fill();
  }

  // Frost gathering in the corners of the glass.
  const frost = (cx, cy, radius) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    g.addColorStop(0, 'rgba(232, 241, 252, 0.62)');
    g.addColorStop(0.45, 'rgba(218, 232, 248, 0.26)');
    g.addColorStop(1, 'rgba(218, 232, 248, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  frost(0, 0, w * 0.52);
  frost(w, 0, w * 0.48);
  frost(0, h, w * 0.56);
  frost(w, h, w * 0.52);

  return canvas;
}

/* ---------------- Sprite helpers ---------------- */

export function createRadialTexture(size, stops, srgb = false) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvasTexture(canvas, {
    srgb,
    wrap: THREE.ClampToEdgeWrapping,
    anisotropy: 1,
    flipY: true
  });
}

export function createGlowTexture() {
  return createRadialTexture(160, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.18, 'rgba(255, 255, 255, 0.72)'],
    [0.42, 'rgba(255, 255, 255, 0.28)'],
    [0.72, 'rgba(255, 255, 255, 0.07)'],
    [1, 'rgba(255, 255, 255, 0)']
  ]);
}

export function createSnowTexture() {
  return createRadialTexture(64, [
    [0, 'rgba(255, 255, 255, 1)'],
    [0.28, 'rgba(255, 255, 255, 0.96)'],
    [0.55, 'rgba(255, 255, 255, 0.55)'],
    [0.8, 'rgba(255, 255, 255, 0.12)'],
    [1, 'rgba(255, 255, 255, 0)']
  ]);
}

export function createFlameTexture() {
  const w = 96;
  const h = 160;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(w / 2, h * 0.62);
  ctx.scale(0.62, 1.0);
  const g = ctx.createRadialGradient(0, 8, 2, 0, -4, 82);
  g.addColorStop(0, 'rgba(255, 252, 230, 1)');
  g.addColorStop(0.18, 'rgba(255, 224, 140, 0.96)');
  g.addColorStop(0.42, 'rgba(255, 162, 62, 0.72)');
  g.addColorStop(0.68, 'rgba(255, 98, 22, 0.3)');
  g.addColorStop(0.9, 'rgba(210, 52, 8, 0.05)');
  g.addColorStop(1, 'rgba(180, 40, 5, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, TAU_F);
  ctx.fill();
  ctx.restore();
  return canvasTexture(canvas, {
    srgb: true,
    wrap: THREE.ClampToEdgeWrapping,
    anisotropy: 1
  });
}

export function createContactShadowTexture() {
  const size = 256;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
  g.addColorStop(0.34, 'rgba(0, 0, 0, 0.74)');
  g.addColorStop(0.62, 'rgba(0, 0, 0, 0.35)');
  g.addColorStop(0.84, 'rgba(0, 0, 0, 0.1)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvasTexture(canvas, {
    srgb: false,
    wrap: THREE.ClampToEdgeWrapping,
    anisotropy: 1
  });
}

export function createNoiseBumpCanvas(size = 128, seed = 17) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = fbm(u * 12, v * 12, seed, 3) * 0.7 + fbm(u * 32, v * 32, seed + 4, 2) * 0.3;
      const b = byte(70 + n * 140);
      const idx = (y * size + x) * 4;
      img.data[idx] = b;
      img.data[idx + 1] = b;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
