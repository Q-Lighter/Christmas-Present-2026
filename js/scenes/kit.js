import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snowPillowGeometry } from '../utils/geometry.js';
import { TAU, clamp, mulberry32, smoothstep } from '../utils/math.js';
import { canvasTexture, fbm, makeCanvas, heightToNormalCanvas } from '../textures.js';

export { TAU, clamp, mulberry32, smoothstep, canvasTexture, makeCanvas, fbm, snowPillowGeometry };

// One reference scale for every globe: a standing adult is 0.40 units tall
// inside the scene space (the glass is 2.32 units across). People, animals,
// vehicles, trees and buildings in all scenes are sized against this, with a
// little artistic licence so every character stays readable at phone size.
export const REF = {
  human: 0.40,
  fish: 0.20,
  snowman: 0.42,
  pine: 0.66,
  shrub: 0.13,
  door: 0.15
};

export const rbox = (w, h, d, radius = 0.02, segments = 2) =>
  new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, Math.min(w, h, d) * 0.48));

// Plain-colour materials are shared inside one scene so the merge pass can
// collapse many small parts into one draw call. The cache resets every time a
// scene is created, so no scene ever reuses another scene's materials.
const plainStdCache = new Map();
const plainGlowCache = new Map();
const plainSnowCache = new Map();

export function resetMaterialCache() {
  plainStdCache.clear();
  plainGlowCache.clear();
  plainSnowCache.clear();
}

function plainKey(options) {
  const keys = Object.keys(options).sort();
  for (const k of keys) {
    const v = options[k];
    if (v && typeof v === 'object' && !v.isColor && !(v instanceof THREE.Color)) return null;
  }
  return keys.map((k) => `${k}:${options[k] && options[k].isColor ? options[k].getHexString() : options[k]}`).join('|');
}

export function std(color, options = {}) {
  const ok = plainKey(options);
  if (ok !== null) {
    const key = `${color}|${ok}`;
    let mat = plainStdCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0,
        envMapIntensity: 0.55,
        ...options
      });
      plainStdCache.set(key, mat);
    }
    return mat;
  }
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.78,
    metalness: 0,
    envMapIntensity: 0.55,
    ...options
  });
}

export function glowMat(r, g, b) {
  const key = `${r},${g},${b}`;
  let mat = plainGlowCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(r, g, b),
      toneMapped: false
    });
    plainGlowCache.set(key, mat);
  }
  return mat;
}

export function snowMat(options = {}) {
  const ok = plainKey(options);
  if (ok !== null) {
    let mat = plainSnowCache.get(ok);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: 0xf1f5ff,
        roughness: 0.84,
        metalness: 0,
        emissive: new THREE.Color(0x2c3a58),
        emissiveIntensity: 0.34,
        envMapIntensity: 0.5,
        ...options
      });
      plainSnowCache.set(ok, mat);
    }
    return mat;
  }
  return new THREE.MeshStandardMaterial({
    color: 0xf1f5ff,
    roughness: 0.84,
    metalness: 0,
    emissive: new THREE.Color(0x2c3a58),
    emissiveIntensity: 0.34,
    envMapIntensity: 0.5,
    ...options
  });
}

export function limb(a, b, radius, material, radialSegments = 8, radiusB = radius) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = depthSafe(direction.length());
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusB, radius, length, radialSegments, 1, false),
    material
  );
  mesh.position.copy(a).addScaledVector(direction, 0.5);
  if (length > 1e-6) mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function depthSafe(v) { return Math.max(0.0001, v); }

/* =====================================================================
 * Procedural textures (small canvases, generated once per scene load)
 * ===================================================================== */

function finishTexture(canvas, options = {}) {
  return canvasTexture(canvas, {
    anisotropy: 4,
    wrap: THREE.ClampToEdgeWrapping,
    ...options
  });
}

/** Alpha-masked pine bough: feathery needles with snow along the branches. */
export function createBoughTexture(mobile = false, variant = 0) {
  const S = mobile ? 128 : 192;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(4100 + variant * 37);
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  const greens = ['#143a2a', '#1b4735', '#24573f', '#31694b', '#42805a'];
  const greensLight = ['#347053', '#458562', '#59a078', '#76b68c'];
  const snowAlpha = variant === 0 ? 0.9 : 1.0;

  const needleFan = (x0, y0, x1, y1, width, frosted = 1) => {
    // Twig
    ctx.strokeStyle = '#2b2117';
    ctx.lineWidth = Math.max(1.4, width);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const steps = Math.max(6, Math.round(len / 2.1));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bx = x0 + dx * t;
      const by = y0 + dy * t;
      for (const side of [-1, 1]) {
        if (rnd() < 0.05) continue;
        const spread = (0.72 + rnd() * 0.9) * (1 - 0.32 * t);
        const nlen = (S * 0.068 + rnd() * S * 0.052) * (0.72 + 0.4 * (1 - t)) * frosted;
        const nx2 = nx * side * spread + (dx / len) * 0.6;
        const ny2 = ny * side * spread + (dy / len) * 0.6;
        const n2 = Math.hypot(nx2, ny2) || 1;
        const ex = bx + (nx2 / n2) * nlen;
        const ey = by + (ny2 / n2) * nlen;
        ctx.strokeStyle = rnd() < 0.26 ? greensLight[Math.floor(rnd() * greensLight.length)] : greens[Math.floor(rnd() * greens.length)];
        ctx.lineWidth = 0.85 + rnd() * 0.9;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Snow gathers on the upper side of each branch.
        if (side < 0 && rnd() < 0.62 * snowAlpha) {
          ctx.strokeStyle = `rgba(240, 247, 255, ${0.5 + rnd() * 0.48})`;
          ctx.lineWidth = 1.6 + rnd() * 2.0;
          ctx.beginPath();
          ctx.moveTo(bx + nx * -side * 1.2, by + ny * -side * 1.2);
          ctx.lineTo(ex + nx * -side * 1.4, ey + ny * -side * 1.4);
          ctx.stroke();
        }
      }
    }
  };

  // Main stem and asymmetric side branches make a natural fan silhouette.
  const baseX = S * 0.5;
  const baseY = S * 0.98;
  const stemPts = [];
  const sides = 6;
  for (let i = 0; i < sides; i++) {
    const t = i / (sides - 1);
    const y = baseY - S * (0.13 + t * 0.72);
    const x = baseX + Math.sin(t * 2.2 + variant) * S * 0.025;
    stemPts.push([x, y, t]);
  }
  ctx.strokeStyle = '#2a1f15';
  ctx.lineWidth = S * 0.035;
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  for (const [x, y] of stemPts) ctx.lineTo(x, y);
  ctx.stroke();

  stemPts.forEach(([x, y, t], i) => {
    const spread = S * (0.45 - 0.21 * t);
    for (const side of [-1, 1]) {
      const endX = x + side * spread * (0.78 + rnd() * 0.3);
      const endY = y - S * (0.10 + rnd() * 0.15);
      needleFan(x, y, endX, endY, 2.3 + (1 - t) * 2.1, 1);
      // Secondary and tertiary twigs fill the interior so the fan is dense.
      if (i < sides - 1) {
        const mx = (x + endX) * 0.5;
        const my = (y + endY) * 0.5;
        needleFan(mx, my, endX + side * S * 0.06, endY - S * (0.11 + rnd() * 0.04), 1.8, 0.95);
        needleFan((x + mx) * 0.5, (y + my) * 0.5, mx + side * S * 0.02, my - S * 0.1, 1.6, 0.9);
      }
    }
  });
  // Extra skirt boughs low down, so the base of the card has no see-through gaps.
  for (const side of [-1, 1]) {
    needleFan(baseX, baseY, baseX + side * S * 0.4, baseY - S * 0.26, 3.0, 1);
    needleFan(baseX, baseY - S * 0.12, baseX + side * S * 0.3, baseY - S * 0.4, 2.4, 0.95);
  }
  // Tip tuft.
  needleFan(stemPts[stemPts.length - 1][0], stemPts[stemPts.length - 1][1], baseX + S * 0.01, S * 0.04, 2.2, 1);

  // Snow clumps resting on the fan.
  for (let i = 0; i < 12; i++) {
    const x = S * (0.2 + rnd() * 0.6);
    const y = S * (0.2 + rnd() * 0.54);
    const r = S * (0.016 + rnd() * 0.026);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, 'rgba(250, 253, 255, 0.95)');
    g.addColorStop(0.6, 'rgba(225, 239, 252, 0.55)');
    g.addColorStop(1, 'rgba(220, 236, 252, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Alpha-masked reeds and cattails. */
export function createReedTexture(mobile = false) {
  const W = mobile ? 80 : 112;
  const H = mobile ? 140 : 196;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(9211);
  ctx.clearRect(0, 0, W, H);

  const blades = [
    [0.46, 0.24, 0.035, '#6f6835'],
    [0.36, 0.44, 0.028, '#857a42'],
    [0.58, 0.36, 0.030, '#5d6334'],
    [0.68, 0.52, 0.024, '#7a7540'],
    [0.28, 0.62, 0.022, '#8b7f4d'],
    [0.52, 0.14, 0.022, '#4f5a30']
  ];
  const drawBlade = (baseX, topY, lean, width, color) => {
    const baseY = H * 0.99;
    const tipX = W * (baseX + lean);
    const cx = W * (baseX + lean * 0.25);
    const cy = H * (0.55 + topY * 0.2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(W * baseX - W * width, baseY);
    ctx.quadraticCurveTo(cx - W * width * 0.5, cy, tipX, H * topY);
    ctx.quadraticCurveTo(cx + W * width * 0.5, cy, W * baseX + W * width, baseY);
    ctx.closePath();
    ctx.fill();
    // Frost-tipped highlight.
    ctx.strokeStyle = 'rgba(232, 242, 252, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(tipX, H * topY + 3);
    ctx.lineTo(tipX + lean * 6, H * (topY + 0.08));
    ctx.stroke();
  };
  blades.forEach(([bx, top, w, color]) => {
    drawBlade(bx, top, (rnd() - 0.5) * 0.2, w, color);
  });

  // Two cattail heads.
  for (const [bx, topY, ht] of [[0.42, 0.16, 0.2], [0.62, 0.28, 0.18]]) {
    ctx.strokeStyle = '#665d36';
    ctx.lineWidth = Math.max(2, W * 0.022);
    ctx.beginPath();
    ctx.moveTo(W * bx, H);
    ctx.quadraticCurveTo(W * (bx + 0.02), H * 0.5, W * (bx + 0.03), H * topY);
    ctx.stroke();
    const x = W * (bx + 0.03);
    const y = H * (topY + 0.02);
    const hh = H * ht;
    const rr = W * 0.062;
    const grad = ctx.createLinearGradient(x - rr, 0, x + rr, 0);
    grad.addColorStop(0, '#3c2213');
    grad.addColorStop(0.4, '#6d4222');
    grad.addColorStop(0.72, '#8a5a32');
    grad.addColorStop(1, '#402414');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y + hh * 0.5, rr, hh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Snow cap on the cattail.
    ctx.fillStyle = 'rgba(240, 247, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(x, y - rr * 0.1, rr * 0.85, rr * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Alpha-masked frosted twig shrub. */
export function createTwigTexture(mobile = false, seed = 1) {
  const S = mobile ? 96 : 128;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(5100 + seed * 71);
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  const twig = (x0, y0, x1, y1, w) => {
    ctx.strokeStyle = '#4a3423';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 + (rnd() - 0.5) * S * 0.08, (y0 + y1) * 0.5, x1, y1);
    ctx.stroke();
    // Frost along the top.
    ctx.strokeStyle = 'rgba(238, 247, 255, 0.62)';
    ctx.lineWidth = Math.max(0.8, w * 0.45);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 1);
    ctx.lineTo(x1, y1 - 1);
    ctx.stroke();
    // Tiny leaves / buds.
    const n = Math.round(3 + rnd() * 4);
    for (let i = 0; i < n; i++) {
      const t = 0.25 + rnd() * 0.75;
      const bx = x0 + (x1 - x0) * t;
      const by = y0 + (y1 - y0) * t;
      const side = rnd() < 0.5 ? 1 : -1;
      ctx.fillStyle = rnd() < 0.25 ? '#7d2a28' : (rnd() < 0.5 ? '#3d615b' : '#537d72');
      ctx.beginPath();
      ctx.ellipse(bx + side * S * 0.025, by - S * 0.022, S * 0.032, S * 0.017, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
      if (rnd() < 0.5) {
        ctx.fillStyle = 'rgba(244, 250, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(bx + side * S * 0.022, by - S * 0.038, S * 0.026, S * 0.011, side * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  for (let i = 0; i < 11; i++) {
    const bx = S * (0.5 + (rnd() - 0.5) * 0.24);
    const by = S * 0.98;
    const tx = S * (0.12 + rnd() * 0.76);
    const ty = S * (0.12 + rnd() * 0.46);
    twig(bx, by, tx, ty, 2.3 + rnd() * 1.6);
    twig(tx, ty, tx + (rnd() - 0.5) * S * 0.26, ty - S * (0.08 + rnd() * 0.14), 1.3);
    twig((bx + tx) * 0.5, (by + ty) * 0.5, tx + (rnd() - 0.5) * S * 0.3, ty + S * 0.06, 1.1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255);
  const g = clamp(((n >> 8) & 255) * f, 0, 255);
  const b = clamp((n & 255) * f, 0, 255);
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

/** Knitted wool: stitch map + bump. */
export function createKnitSet(baseHex = '#6e1f25', accentHex = '#a13c3d', mobile = false) {
  const S = mobile ? 48 : 64;
  const mapCanvas = makeCanvas(S, S);
  const bumpCanvas = makeCanvas(S, S);
  const ctx = mapCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#5a5a5a';
  bctx.fillRect(0, 0, S, S);
  const step = 8;

  for (let row = -1; row < S / step + 1; row++) {
    for (let col = -1; col < S / step + 1; col++) {
      const x = col * step + (row % 2 ? step * 0.5 : 0);
      const y = row * step * 0.72;
      // Coloured V stitch.
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(x - step * 0.36, y - step * 0.34);
      ctx.lineTo(x, y + step * 0.36);
      ctx.lineTo(x + step * 0.36, y - step * 0.34);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - step * 0.43, y - step * 0.26);
      ctx.lineTo(x - step * 0.08, y + step * 0.4);
      ctx.stroke();
      // Bump ridge.
      bctx.strokeStyle = '#e8e8e8';
      bctx.lineWidth = 2.4;
      bctx.beginPath();
      bctx.moveTo(x - step * 0.36, y - step * 0.34);
      bctx.lineTo(x, y + step * 0.36);
      bctx.lineTo(x + step * 0.36, y - step * 0.34);
      bctx.stroke();
    }
  }
  const repeat = [3, 3];
  return {
    map: canvasTexture(mapCanvas, { srgb: true, repeat, anisotropy: 4 }),
    bumpMap: canvasTexture(bumpCanvas, { srgb: false, repeat, anisotropy: 4 }),
    normalMap: canvasTexture(heightToNormalCanvas(bumpCanvas, 2.6), { srgb: false, repeat, anisotropy: 4 })
  };
}

/** Painted plank / wood texture with matching bump and normal maps. */
export function createPaintedWoodSet({
  w = 128, h = 128, base = '#6b4326', dark = '#3d2616', planks = 5, horizontal = true, seed = 3
} = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');
  const rnd = mulberry32(seed * 131 + 7);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#343434';
  bctx.fillRect(0, 0, w, h);
  const size = (horizontal ? h : w) / planks;
  for (let i = 0; i < planks; i++) {
    const tone = 0.82 + rnd() * 0.32;
    ctx.fillStyle = shadeHex(base, tone);
    const bTone = 168 + Math.floor(rnd() * 54);
    bctx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
    if (horizontal) {
      ctx.fillRect(0, i * size + 1, w, size - 2);
      bctx.fillRect(0, i * size + 2.2, w, size - 4.4);
    } else {
      ctx.fillRect(i * size + 1, 0, size - 2, h);
      bctx.fillRect(i * size + 2.2, 0, size - 4.4, h);
    }
    // Grain streaks in colour and shallow grooves in the bump map.
    for (let k = 0; k < 14; k++) {
      const a = 0.05 + rnd() * 0.13;
      ctx.strokeStyle = rnd() < 0.5 ? `rgba(20, 10, 4, ${a})` : `rgba(255, 225, 180, ${a * 0.55})`;
      ctx.lineWidth = 0.7 + rnd() * 1.0;
      ctx.beginPath();
      if (horizontal) {
        const y = i * size + 2 + rnd() * (size - 4);
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 5, w * 0.65, y + (rnd() - 0.5) * 5, w, y + (rnd() - 0.5) * 4);
      } else {
        const x = i * size + 2 + rnd() * (size - 4);
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + (rnd() - 0.5) * 5, h * 0.3, x + (rnd() - 0.5) * 5, h * 0.65, x + (rnd() - 0.5) * 4, h);
      }
      ctx.stroke();
    }
    for (let k = 0; k < 9; k++) {
      bctx.strokeStyle = `rgba(46, 46, 46, ${0.2 + rnd() * 0.24})`;
      bctx.lineWidth = 0.8 + rnd();
      bctx.beginPath();
      if (horizontal) {
        const y = i * size + 2.5 + rnd() * (size - 5);
        bctx.moveTo(0, y);
        bctx.bezierCurveTo(w * 0.3, y + (rnd() - 0.5) * 5, w * 0.65, y + (rnd() - 0.5) * 5, w, y + (rnd() - 0.5) * 4);
      } else {
        const x = i * size + 2.5 + rnd() * (size - 5);
        bctx.moveTo(x, 0);
        bctx.bezierCurveTo(x + (rnd() - 0.5) * 5, h * 0.3, x + (rnd() - 0.5) * 5, h * 0.65, x + (rnd() - 0.5) * 4, h);
      }
      bctx.stroke();
    }
    // Nail marks.
    for (const t of [0.12, 0.88]) {
      ctx.fillStyle = 'rgba(18, 10, 6, 0.65)';
      const nx = horizontal ? w * t : i * size + size * 0.5;
      const ny = horizontal ? i * size + size * 0.5 : h * t;
      ctx.beginPath();
      ctx.arc(nx, ny, 1.1, 0, TAU);
      ctx.fill();
      bctx.fillStyle = '#4a4a4a';
      bctx.beginPath();
      bctx.arc(nx, ny, 1.4, 0, TAU);
      bctx.fill();
    }
  }
  return {
    map: canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 }),
    bumpMap: canvasTexture(bump, { srgb: false, repeat: [1, 1], anisotropy: 4 }),
    normalMap: canvasTexture(heightToNormalCanvas(bump, 2.2), { srgb: false, repeat: [1, 1], anisotropy: 4 })
  };
}

/**
 * Plaster, brick or stone wall set: colour map plus bump and normal maps so
 * each brick / stone reads as a raised block with recessed mortar.
 */
export function createMasonrySet({
  w = 128, h = 128, base = '#d9c5a3', accent = '#b9a486', mortar = '#8d7c66', kind = 'plaster', seed = 2,
  bumpStrength = 3.0, repeat = [1, 1]
} = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');
  const rnd = mulberry32(seed * 313 + 19);
  ctx.fillStyle = kind === 'plaster' ? base : mortar;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = kind === 'plaster' ? '#8a8a8a' : '#242424';
  bctx.fillRect(0, 0, w, h);

  if (kind === 'plaster') {
    for (let i = 0; i < 60; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 3 + rnd() * 14;
      const light = rnd() < 0.5;
      ctx.fillStyle = light ? `rgba(255, 245, 225, ${0.04 + rnd() * 0.07})` : `rgba(62, 42, 28, ${0.035 + rnd() * 0.06})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.4 + rnd() * 0.6), rnd() * TAU, 0, TAU);
      ctx.fill();
      bctx.fillStyle = light ? 'rgba(210,210,210,0.16)' : 'rgba(70,70,70,0.16)';
      bctx.beginPath();
      bctx.ellipse(x, y, r, r * (0.4 + rnd() * 0.6), rnd() * TAU, 0, TAU);
      bctx.fill();
    }
    // A few hairline cracks.
    for (const [c, colour, width] of [[ctx, 'rgba(70, 50, 34, 0.24)', 0.8], [bctx, 'rgba(40,40,40,0.6)', 1.1]]) {
      c.strokeStyle = colour;
      for (let i = 0; i < 3; i++) {
        let x = rnd() * w;
        let y = rnd() * h;
        let a = rnd() * TAU;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x, y);
        for (let s = 0; s < 5; s++) {
          a += (rnd() - 0.5) * 1.0;
          x += Math.cos(a) * 6;
          y += Math.sin(a) * 6;
          c.lineTo(x, y);
        }
        c.stroke();
      }
    }
    return {
      map: canvasTexture(canvas, { srgb: true, repeat, anisotropy: 4 }),
      bumpMap: canvasTexture(bump, { srgb: false, repeat, anisotropy: 4 }),
      normalMap: canvasTexture(heightToNormalCanvas(bump, 1.6), { srgb: false, repeat, anisotropy: 4 })
    };
  }

  // Brick / stone courses.
  const rows = kind === 'brick' ? 8 : 5;
  const bh = h / rows;
  for (let r = 0; r < rows; r++) {
    const cols = kind === 'brick' ? 4 : 3;
    const bw = w / cols;
    for (let c = -1; c < cols + 1; c++) {
      const x = c * bw + (r % 2 ? bw * 0.5 : 0) + 1.5;
      const y = r * bh + 1.5;
      const ww = bw - 3;
      const hh = bh - 3;
      const rr = kind === 'brick' ? 1.2 : 3 + rnd() * 3;
      ctx.fillStyle = shadeHex(base, 0.75 + rnd() * 0.46);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, ww, hh, rr) : ctx.rect(x, y, ww, hh);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 232, 204, 0.16)';
      ctx.fillRect(x + 1.5, y + 1.2, ww - 3, kind === 'brick' ? 1.6 : 2.2);
      ctx.fillStyle = 'rgba(20, 12, 8, 0.22)';
      ctx.fillRect(x + 1.5, y + hh - 2.2, ww - 3, 1.8);
      ctx.fillStyle = `rgba(30, 18, 10, ${0.05 + rnd() * 0.07})`;
      ctx.fillRect(x + rnd() * ww * 0.5, y + rnd() * hh * 0.5, ww * 0.4, hh * 0.35);

      // Raised block on the bump map, with a darker bottom lip.
      const bTone = 158 + Math.floor(rnd() * 72);
      bctx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
      bctx.beginPath();
      bctx.roundRect ? bctx.roundRect(x, y, ww, hh, rr) : bctx.rect(x, y, ww, hh);
      bctx.fill();
      bctx.fillStyle = `rgba(40, 40, 40, 0.42)`;
      bctx.fillRect(x + 1, y + hh - 2.6, ww - 2, 2.2);
      bctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      bctx.fillRect(x + 1.5, y + 1, ww - 3, 1.6);
    }
  }
  return {
    map: canvasTexture(canvas, { srgb: true, repeat, anisotropy: 4 }),
    bumpMap: canvasTexture(bump, { srgb: false, repeat, anisotropy: 4 }),
    normalMap: canvasTexture(heightToNormalCanvas(bump, bumpStrength), { srgb: false, repeat, anisotropy: 4 })
  };
}

/** Colour map only, kept for callers that do not need relief. */
export function createMasonryTexture(options = {}) {
  return createMasonrySet(options).map;
}

/** Overlapping roof tiles with recessed joints and a normal map. */
export function createRoofTileSet({
  w = 128, h = 128, base = '#5c4237', dark = '#2a1d18', rows = 6, cols = 6, seed = 5, bumpStrength = 3.2, repeat = [1, 1]
} = {}) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const bump = makeCanvas(w, h);
  const bctx = bump.getContext('2d');
  const rnd = mulberry32(seed * 271 + 43);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, w, h);
  const rh = h / rows;
  const cw = w / cols;
  const tilePath = (c, x, y) => {
    c.beginPath();
    c.moveTo(x + 1.2, y);
    c.lineTo(x + cw - 1.2, y);
    c.lineTo(x + cw - 1.2, y + rh - 2.4);
    c.quadraticCurveTo(x + cw * 0.5, y + rh + 1.6, x + 1.2, y + rh - 2.4);
    c.closePath();
  };
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c < cols + 1; c++) {
      const x = c * cw + (r % 2 ? cw * 0.5 : 0);
      const y = r * rh;
      ctx.fillStyle = shadeHex(base, 0.74 + rnd() * 0.48);
      tilePath(ctx, x, y);
      ctx.fill();
      // Weather streaks on each tile.
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(255, 225, 190, 0.08)' : 'rgba(14, 8, 6, 0.16)';
        ctx.fillRect(x + 2 + rnd() * (cw - 6), y + 2 + rnd() * (rh - 6), 1.2 + rnd() * 1.6, rh * (0.3 + rnd() * 0.4));
      }
      // Light top edge, dark shadow where the next course overlaps.
      ctx.fillStyle = 'rgba(255, 234, 208, 0.17)';
      ctx.fillRect(x + 1.6, y + 0.6, cw - 3.2, 1.8);
      ctx.fillStyle = `rgba(10, 6, 4, ${0.34 + rnd() * 0.2})`;
      ctx.fillRect(x + 1.4, y + rh - 2.8, cw - 2.8, 2.6);
      ctx.fillStyle = 'rgba(16, 9, 6, 0.42)';
      ctx.fillRect(x, y, 1.2, rh);

      const bTone = 148 + Math.floor(rnd() * 76);
      bctx.fillStyle = `rgb(${bTone}, ${bTone}, ${bTone})`;
      tilePath(bctx, x, y);
      bctx.fill();
      bctx.fillStyle = 'rgba(34, 34, 34, 0.8)';
      bctx.fillRect(x, y + rh - 3, cw, 3);
      bctx.fillRect(x, y, 1.4, rh);
    }
  }
  return {
    map: canvasTexture(canvas, { srgb: true, repeat, anisotropy: 4 }),
    bumpMap: canvasTexture(bump, { srgb: false, repeat, anisotropy: 4 }),
    normalMap: canvasTexture(heightToNormalCanvas(bump, bumpStrength), { srgb: false, repeat, anisotropy: 4 })
  };
}

/** Snow-dusted cobbled square. */
export function createCobbleTexture(mobile = false, seed = 7) {
  const S = mobile ? 160 : 256;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(seed * 577 + 3);
  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#b9c5d4');
  bg.addColorStop(1, '#8f9db4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  const rows = 9;
  const bh = S / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 7;
    const bw = S / cols;
    for (let c = -1; c < cols + 1; c++) {
      const x = c * bw + (r % 2 ? bw * 0.5 : 0);
      const y = r * bh;
      const ww = bw * (0.76 + rnd() * 0.13);
      const hh = bh * (0.72 + rnd() * 0.12);
      const ox = x + (bw - ww) * 0.5;
      const oy = y + (bh - hh) * 0.5;
      const light = 0.62 + rnd() * 0.3;
      ctx.fillStyle = `rgba(${(86 * light) | 0}, ${(98 * light) | 0}, ${(116 * light) | 0}, 0.95)`;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(ox, oy, ww, hh, ww * 0.28) : ctx.rect(ox, oy, ww, hh);
      ctx.fill();
      // Warm bounce and snow on the top edge.
      ctx.fillStyle = 'rgba(255, 214, 160, 0.10)';
      ctx.fillRect(ox + 2, oy + hh * 0.55, ww - 4, hh * 0.3);
      ctx.fillStyle = 'rgba(236, 244, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(ox + ww * 0.5, oy + 1.2, ww * 0.38, hh * 0.13, 0, 0, TAU);
      ctx.fill();
    }
  }
  // Snow patches drifting over the stones.
  for (let i = 0; i < 10; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = S * (0.05 + rnd() * 0.11);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(240, 246, 255, 0.55)');
    g.addColorStop(1, 'rgba(240, 246, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  return canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 });
}

/** Frozen lake texture with cracks, bubbles and a baked reflection. */
export function createIceTexture(mobile = false, seed = 31) {
  const S = mobile ? 256 : 512;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(seed * 173 + 11);
  ctx.clearRect(0, 0, S, S);

  const base = ctx.createRadialGradient(S * 0.5, S * 0.46, S * 0.05, S * 0.5, S * 0.5, S * 0.55);
  base.addColorStop(0, '#7eb8dc');
  base.addColorStop(0.38, '#5192bf');
  base.addColorStop(0.72, '#3573a2');
  base.addColorStop(0.93, '#4a88b8');
  base.addColorStop(1, '#b9dcee');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Broad freeze layers.
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(214, 238, 250, 0.10)' : 'rgba(26, 76, 114, 0.10)';
    ctx.beginPath();
    ctx.ellipse(S * (0.15 + rnd() * 0.7), S * (0.18 + rnd() * 0.64), S * (0.08 + rnd() * 0.22), S * (0.04 + rnd() * 0.12), rnd() * Math.PI, 0, TAU);
    ctx.fill();
  }

  // Baked planar-style reflection of the far pines and warm lights. This is
  // painted once into the ice map, so it costs nothing per frame.
  const drawReflectedPine = (cx, topY, height, width, alpha) => {
    const g = ctx.createLinearGradient(cx, topY, cx, topY + height);
    g.addColorStop(0, `rgba(20, 52, 48, ${alpha})`);
    g.addColorStop(1, 'rgba(20, 52, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, topY); // tip points toward the camera in the reflection
    ctx.lineTo(cx + width * 0.5, topY + height * 0.55);
    ctx.lineTo(cx + width * 0.2, topY + height * 0.55);
    ctx.lineTo(cx + width * 0.42, topY + height * 0.9);
    ctx.lineTo(cx + width * 0.12, topY + height * 0.9);
    ctx.lineTo(cx, topY + height);
    ctx.lineTo(cx - width * 0.12, topY + height * 0.9);
    ctx.lineTo(cx - width * 0.42, topY + height * 0.9);
    ctx.lineTo(cx - width * 0.2, topY + height * 0.55);
    ctx.lineTo(cx - width * 0.5, topY + height * 0.55);
    ctx.closePath();
    ctx.fill();
  };
  // Top of texture = far edge of the lake. Reflections stretch downward.
  drawReflectedPine(S * 0.22, S * 0.1, S * 0.44, S * 0.18, 0.22);
  drawReflectedPine(S * 0.36, S * 0.14, S * 0.38, S * 0.14, 0.18);
  drawReflectedPine(S * 0.74, S * 0.12, S * 0.42, S * 0.17, 0.2);
  drawReflectedPine(S * 0.86, S * 0.16, S * 0.34, S * 0.13, 0.17);

  // Warm lantern glow and the shanty window reflected near the right bank.
  const glowSpot = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  glowSpot(S * 0.63, S * 0.5, S * 0.15, 'rgba(255, 186, 102, 0.34)');
  glowSpot(S * 0.79, S * 0.32, S * 0.14, 'rgba(255, 196, 120, 0.28)');
  glowSpot(S * 0.5, S * 0.1, S * 0.28, 'rgba(204, 228, 255, 0.22)');

  // Skate arcs.
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const r = S * (0.1 + rnd() * 0.22);
    const a0 = rnd() * TAU;
    ctx.strokeStyle = `rgba(24, 74, 114, ${0.16 + rnd() * 0.14})`;
    ctx.lineWidth = 1.2 + rnd() * 1.2;
    ctx.beginPath();
    ctx.arc(S * (0.3 + rnd() * 0.4), S * (0.3 + rnd() * 0.4), r, a0, a0 + 0.7 + rnd() * 1.1);
    ctx.stroke();
  }

  // Branching frost cracks.
  const crack = (x, y, angle, steps, width) => {
    ctx.strokeStyle = `rgba(232, 248, 255, ${0.55 + rnd() * 0.3})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let a = angle;
    for (let s = 0; s < steps; s++) {
      a += (rnd() - 0.5) * 0.7;
      const step = S * (0.018 + rnd() * 0.026);
      const nx = x + Math.cos(a) * step;
      const ny = y + Math.sin(a) * step;
      ctx.lineTo(nx, ny);
      if (rnd() < 0.26 && width > 0.6) crack(nx, ny, a + (rnd() < 0.5 ? 0.8 : -0.8), Math.max(2, Math.round(steps * 0.5)), width * 0.6);
      x = nx;
      y = ny;
    }
    ctx.stroke();
  };
  for (let i = 0; i < 7; i++) {
    crack(S * (0.2 + rnd() * 0.6), S * (0.2 + rnd() * 0.6), rnd() * TAU, 5 + Math.floor(rnd() * 4), 1.3 + rnd() * 0.9);
  }
  // Fine secondary web.
  for (let i = 0; i < 9; i++) {
    crack(S * (0.2 + rnd() * 0.6), S * (0.24 + rnd() * 0.54), rnd() * TAU, 3, 0.7);
  }

  // Frozen air bubbles.
  for (let i = 0; i < 22; i++) {
    const x = S * (0.16 + rnd() * 0.68);
    const y = S * (0.18 + rnd() * 0.64);
    const r = S * (0.004 + rnd() * 0.01);
    ctx.strokeStyle = `rgba(226, 244, 255, ${0.22 + rnd() * 0.35})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(244, 252, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU);
    ctx.fill();
  }

  // Snowy rim.
  const edge = ctx.createRadialGradient(S * 0.5, S * 0.5, S * 0.32, S * 0.5, S * 0.5, S * 0.53);
  edge.addColorStop(0, 'rgba(240, 249, 255, 0)');
  edge.addColorStop(0.7, 'rgba(222, 242, 255, 0.22)');
  edge.addColorStop(1, 'rgba(236, 247, 255, 0.94)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, S, S);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/* =====================================================================
 * Geometry helpers
 * ===================================================================== */

/** Earthy soil texture set for the visible side of the basin. */
export function createSoilSet(mobile = false, seed = 5) {
  const S = mobile ? 96 : 128;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const bump = makeCanvas(S, S);
  const bctx = bump.getContext('2d');
  const rnd = mulberry32(seed * 733 + 11);
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#8a6748');
  bg.addColorStop(0.55, '#684a31');
  bg.addColorStop(1, '#47301f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#6a6a6a';
  bctx.fillRect(0, 0, S, S);

  // Crumbs and clods.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 1 + rnd() * 3.4;
    const light = rnd() < 0.45;
    ctx.fillStyle = light ? `rgba(112, 82, 55, ${0.16 + rnd() * 0.22})` : `rgba(22, 13, 8, ${0.18 + rnd() * 0.26})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.55 + rnd() * 0.5), rnd() * TAU, 0, TAU);
    ctx.fill();
    bctx.fillStyle = light ? 'rgba(215, 215, 215, 0.35)' : 'rgba(40, 40, 40, 0.35)';
    bctx.beginPath();
    bctx.ellipse(x, y, r, r * (0.55 + rnd() * 0.5), rnd() * TAU, 0, TAU);
    bctx.fill();
  }
  // Small pebbles and rootlets.
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 2 + rnd() * 3;
    ctx.fillStyle = `rgba(${120 + rnd() * 40 | 0}, ${104 + rnd() * 34 | 0}, ${86 + rnd() * 28 | 0}, 0.72)`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, rnd() * TAU, 0, TAU);
    ctx.fill();
    bctx.fillStyle = 'rgba(240, 240, 240, 0.6)';
    bctx.beginPath();
    bctx.ellipse(x, y, r, r * 0.7, rnd() * TAU, 0, TAU);
    bctx.fill();
  }
  bctx.strokeStyle = 'rgba(210, 190, 160, 0.28)';
  for (let i = 0; i < 12; i++) {
    bctx.lineWidth = 0.8 + rnd();
    bctx.beginPath();
    let x = rnd() * S;
    let y = rnd() * S;
    bctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (rnd() - 0.5) * 14;
      y += 4 + rnd() * 8;
      bctx.lineTo(x, y);
    }
    bctx.stroke();
  }
  const repeat = [3, 2];
  return {
    map: canvasTexture(canvas, { srgb: true, repeat, wrap: THREE.RepeatWrapping, anisotropy: 4 }),
    bumpMap: canvasTexture(bump, { srgb: false, repeat, wrap: THREE.RepeatWrapping, anisotropy: 4 }),
    normalMap: canvasTexture(heightToNormalCanvas(bump, 2.2), { srgb: false, repeat, wrap: THREE.RepeatWrapping, anisotropy: 4 })
  };
}

/**
 * Snow-capped soil basin filling the bottom of the globe. A smooth white snow
 * plateau runs edge to edge at topY, rolls over a short lip, and below it the
 * cut side of the soil is visible inside the glass down to the collar. Both
 * halves render double-sided so the near wall is never culled. Vertex colours
 * bake in blue snow shadow, contact AO under footprints and depth shading in
 * the soil.
 */
export function createSnowBasin({
  radius = 1.16,
  topY = -0.5,
  bottomY = null,
  amp = 0.022,
  seed = 5,
  footprints = [],
  mobile = false,
  material,
  soilMaterial = null,
  x = 0,
  z = 0
}) {
  const inset = 0.006;
  const rimR = Math.sqrt(Math.max(0.01, radius * radius - topY * topY)) - inset;
  const floorY = bottomY === null ? topY - 0.56 : bottomY;

  const heightAt = (px, pz) => {
    const dx = px - x;
    const dz = pz - z;
    const r = Math.hypot(dx, dz);
    const t = clamp(r / rimR, 0, 1);
    // Gentle drifts on the plateau, a soft bank near the glass, zero at the rim.
    const n = fbm(px * 3.4 + 11.3, pz * 3.4 + 7.1, seed, 3) - 0.5;
    const micro = fbm(px * 9.0 + 3.1, pz * 9.0 + 5.2, seed + 9, 2) - 0.5;
    const fade = 1 - smoothstep(0.86, 1.0, t);
    const bank = Math.exp(-Math.pow((t - 0.925) / 0.045, 2)) * Math.min(0.026, amp * 1.3);
    return topY + (n * amp * 1.5 + micro * amp * 0.45) * fade + bank;
  };

  const aoAt = (px, pz) => {
    let ao = 1;
    for (const fp of footprints) {
      const dx = px - fp.x;
      const dz = pz - fp.z;
      const d2 = dx * dx + dz * dz;
      const rr = fp.r * fp.r;
      ao *= 1 - fp.s * Math.exp(-d2 / (rr * 0.9));
    }
    return clamp(ao, 0.26, 1);
  };

  const rings = mobile ? 12 : 18;
  const segs = mobile ? 44 : 64;

  /* ===================== Smooth white snow cap ===================== */

  const sPos = [];
  const sUv = [];
  const sCol = [];
  const sIdx = [];

  const pushSnow = (px, py, pz, aoMul = 1, wallMix = 0, uvOverride = null) => {
    sPos.push(px, py, pz);
    if (uvOverride) sUv.push(uvOverride[0], uvOverride[1]);
    else sUv.push(px / (rimR * 2) + 0.5, pz / (rimR * 2) + 0.5);
    const ao = aoAt(px, pz) * aoMul;
    // Sunlit snow stays creamy white; occluded snow drifts into cool blue.
    const r = 0.50 + 0.50 * ao;
    const g = 0.60 + 0.40 * ao;
    const b = 0.82 + 0.18 * ao;
    sCol.push(r * (1 - wallMix * 0.07), g * (1 - wallMix * 0.045), b * (1 - wallMix * 0.015));
  };

  // Plateau: centre fan + rings out to the glass wall.
  pushSnow(x, heightAt(x, z), z);
  for (let i = 1; i <= rings; i++) {
    const t = i / rings;
    const r = rimR * t;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * TAU;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const py = i === rings ? topY : heightAt(px, pz);
      pushSnow(px, py, pz);
    }
  }
  for (let s = 0; s < segs; s++) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % segs);
    sIdx.push(0, b, a);
  }
  for (let i = 0; i < rings; i++) {
    const a0 = 1 + i * segs;
    const b0 = 1 + (i + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      const a = a0 + s;
      const b = a0 + s1;
      const c = b0 + s;
      const d = b0 + s1;
      sIdx.push(a, b, d, a, d, c);
    }
  }

  // Rolled snow lip overhanging the soil below: two short rings.
  const lipSteps = mobile ? 2 : 3;
  const lipDepth = 0.075;
  const lipStart = sPos.length / 3;
  for (let li = 1; li <= lipSteps; li++) {
    const t = li / lipSteps;
    const wy = topY - lipDepth * Math.pow(t, 1.25);
    const wr = Math.sqrt(Math.max(0.0004, radius * radius - wy * wy)) - inset + 0.005 * (1 - t * 0.5);
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * TAU;
      pushSnow(x + Math.cos(a) * wr, wy, z + Math.sin(a) * wr, 1 - 0.1 * t, 0.7, [
        (s / segs) * Math.PI,
        t * 0.12
      ]);
    }
  }
  const plateauRim = 1 + rings * segs;
  const sRingIdx = (ring, s) => (ring === -1 ? plateauRim : lipStart + ring * segs) + (s % segs);
  for (let ring = -1; ring < lipSteps - 1; ring++) {
    for (let s = 0; s < segs; s++) {
      const a = sRingIdx(ring, s);
      const b = sRingIdx(ring, s + 1);
      const c = sRingIdx(ring + 1, s);
      const d = sRingIdx(ring + 1, s + 1);
      sIdx.push(a, d, b, a, c, d);
    }
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  snowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
  snowGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
  snowGeo.setIndex(sIdx);
  snowGeo.computeVertexNormals();
  snowGeo.computeBoundingSphere();

  if (material) {
    material.side = THREE.DoubleSide;
    material.vertexColors = true;
    material.needsUpdate = true;
  }
  const snowMesh = new THREE.Mesh(snowGeo, material);
  snowMesh.receiveShadow = true;
  snowMesh.castShadow = false;

  /* ===================== Soil wall and bottom cap ===================== */

  let soil = soilMaterial;
  if (!soil) {
    const soilSet = createSoilSet(mobile, seed);
    soil = new THREE.MeshStandardMaterial({
      map: soilSet.map,
      bumpMap: soilSet.bumpMap,
      normalMap: soilSet.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      bumpScale: 0.03,
      roughness: 0.97,
      metalness: 0,
      vertexColors: true,
      envMapIntensity: 0.35,
      // A little self-light so the cut earth reads warm brown in the dark
      // lower globe instead of falling to black.
      emissive: new THREE.Color(0x4a3020),
      emissiveIntensity: 0.85,
      emissiveMap: soilSet.map,
      side: THREE.DoubleSide
    });
  } else {
    soil.side = THREE.DoubleSide;
    soil.vertexColors = true;
    soil.needsUpdate = true;
  }

  const ePos = [];
  const eUv = [];
  const eCol = [];
  const eIdx = [];
  const soilTop = topY - lipDepth * 0.55;

  const pushSoil = (px, py, pz, depthT, u, v) => {
    ePos.push(px, py, pz);
    eUv.push(u, v);
    const shade = 1.02 - 0.5 * depthT;
    eCol.push(shade, shade * 0.97, shade * 0.93);
  };

  const eSteps = mobile ? 7 : 10;
  const eYs = [];
  for (let i = 0; i <= eSteps; i++) {
    const t = i / eSteps;
    eYs.push(soilTop + (floorY - soilTop) * Math.pow(t, 1.25));
  }
  eYs.forEach((wy, wi) => {
    // Sit just inside the snow lip so the snow visibly overhangs the earth.
    const wr = Math.sqrt(Math.max(0.0004, radius * radius - wy * wy)) - inset - 0.003;
    const depthT = wi / eSteps;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * TAU;
      pushSoil(x + Math.cos(a) * wr, wy, z + Math.sin(a) * wr, depthT, (s / segs) * 4, (soilTop - wy) * 3.2);
    }
  });
  const eRow = segs + 1;
  for (let wi = 0; wi < eSteps; wi++) {
    for (let s = 0; s < segs; s++) {
      const a = wi * eRow + s;
      const b = wi * eRow + s + 1;
      const c = (wi + 1) * eRow + s;
      const d = (wi + 1) * eRow + s + 1;
      eIdx.push(a, d, b, a, c, d);
    }
  }

  // Solid bottom cap so the underside is sealed.
  const capCentre = ePos.length / 3;
  ePos.push(x, floorY - 0.015, z);
  eUv.push(0.5, 0.5);
  eCol.push(0.5, 0.48, 0.45);
  const capStart = ePos.length / 3;
  const cr = Math.sqrt(Math.max(0.0004, radius * radius - floorY * floorY)) - inset - 0.003;
  for (let s = 0; s < segs; s++) {
    const a = (s / segs) * TAU;
    ePos.push(x + Math.cos(a) * cr, floorY, z + Math.sin(a) * cr);
    eUv.push(0.5 + Math.cos(a) * 0.4, 0.5 + Math.sin(a) * 0.4);
    eCol.push(0.5, 0.48, 0.45);
  }
  const lastRow = eSteps * eRow;
  for (let s = 0; s < segs; s++) {
    const s1 = (s + 1) % segs;
    eIdx.push(capCentre, capStart + s, capStart + s1);
    eIdx.push(lastRow + s, capStart + s, capStart + s1, lastRow + s, capStart + s1, lastRow + s1);
  }

  const soilGeo = new THREE.BufferGeometry();
  soilGeo.setAttribute('position', new THREE.Float32BufferAttribute(ePos, 3));
  soilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(eUv, 2));
  soilGeo.setAttribute('color', new THREE.Float32BufferAttribute(eCol, 3));
  soilGeo.setIndex(eIdx);
  soilGeo.computeVertexNormals();
  soilGeo.computeBoundingSphere();
  const soilMesh = new THREE.Mesh(soilGeo, soil);
  soilMesh.receiveShadow = true;
  soilMesh.castShadow = false;

  const group = new THREE.Group();
  group.add(snowMesh, soilMesh);
  return { mesh: group, snowMesh, soilMesh, heightAt, rimR, floorY };
}

/** Layered snow-laden pine built from a trunk, alpha-masked bough cards and snow clumps. */
export function createDetailedPine({
  height = 0.8,
  radius = 0.26,
  tiers = 5,
  needleMat,
  barkMat,
  coreMat,
  snowMaterial,
  mobile = false,
  variant = 0,
  x = 0,
  y = 0,
  z = 0,
  lean = 0
}) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const rnd = mulberry32(7000 + variant * 97);

  const trunkH = height * 0.9;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(height * 0.03, height * 0.062, trunkH, mobile ? 7 : 10),
    barkMat
  );
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = false;
  trunk.receiveShadow = false;
  group.add(trunk);

  // Overlapping dark cones give the tree a solid body behind the needle cards,
  // so no gap ever shows the trunk or the backdrop through the branches.
  const coreCount = 4;
  for (let i = 0; i < coreCount; i++) {
    const t = i / (coreCount - 1);
    const coneH = height * (0.38 - 0.08 * t);
    const coneR = radius * (0.56 - 0.34 * t);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 8, 1, false), coreMat);
    cone.position.y = height * (0.2 + 0.22 * i);
    cone.castShadow = false;
    group.add(cone);
  }

  const cardGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
  cardGeo.translate(0, 0.5, 0);
  const boughCount = mobile ? 7 : 10;
  const tierCount = tiers + 1;

  for (let tier = 0; tier < tierCount; tier++) {
    const t = tier / Math.max(1, tierCount - 1);
    const tierY = height * (0.12 + 0.81 * t);
    const length = radius * (1.1 - 0.74 * t) * (0.95 + rnd() * 0.12);
    const count = tier < 2 ? boughCount : Math.max(5, boughCount - 1);
    const offset = tier * 0.65 + variant * 0.4;
    for (let i = 0; i < count; i++) {
      const angle = offset + (i / count) * TAU + (rnd() - 0.5) * 0.26;
      const pivot = new THREE.Group();
      pivot.position.set(0, tierY, 0);
      pivot.rotation.y = angle;
      // Outer drooping bough.
      const card = new THREE.Mesh(cardGeo, needleMat);
      card.scale.set(length * 1.06, length * (0.98 + rnd() * 0.14), 1);
      card.rotation.x = 1.02 + rnd() * 0.2 - t * 0.16;
      card.position.y = -0.006 * tier;
      card.castShadow = false;
      card.receiveShadow = false;
      pivot.add(card);
      // Shorter, more upright inner bough fills the gap between outer fans.
      if (i % 2 === 0) {
        const inner = new THREE.Mesh(cardGeo, needleMat);
        inner.scale.set(length * 0.76, length * (0.84 + rnd() * 0.1), 1);
        inner.rotation.x = 0.68 + rnd() * 0.16;
        inner.rotation.y = 0.42;
        inner.position.y = 0.004;
        inner.castShadow = false;
        pivot.add(inner);
      }
      group.add(pivot);
    }
  }

  // Snow clumps resting on the lower, middle and upper boughs.
  const clumpCount = mobile ? 3 : 5;
  for (let i = 0; i < clumpCount; i++) {
    const t = i / Math.max(1, clumpCount - 1);
    const a = variant * 1.7 + i * 1.9;
    const rr = radius * (0.72 - 0.36 * t) * 0.82;
    const clump = new THREE.Mesh(
      snowPillowGeometry(radius * (0.68 - 0.26 * t), 0.05, radius * 0.34, 2),
      snowMaterial
    );
    clump.position.set(Math.cos(a) * rr, height * (0.22 + t * 0.68) + 0.03, Math.sin(a) * rr);
    clump.rotation.y = -a;
    clump.rotation.z = 0.08;
    clump.castShadow = false;
    group.add(clump);
  }

  // Snow cap at the tip.
  const tip = new THREE.Mesh(new THREE.SphereGeometry(height * 0.05, 10, 8), snowMaterial);
  tip.scale.set(1.2, 0.95, 1.2);
  tip.position.y = height * 0.985;
  group.add(tip);

  group.rotation.z = lean;
  return group;
}

/** Bare frosted tree made from recursive (fractal) tapered branches. */
export function createFractalTree({
  height = 0.6,
  depth = 3,
  barkMat,
  snowMaterial,
  mobile = false,
  seed = 1,
  x = 0,
  y = 0,
  z = 0
}) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const rnd = mulberry32(8100 + seed * 53);
  const up = new THREE.Vector3(0, 1, 0);
  const tipPoints = [];

  const grow = (start, dir, len, rad, d) => {
    const end = start.clone().addScaledVector(dir, len);
    const mesh = limb(start, end, rad * 0.62, barkMat, mobile ? 5 : 6, rad);
    mesh.castShadow = false;
    group.add(mesh);
    if (d <= 0) {
      tipPoints.push(end.clone());
      return;
    }
    const children = d > 1 ? 3 : 2;
    for (let i = 0; i < children; i++) {
      const spread = 0.42 + rnd() * 0.35;
      const turn = (i / children) * TAU + rnd() * 1.4;
      const side = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn));
      const nd = dir.clone().multiplyScalar(Math.cos(spread)).addScaledVector(side, Math.sin(spread)).addScaledVector(up, 0.18).normalize();
      grow(end, nd, len * (0.62 + rnd() * 0.14), rad * 0.58, d - 1);
    }
  };

  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3((rnd() - 0.5) * 0.1, 1, (rnd() - 0.5) * 0.1).normalize(), height * 0.44, height * 0.042, depth);

  // Snow caps on every branch tip, so the bare tree still looks wintry and full.
  for (const p of tipPoints) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(height * 0.036, 8, 6), snowMaterial);
    s.scale.set(1.15, 0.72, 1.15);
    s.position.copy(p).add(new THREE.Vector3(0, height * 0.014, 0));
    group.add(s);
  }
  return group;
}

/** Crossed alpha-masked reed cards, ready to sway. */
export function createReedCluster({ material, width = 0.22, height = 0.36 }) {
  const group = new THREE.Group();
  const cards = [];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(width, height);
    geo.translate(0, height * 0.5, 0);
    geo.rotateY((i / 3) * Math.PI);
    cards.push(geo);
  }
  const geometry = mergeGeometries(cards, false);
  cards.forEach((geo) => geo.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  group.add(mesh);
  return group;
}

/** Frosty twig shrub with crossed cards, a snow clump and berries. */
export function createFrostShrub({
  twigMat, snowMaterial, berryMat, width = 0.2, height = 0.14, seed = 1
}) {
  const group = new THREE.Group();
  const rnd = mulberry32(6100 + seed * 37);
  const geo = new THREE.PlaneGeometry(width, height);
  geo.translate(0, height * 0.46, 0);
  for (let i = 0; i < 4; i++) {
    const card = new THREE.Mesh(geo, twigMat);
    card.rotation.y = (i / 4) * Math.PI + 0.22;
    card.castShadow = false;
    group.add(card);
  }
  // A mound of snow at the foot grounds the shrub and hides any gaps.
  const foot = new THREE.Mesh(snowPillowGeometry(width * 0.98, 0.05, width * 0.56, 2), snowMaterial);
  foot.position.set(0, 0.016, 0);
  group.add(foot);
  const snow = new THREE.Mesh(snowPillowGeometry(width * 0.78, 0.042, width * 0.46, 2), snowMaterial);
  snow.position.set(0, height * 0.22, 0.01);
  group.add(snow);
  for (let i = 0; i < 7; i++) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), berryMat);
    berry.position.set((rnd() - 0.5) * width * 0.76, height * (0.26 + rnd() * 0.48), (rnd() - 0.5) * width * 0.3 + 0.02);
    group.add(berry);
  }
  return group;
}

/** Thin tube along a set of points, for string-light cables and ribbons. */
export function tubeAlong(points, radius, material, segments = 24, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, radial, false), material);
}

/** A horizontal point on a sagging catenary-like cable between two points. */
export function cablePoint(a, b, t, sag = 0.06) {
  const p = new THREE.Vector3().lerpVectors(a, b, t);
  p.y -= Math.sin(Math.PI * t) * sag;
  return p;
}
