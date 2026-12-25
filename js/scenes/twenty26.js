import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, makeCanvas, canvasTexture,
  createBoughTexture, createSnowBasin, tubeAlong, resetMaterialCache
} from './kit.js';

/* =====================================================================
 * Procedural textures
 * ===================================================================== */

/** Vintage tartan: deep red ground with forest green, navy, cream and gold lines. */
function makeTartanTexture(mobile) {
  const S = mobile ? 48 : 64;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7f1820';
  ctx.fillRect(0, 0, S, S);
  const half = S / 2;
  const band = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) ctx.fillRect(x + i * half, y + j * half, w, h);
    }
  };
  band(0, 0, half * 0.36, S, 'rgba(22, 64, 42, 0.82)');
  band(0, 0, S, half * 0.36, 'rgba(22, 64, 42, 0.82)');
  band(half * 0.44, 0, half * 0.13, S, 'rgba(18, 28, 52, 0.86)');
  band(0, half * 0.44, S, half * 0.13, 'rgba(18, 28, 52, 0.86)');
  band(half * 0.30, 0, Math.max(1, S * 0.035), S, 'rgba(226, 198, 128, 0.85)');
  band(0, half * 0.30, S, Math.max(1, S * 0.035), 'rgba(226, 198, 128, 0.85)');
  band(half * 0.24, 0, Math.max(1, S * 0.022), S, 'rgba(242, 232, 206, 0.6)');
  band(0, half * 0.24, S, Math.max(1, S * 0.022), 'rgba(242, 232, 206, 0.6)');
  return canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 });
}

/* =====================================================================
 * Globe Five — 2026. A full vintage Christmas tree dressed in 1980s
 * Ralph Lauren style (warm white lights, red velvet bows, tartan ribbon,
 * aged brass and deep red/green glass baubles, a brass star) and wrapped
 * presents on snow-covered soil, with a black 2-8-4 Berkshire steam
 * locomotive and tender circling the tree on a complete railway.
 * ===================================================================== */

export default {
  id: 'twenty26',
  label: '2026',
  placeholder: false,

  create({ mats, mobile = false } = {}) {
    resetMaterialCache();
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;
    const rnd = mulberry32(20260101);
    const TOP = -0.5;
    const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

    /* ---------------- Snow-covered soil basin ---------------- */

    const snowPlain = snowMat({ roughness: 0.85 });
    const snowGroundMat = snowMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.42 });

    const TRACK_R = 0.72;
    const footprints = [
      { x: 0, z: 0, r: 0.44, s: 0.34 },
      ...Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * TAU + 0.3;
        return { x: Math.cos(a) * TRACK_R, z: Math.sin(a) * TRACK_R, r: 0.15, s: 0.3 };
      })
    ];

    const basin = createSnowBasin({
      radius: 1.16,
      topY: TOP,
      amp: 0.02,
      seed: 17,
      footprints,
      mobile,
      material: snowGroundMat
    });
    group.add(basin.mesh);
    const groundAt = basin.heightAt;

    /* ---------------- Materials ---------------- */

    const tartanTex = makeTartanTexture(mobile);
    const tartanMat = std(0xffffff, { map: tartanTex, roughness: 0.86, envMapIntensity: 0.4 });
    const ribbonTex = tartanTex.clone();
    ribbonTex.wrapS = THREE.RepeatWrapping;
    ribbonTex.wrapT = THREE.RepeatWrapping;
    ribbonTex.repeat.set(12, 1);
    ribbonTex.needsUpdate = true;
    const tartanRibbon = std(0xffffff, { map: ribbonTex, roughness: 0.78, envMapIntensity: 0.45 });

    const deepRed = std(0x6e1018, { roughness: 0.62, envMapIntensity: 0.55 });
    const forestGreen = std(0x123a29, { roughness: 0.64, envMapIntensity: 0.5 });
    const creamWrap = std(0xe3d5b4, { roughness: 0.82, envMapIntensity: 0.42 });
    const velvetRed = std(0x8c1220, { roughness: 0.95, envMapIntensity: 0.35 });
    const goldRibbon = std(0xd2ac60, { roughness: 0.42, metalness: 0.5, envMapIntensity: 1.05 });
    const crimsonRibbon = std(0x9c1a24, { roughness: 0.62, envMapIntensity: 0.55 });
    const creamRibbon = std(0xeadfc4, { roughness: 0.82, envMapIntensity: 0.42 });

    const barkMat = std(0x3c2718, { roughness: 0.95, envMapIntensity: 0.3 });
    const greenA = std(0x031c0c, { roughness: 0.95, envMapIntensity: 0.2, emissive: 0x010a04, emissiveIntensity: 0.5 });
    const greenB = std(0x042311, { roughness: 0.94, envMapIntensity: 0.22, emissive: 0x010d05, emissiveIntensity: 0.5 });
    const greenC = std(0x021608, { roughness: 0.96, envMapIntensity: 0.18, emissive: 0x010803, emissiveIntensity: 0.5 });
    // Tinted dark so the snow-laden bough cards read as deep evergreen tips.
    const boughMat = new THREE.MeshStandardMaterial({
      map: createBoughTexture(mobile, 0),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0,
      envMapIntensity: 0.24,
      color: 0x2c4834
    });

    const brassMat = std(0xc2914a, { roughness: 0.36, metalness: 0.9, envMapIntensity: 1.35 });
    const brightBrass = std(0xd9ad60, { roughness: 0.28, metalness: 0.92, envMapIntensity: 1.45 });
    const baubleRed = std(0x9c1420, { roughness: 0.2, metalness: 0.25, envMapIntensity: 0.95, emissive: 0x3a0609, emissiveIntensity: 0.55 });
    const baubleGreen = std(0x0f3d2b, { roughness: 0.2, metalness: 0.25, envMapIntensity: 0.9, emissive: 0x05200f, emissiveIntensity: 0.6 });

    const ballastMat = std(0x1a1613, { roughness: 0.98, envMapIntensity: 0.2 });
    const sleeperMat = std(0x2e2116, { roughness: 0.94, envMapIntensity: 0.3 });
    const railMat = std(0xb0aaa0, { roughness: 0.32, metalness: 0.88, envMapIntensity: 1.2 });

    const locoBlack = std(0x2b3038, { roughness: 0.36, metalness: 0.5, envMapIntensity: 1.45 });
    const locoMatte = std(0x343840, { roughness: 0.6, metalness: 0.35, envMapIntensity: 1.05 });
    const graphite = std(0x444a52, { roughness: 0.44, metalness: 0.5, envMapIntensity: 1.25 });
    const cabTrim = std(0x8a1720, { roughness: 0.48, metalness: 0.2, envMapIntensity: 0.8 });
    const steel = std(0xc2c8ce, { roughness: 0.28, metalness: 0.9, envMapIntensity: 1.3 });
    const wheelMat = std(0x2a2d32, { roughness: 0.42, metalness: 0.6, envMapIntensity: 1.0 });
    const coalMat = std(0x0d0d10, { roughness: 0.38, metalness: 0.25, envMapIntensity: 0.65 });
    const lampGlow = glowMat(4.2, 3.2, 1.7);
    const cabGlow = glowMat(3.1, 2.05, 0.92);

    /* ---------------- Fairy light collections ---------------- */

    const bulbPositions = [];
    const bulbColors = [];
    const haloPositions = [];
    const haloColors = [];
    const addBulb = (x, y, z, strength = 1) => {
      bulbPositions.push(x, y, z);
      bulbColors.push(3.15 * strength, 2.08 * strength, 0.95 * strength);
      haloPositions.push(x, y, z);
      haloColors.push(1.15 * strength, 0.76 * strength, 0.36 * strength);
    };
    const addHalo = (x, y, z, r = 1.0, g = 0.68, b = 0.34) => {
      haloPositions.push(x, y, z);
      haloColors.push(r, g, b);
    };

    /* ===================== Full, dense Christmas tree ===================== */

    const TREE = { y0: groundAt(0, 0) - 0.012, h: 0.92, r: 0.37 };
    const TREE_TOP = TREE.y0 + TREE.h;
    const treeR = (y) => {
      const t = Math.max(0, Math.min(1, 1 - (y - TREE.y0) / TREE.h));
      return TREE.r * Math.pow(t, 0.8) + 0.012;
    };

    // Trunk.
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.44, 10), barkMat);
    trunk.position.set(0, TREE.y0 + 0.2, 0);
    group.add(trunk);

    // Tiered skirts: overlapping open cones give a full, closed tree shape.
    const tierCount = mobile ? 8 : 10;
    const tierH = 0.2;
    const greenMats = [greenA, greenB, greenC];
    const coneSegs = mobile ? 12 : 18;
    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1);
      const yBase = TREE.y0 + 0.055 + t * (TREE.h - 0.23);
      const r = TREE.r * Math.pow(1 - t * 0.9, 0.86) * 0.9 + 0.05;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(r, tierH, coneSegs, 1, true),
        greenMats[i % 3]
      );
      cone.position.set(0, yBase + tierH * 0.5, 0);
      cone.rotation.y = i * 0.7 + rnd() * 0.3;
      group.add(cone);
    }
    // Feathery bough cards around the outer edge, so the silhouette is soft
    // and needle-like instead of hard geometry.
    const boughsPerTier = mobile ? 3 : 4;
    const boughGeo = new THREE.PlaneGeometry(0.105, 0.072);
    boughGeo.translate(0, 0.024, 0);
    for (let i = 0; i < tierCount - 1; i++) {
      const t = i / (tierCount - 1);
      const yBase = TREE.y0 + 0.055 + t * (TREE.h - 0.23);
      const r = TREE.r * Math.pow(1 - t * 0.9, 0.86) * 0.9 + 0.05;
      for (let b = 0; b < boughsPerTier; b++) {
        const a = (b / boughsPerTier) * TAU + i * 1.3 + rnd() * 0.35;
        const card = new THREE.Mesh(boughGeo, boughMat);
        const rr = r * (0.62 + rnd() * 0.14);
        card.position.set(Math.sin(a) * rr, yBase + 0.004, Math.cos(a) * rr);
        card.rotation.order = 'YXZ';
        card.rotation.y = a;
        card.rotation.x = 0.62 + rnd() * 0.2;
        card.rotation.z = (rnd() - 0.5) * 0.5;
        const s = 0.8 + rnd() * 0.35;
        card.scale.set(s, s, s);
        group.add(card);
      }
    }

    // Tartan ribbon spiral wrapped round the tree.
    {
      const pts = [];
      const steps = mobile ? 44 : 64;
      const turns = 5.5;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = TREE.y0 + 0.085 + t * (TREE.h - 0.24);
        const a = t * TAU * turns + 0.5;
        const rr = treeR(y) + 0.007;
        pts.push(new THREE.Vector3(Math.sin(a) * rr, y, Math.cos(a) * rr));
      }
      const ribbon = tubeAlong(pts, 0.0072, tartanRibbon, mobile ? 90 : 130, 5);
      group.add(ribbon);
    }

    // Warm white fairy lights, spiralling from skirt to crown.
    {
      const n = mobile ? 76 : 110;
      const turns = 7.5;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const y = TREE.y0 + 0.07 + t * (TREE.h - 0.19);
        const a = t * TAU * turns + 0.15;
        const rr = treeR(y) + 0.012;
        addBulb(Math.sin(a) * rr, y, Math.cos(a) * rr, 0.85 + rnd() * 0.25);
      }
    }

    // Deep red and forest green glass baubles, plus aged brass ones.
    {
      const sphere = new THREE.SphereGeometry(1, mobile ? 10 : 14, mobile ? 8 : 10);
      const sets = [
        { mat: baubleRed, count: mobile ? 11 : 18, offset: 0.0, scale: [0.022, 0.033] },
        { mat: baubleGreen, count: mobile ? 10 : 16, offset: 2.1, scale: [0.021, 0.031] },
        { mat: brightBrass, count: mobile ? 8 : 13, offset: 4.2, scale: [0.018, 0.026] }
      ];
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const pos = new THREE.Vector3();
      const scl = new THREE.Vector3();
      sets.forEach((set, si) => {
        const inst = new THREE.InstancedMesh(sphere, set.mat, set.count);
        inst.frustumCulled = false;
        for (let j = 0; j < set.count; j++) {
          const t = (j + 0.5) / set.count;
          const y = TREE.y0 + 0.095 + t * (TREE.h - 0.29);
          const a = j * 2.399 + set.offset + si * 0.6;
          const rr = treeR(y) + 0.02;
          const s = set.scale[0] + rnd() * (set.scale[1] - set.scale[0]);
          pos.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
          q.setFromEuler(new THREE.Euler(rnd() * 0.6, rnd() * 3, rnd() * 0.6));
          scl.set(s, s * 1.12, s);
          m.compose(pos, q, scl);
          inst.setMatrixAt(j, m);
        }
        inst.instanceMatrix.needsUpdate = true;
        group.add(inst);
      });
    }

    // Red velvet bows tied to the branches.
    {
      const bowCount = mobile ? 6 : 8;
      for (let i = 0; i < bowCount; i++) {
        const t = (i + 0.4) / bowCount;
        const y = TREE.y0 + 0.13 + t * (TREE.h - 0.34);
        const a = i * 2.1 + 0.8;
        const rr = treeR(y) + 0.03;
        const bow = new THREE.Group();
        for (const side of [-1, 1]) {
          const loop = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), velvetRed);
          loop.scale.set(1.2, 0.68, 0.42);
          loop.position.set(side * 0.019, 0.004, 0);
          loop.rotation.z = side * 0.45;
          bow.add(loop);
          const tail = new THREE.Mesh(rbox(0.011, 0.046, 0.005, 0.002, 1), velvetRed);
          tail.position.set(side * 0.009, -0.024, 0.001);
          tail.rotation.z = side * 0.22;
          bow.add(tail);
        }
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), velvetRed);
        knot.scale.set(1, 0.9, 0.7);
        bow.add(knot);
        bow.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr);
        bow.rotation.y = a;
        bow.rotation.x = 0.2;
        group.add(bow);
      }
    }

    // Turned brass star crowning the tree.
    {
      const shape = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 0.5 + (i / 10) * TAU;
        const rr = i % 2 === 0 ? 0.062 : 0.027;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
      }
      shape.closePath();
      const starGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, steps: 1
      });
      starGeo.translate(0, 0, -0.006);
      const star = new THREE.Mesh(starGeo, brightBrass);
      const starY = TREE_TOP + 0.052;
      star.position.set(0, starY, 0);
      star.rotation.y = 0.12;
      group.add(star);
      addHalo(0, starY, 0.02, 1.5, 1.16, 0.56);
      addBulb(0, starY + 0.03, 0.02, 1.25);
    }

    /* ===================== Wrapped presents ===================== */

    {
      const wraps = [tartanMat, deepRed, forestGreen, creamWrap];
      const ribbons = [goldRibbon, crimsonRibbon, creamRibbon];
      const count = mobile ? 7 : 9;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + 0.45 + (rnd() - 0.5) * 0.22;
        const rad = 0.455 + rnd() * 0.06;
        const w = 0.085 + rnd() * 0.042;
        const d = 0.07 + rnd() * 0.038;
        const h = 0.06 + rnd() * 0.042;
        const x = Math.cos(a) * rad;
        const z = Math.sin(a) * rad;
        const gift = new THREE.Group();
        gift.position.set(x, groundAt(x, z) + h * 0.5 - 0.006, z);
        gift.rotation.y = -a + 0.12 + (rnd() - 0.5) * 0.3;

        const box = new THREE.Mesh(rbox(w, h, d, 0.012, 2), wraps[(i + 1) % wraps.length]);
        gift.add(box);

        const rib = ribbons[i % ribbons.length];
        const topY = h * 0.5 + 0.002;
        const topA = new THREE.Mesh(rbox(w + 0.006, 0.005, 0.016, 0.002, 1), rib);
        topA.position.y = topY;
        gift.add(topA);
        const topB = new THREE.Mesh(rbox(0.016, 0.005, d + 0.006, 0.002, 1), rib);
        topB.position.y = topY;
        gift.add(topB);
        for (const side of [-1, 1]) {
          const sideA = new THREE.Mesh(rbox(0.016, h + 0.004, 0.005, 0.002, 1), rib);
          sideA.position.set(0, 0, side * (d * 0.5 + 0.002));
          gift.add(sideA);
          const sideB = new THREE.Mesh(rbox(0.005, h + 0.004, 0.016, 0.002, 1), rib);
          sideB.position.set(side * (w * 0.5 + 0.002), 0, 0);
          gift.add(sideB);
          // Bow loops on top.
          const loop = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), i % 2 ? velvetRed : rib);
          loop.scale.set(1.35, 0.62, 0.55);
          loop.position.set(side * 0.014, topY + 0.01, 0);
          loop.rotation.z = side * 0.4;
          gift.add(loop);
        }
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 7, 5), i % 2 ? velvetRed : rib);
        knot.position.set(0, topY + 0.012, 0);
        gift.add(knot);
        if (i % 3 === 0) {
          const snowCap = new THREE.Mesh(new THREE.SphereGeometry(w * 0.34, 8, 5), snowPlain);
          snowCap.scale.set(1.1, 0.24, 0.8);
          snowCap.position.set(-w * 0.18, topY + 0.006, d * 0.14);
          gift.add(snowCap);
        }
        group.add(gift);
        footprints.push({ x, z, r: 0.085, s: 0.34 });
      }
    }

    /* ===================== Circular railway ===================== */

    const BALLAST_Y = TOP + 0.026;
    const SLEEPER_H = 0.014;
    const RAIL_TUBE = 0.005;
    const TRACK_Y = BALLAST_Y + 0.014 + RAIL_TUBE + RAIL_TUBE - 0.002;
    const GAUGE_HALF = 0.021;
    const MOBILE_SEGS = mobile ? 64 : 104;

    // Gravel ballast ring under the sleepers.
    {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.625, 0.815, mobile ? 40 : 60, 1),
        ballastMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = BALLAST_Y;
      group.add(ring);
    }

    // Sleepers: instanced boxes laid radially all the way round.
    {
      const count = mobile ? 40 : 56;
      const geo = rbox(0.105, SLEEPER_H, 0.024, 0.003, 1);
      const inst = new THREE.InstancedMesh(geo, sleeperMat, count);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3(1, 1, 1);
      const p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        p.set(Math.cos(a) * TRACK_R, BALLAST_Y + SLEEPER_H * 0.5 + 0.002, Math.sin(a) * TRACK_R);
        q.setFromEuler(new THREE.Euler(0, -a, 0));
        m.compose(p, q, s);
        inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }

    // Two steel rails: complete circles.
    const railY = BALLAST_Y + SLEEPER_H + RAIL_TUBE + 0.002;
    for (const offset of [-GAUGE_HALF, GAUGE_HALF]) {
      const rail = new THREE.Mesh(
        new THREE.TorusGeometry(TRACK_R + offset, RAIL_TUBE, 5, MOBILE_SEGS),
        railMat
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.y = railY;
      group.add(rail);
    }

    /* ===================== Black 2-8-4 Berkshire locomotive ===================== */

    const TRAIN_SCALE = 1.45;
    const loco = new THREE.Group();
    const tender = new THREE.Group();
    loco.scale.setScalar(TRAIN_SCALE);
    tender.scale.setScalar(TRAIN_SCALE);
    group.add(loco, tender);

    // Wheel record lists (per side: 1 leading, 4 drivers, 2 trailing).
    const DRIVER_X = [-0.045, 0.007, 0.059, 0.111];
    const DRIVER_R = 0.041;
    const LEAD_X = 0.172;
    const LEAD_R = 0.024;
    const TRAIL_X = [-0.108, -0.150];
    const TRAIL_R = 0.031;
    const AXLE_Y = DRIVER_R;
    const WHEEL_Z = GAUGE_HALF;
    const CRANK_R = 0.0155;

    // Unit wheel geometry (diameter 1) with tyre, hub and spokes; scaled per
    // wheel so every wheel turns about its own axle.
    function makeWheelGeometry() {
      const parts = [];
      const rim = new THREE.CylinderGeometry(0.5, 0.5, 0.17, mobile ? 14 : 20, 1, false);
      rim.rotateX(Math.PI / 2);
      parts.push(rim.toNonIndexed());
      const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.22, 10);
      hub.rotateX(Math.PI / 2);
      parts.push(hub.toNonIndexed());
      for (let k = 0; k < 4; k++) {
        const spoke = new THREE.BoxGeometry(0.86, 0.07, 0.19);
        spoke.rotateZ((k / 4) * Math.PI);
        parts.push(spoke.toNonIndexed());
      }
      const merged = mergeGeometries(parts, false);
      parts.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      return merged;
    }
    const wheelGeo = makeWheelGeometry();

    const locoWheelDefs = [
      ...DRIVER_X.map((x) => ({ x, r: DRIVER_R })),
      { x: LEAD_X, r: LEAD_R },
      ...TRAIL_X.map((x) => ({ x, r: TRAIL_R }))
    ];
    const tenderWheelDefs = [
      { x: -0.048, r: 0.027 },
      { x: 0.048, r: 0.027 }
    ];
    // Every side of every axle: 7 wheels a side on the loco, 2 on the tender.
    const locoWheels = new THREE.InstancedMesh(wheelGeo, wheelMat, locoWheelDefs.length * 2);
    locoWheels.frustumCulled = false;
    loco.add(locoWheels);
    const tenderWheels = new THREE.InstancedMesh(wheelGeo, wheelMat, tenderWheelDefs.length * 2);
    tenderWheels.frustumCulled = false;
    tender.add(tenderWheels);

    const wheelInstances = [];
    for (const side of [-1, 1]) {
      locoWheelDefs.forEach((d) => wheelInstances.push({ inst: locoWheels, x: d.x, y: d.r, z: side * WHEEL_Z, r: d.r }));
      tenderWheelDefs.forEach((d) => wheelInstances.push({ inst: tenderWheels, x: d.x, y: d.r, z: side * WHEEL_Z, r: d.r }));
    }
    // Split the instance list per mesh for rendering.
    const locoInstances = wheelInstances.filter((w) => w.inst === locoWheels);
    const tenderInstances = wheelInstances.filter((w) => w.inst === tenderWheels);

    function setWheelMatrices(list, dist) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const p = new THREE.Vector3();
      const s = new THREE.Vector3();
      list.forEach((w, i) => {
        p.set(w.x, w.y, w.z);
        // Rolling forward along +X turns the wheel clockwise about +Z.
        e.set(0, 0, -dist / w.r);
        q.setFromEuler(e);
        const k = w.r * 2;
        s.set(k, k, k);
        m.compose(p, q, s);
        w.inst.setMatrixAt(i, m);
      });
      list[0].inst.instanceMatrix.needsUpdate = true;
    }

    /* ---------------- Locomotive body (static parts, then merged) ---------------- */

    const locoBody = new THREE.Group();
    loco.add(locoBody);

    const BOILER_Y = 0.119;
    const BOILER_R = 0.036;

    // Footplate and frame.
    {
      const plate = new THREE.Mesh(rbox(0.325, 0.009, 0.098, 0.004, 2), locoMatte);
      plate.position.set(0.010, 0.084, 0);
      locoBody.add(plate);
      const frame = new THREE.Mesh(rbox(0.30, 0.022, 0.05, 0.005, 1), locoMatte);
      frame.position.set(0.015, 0.072, 0);
      locoBody.add(frame);
    }

    // Boiler, firebox and boiler bands.
    {
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(BOILER_R, BOILER_R, 0.196, mobile ? 14 : 20), locoBlack);
      boiler.rotation.z = Math.PI / 2;
      boiler.position.set(0.043, BOILER_Y, 0);
      locoBody.add(boiler);
      const firebox = new THREE.Mesh(rbox(0.082, 0.092, 0.082, 0.012, 2), locoBlack);
      firebox.position.set(-0.092, 0.117, 0);
      locoBody.add(firebox);
      for (const bx of [-0.018, 0.048, 0.112]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(BOILER_R + 0.0026, BOILER_R + 0.0026, 0.007, mobile ? 14 : 20), brightBrass);
        band.rotation.z = Math.PI / 2;
        band.position.set(bx, BOILER_Y, 0);
        locoBody.add(band);
      }
    }

    // Smokebox with front door and brass badge.
    {
      const smokebox = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.046, mobile ? 14 : 20), graphite);
      smokebox.rotation.z = Math.PI / 2;
      smokebox.position.set(0.143, BOILER_Y, 0);
      locoBody.add(smokebox);
      const front = new THREE.Mesh(new THREE.CylinderGeometry(0.0405, 0.0405, 0.008, mobile ? 14 : 20), graphite);
      front.rotation.z = Math.PI / 2;
      front.position.set(0.168, BOILER_Y, 0);
      locoBody.add(front);
      const door = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.008, mobile ? 12 : 18), locoMatte);
      door.rotation.z = Math.PI / 2;
      door.position.set(0.174, BOILER_Y, 0);
      locoBody.add(door);
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 10), brightBrass);
      badge.rotation.z = Math.PI / 2;
      badge.position.set(0.1795, BOILER_Y, 0);
      locoBody.add(badge);
      for (const side of [-1, 1]) {
        const hinge = new THREE.Mesh(rbox(0.006, 0.05, 0.007, 0.002, 1), steel);
        hinge.position.set(0.172, BOILER_Y, side * 0.03);
        locoBody.add(hinge);
      }
      // Smokebox saddle joining it to the frame.
      const saddle = new THREE.Mesh(rbox(0.06, 0.03, 0.07, 0.005, 1), locoMatte);
      saddle.position.set(0.143, 0.083, 0);
      locoBody.add(saddle);
    }

    // Smokestack: base, flared top and cap ring.
    {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.022, 12), graphite);
      base.position.set(0.146, 0.166, 0);
      locoBody.add(base);
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.015, 0.03, 12, 1, true), graphite);
      flare.position.set(0.146, 0.191, 0);
      locoBody.add(flare);
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 6, 14), locoBlack);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0.146, 0.206, 0);
      locoBody.add(cap);
    }

    // Brass domes and bell.
    {
      const steamDome = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.023, 0.03, 12), brassMat);
      steamDome.position.set(0.064, 0.158, 0);
      locoBody.add(steamDome);
      const steamCap = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 8), brassMat);
      steamCap.scale.set(1, 0.72, 1);
      steamCap.position.set(0.064, 0.173, 0);
      locoBody.add(steamCap);
      const sandDome = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.022, 12), brassMat);
      sandDome.position.set(0.008, 0.157, 0);
      locoBody.add(sandDome);
      const sandCap = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 7), brassMat);
      sandCap.scale.set(1, 0.72, 1);
      sandCap.position.set(0.008, 0.168, 0);
      locoBody.add(sandCap);
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.018, 10), brightBrass);
      bell.position.set(0.108, 0.168, 0);
      locoBody.add(bell);
    }

    // Handrails along the boiler with stanchions.
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.19, 6), steel);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.048, 0.148, side * 0.038);
      locoBody.add(rail);
      for (const sx of [-0.03, 0.03, 0.09, 0.14]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.014, 6), steel);
        post.position.set(sx, 0.142, side * 0.036);
        locoBody.add(post);
      }
      // Brass lining along the running board edge.
      const lining = new THREE.Mesh(rbox(0.318, 0.004, 0.005, 0.0015, 1), brightBrass);
      lining.position.set(0.010, 0.0895, side * 0.047);
      locoBody.add(lining);
    }

    // Cab with glowing windows and roof.
    {
      const cab = new THREE.Mesh(rbox(0.095, 0.106, 0.092, 0.009, 2), locoBlack);
      cab.position.set(-0.122, 0.14, 0);
      locoBody.add(cab);
      const roof = new THREE.Mesh(rbox(0.108, 0.014, 0.106, 0.007, 3), locoBlack);
      roof.position.set(-0.122, 0.199, 0);
      locoBody.add(roof);
      const roofTrim = new THREE.Mesh(rbox(0.106, 0.005, 0.104, 0.002, 1), cabTrim);
      roofTrim.position.set(-0.122, 0.1915, 0);
      locoBody.add(roofTrim);
      // Side windows: warm glow spilling from the cab.
      for (const side of [-1, 1]) {
        for (const wx of [-0.14, -0.104]) {
          const win = new THREE.Mesh(rbox(0.026, 0.03, 0.004, 0.002, 1), cabGlow);
          win.position.set(wx, 0.16, side * 0.0465);
          locoBody.add(win);
          addHalo(wx, 0.16, side * 0.06, 0.9, 0.58, 0.26);
        }
        const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.07, 6), steel);
        grab.position.set(-0.172, 0.142, side * 0.039);
        locoBody.add(grab);
      }
      // Front cab windows.
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(rbox(0.004, 0.026, 0.022, 0.002, 1), cabGlow);
        win.position.set(-0.0742, 0.168, side * 0.022);
        locoBody.add(win);
      }
      // Whistle on the cab roof.
      const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.022, 8), brassMat);
      whistle.position.set(-0.086, 0.214, 0.016);
      locoBody.add(whistle);
    }

    // Cowcatcher (pilot), buffer beam, headlamp.
    {
      const shape = new THREE.Shape();
      shape.moveTo(0.166, 0.086);
      shape.lineTo(0.214, 0.012);
      shape.lineTo(0.166, 0.012);
      shape.closePath();
      const pilot = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: 0.072, bevelEnabled: false, steps: 1 }),
        locoMatte
      );
      pilot.position.z = -0.036;
      locoBody.add(pilot);
      for (const sz of [-0.026, -0.009, 0.009, 0.026]) {
        const slat = new THREE.Mesh(rbox(0.062, 0.006, 0.005, 0.002, 1), steel);
        slat.position.set(0.188, 0.052, sz);
        slat.rotation.z = -0.82;
        locoBody.add(slat);
      }
      const beam = new THREE.Mesh(rbox(0.02, 0.03, 0.096, 0.004, 1), cabTrim);
      beam.position.set(0.163, 0.076, 0);
      locoBody.add(beam);
      for (const side of [-1, 1]) {
        const buffer = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 8), steel);
        buffer.rotation.z = Math.PI / 2;
        buffer.position.set(0.178, 0.076, side * 0.034);
        locoBody.add(buffer);
      }

      // Headlamp: brass barrel, bright lens and a soft sprite glow.
      const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.022, 12), brassMat);
      lampBody.rotation.z = Math.PI / 2;
      lampBody.position.set(0.152, 0.176, 0);
      locoBody.add(lampBody);
      const lampBase = new THREE.Mesh(rbox(0.016, 0.014, 0.016, 0.003, 1), locoMatte);
      lampBase.position.set(0.152, 0.163, 0);
      locoBody.add(lampBase);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.004, 12), lampGlow);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0.1645, 0.176, 0);
      loco.add(lens);
      if (glowTexture) {
        const lampSprite = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xffe2a8,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false
        }));
        lampSprite.position.set(0.185, 0.176, 0.01);
        lampSprite.scale.set(0.115, 0.115, 1);
        lampSprite.renderOrder = 8;
        loco.add(lampSprite);
      }
      addHalo(0.17, 0.178, 0.02, 1.25, 0.95, 0.52);
    }

    // Steam cylinders, valve chests and guides.
    for (const side of [-1, 1]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.058, 12), graphite);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(0.108, AXLE_Y, side * 0.050);
      locoBody.add(cyl);
      for (const cx of [0.077, 0.139]) {
        const capCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.008, 12), brassMat);
        capCyl.rotation.z = Math.PI / 2;
        capCyl.position.set(cx, AXLE_Y, side * 0.050);
        locoBody.add(capCyl);
      }
      const chest = new THREE.Mesh(rbox(0.05, 0.016, 0.024, 0.004, 1), graphite);
      chest.position.set(0.108, AXLE_Y + 0.024, side * 0.046);
      locoBody.add(chest);
      const guide = new THREE.Mesh(rbox(0.094, 0.008, 0.007, 0.002, 1), steel);
      guide.position.set(0.103, AXLE_Y, side * 0.043);
      locoBody.add(guide);
      const guideTop = new THREE.Mesh(rbox(0.094, 0.006, 0.007, 0.002, 1), steel);
      guideTop.position.set(0.103, AXLE_Y + 0.011, side * 0.043);
      locoBody.add(guideTop);
    }

    /* ---------------- Moving rods, crossheads and pistons ---------------- */

    const rods = [];
    {
      const midDriverX = (DRIVER_X[0] + DRIVER_X[3]) * 0.5;
      const sideRodLen = (DRIVER_X[3] - DRIVER_X[0]) + 0.026;
      for (const side of [-1, 1]) {
        const zRod = side * 0.041;
        // Coupling (side) rod with its four crank pins; it orbits with the drivers.
        const sideRod = new THREE.Group();
        const bar = new THREE.Mesh(rbox(sideRodLen, 0.0085, 0.0045, 0.002, 1), steel);
        sideRod.add(bar);
        const pinGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 8);
        pinGeo.rotateX(Math.PI / 2);
        DRIVER_X.forEach((dx) => {
          const pin = new THREE.Mesh(pinGeo, steel);
          pin.position.set(dx - midDriverX, 0, 0.002);
          sideRod.add(pin);
        });
        sideRod.position.z = zRod;
        loco.add(sideRod);

        // Crosshead with piston rod.
        const cross = new THREE.Group();
        const block = new THREE.Mesh(rbox(0.017, 0.012, 0.012, 0.002, 1), steel);
        cross.add(block);
        const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.07, 7), steel);
        pistonRod.rotation.z = Math.PI / 2;
        pistonRod.position.set(-0.04, 0, 0);
        cross.add(pistonRod);
        cross.position.z = zRod;
        loco.add(cross);

        // Main (connecting) rod from the crosshead pin to the second driver.
        const mainRod = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.0045), steel);
        mainRod.position.z = zRod + side * 0.001;
        loco.add(mainRod);

        rods.push({
          side,
          sideRod,
          cross,
          mainRod,
          midDriverX,
          crossX: 0.132,
          mainDriverX: DRIVER_X[1],
          phase: side > 0 ? 0 : Math.PI / 2
        });
      }
    }

    /* ---------------- Tender ---------------- */

    {
      const tBody = new THREE.Group();
      tender.add(tBody);
      const frame = new THREE.Mesh(rbox(0.176, 0.009, 0.09, 0.004, 1), locoMatte);
      frame.position.set(0, 0.05, 0);
      tBody.add(frame);
      const body = new THREE.Mesh(rbox(0.156, 0.07, 0.084, 0.01, 2), locoBlack);
      body.position.set(0, 0.088, 0);
      tBody.add(body);
      const flareTop = new THREE.Mesh(rbox(0.158, 0.008, 0.086, 0.003, 1), locoMatte);
      flareTop.position.set(0, 0.124, 0);
      tBody.add(flareTop);
      for (const side of [-1, 1]) {
        const handrail = new THREE.Mesh(rbox(0.16, 0.005, 0.005, 0.002, 1), brightBrass);
        handrail.position.set(0, 0.129, side * 0.043);
        tBody.add(handrail);
      }
      for (const ex of [-0.078, 0.078]) {
        const capRail = new THREE.Mesh(rbox(0.005, 0.005, 0.088, 0.002, 1), brightBrass);
        capRail.position.set(ex, 0.129, 0);
        tBody.add(capRail);
      }
      // Coal load heaped above the rim.
      const coalSpots = mobile
        ? [[-0.03, 0], [0.02, 0.01], [0.04, -0.012], [-0.01, -0.014], [0.0, 0.006]]
        : [[-0.045, 0.004], [-0.02, -0.016], [-0.018, 0.014], [0.008, 0.0], [0.028, 0.016], [0.032, -0.014], [0.052, 0.002]];
      coalSpots.forEach(([cx, cz], i) => {
        const lump = new THREE.Mesh(new THREE.SphereGeometry(0.024 + (i % 3) * 0.003, 7, 5), coalMat);
        lump.scale.set(1.35, 0.72, 1.1);
        lump.position.set(cx, 0.132 + (i % 2) * 0.008, cz);
        lump.rotation.y = i * 1.1;
        tBody.add(lump);
      });
      // Rear ladder rungs and lamp.
      for (let i = 0; i < 3; i++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 6), steel);
        rung.rotation.x = Math.PI / 2;
        rung.position.set(-0.0805, 0.072 + i * 0.018, 0);
        tBody.add(rung);
      }
      const tailLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.014, 8), brassMat);
      tailLamp.rotation.z = Math.PI / 2;
      tailLamp.position.set(-0.084, 0.112, 0);
      tBody.add(tailLamp);
      const tailGlow = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), glowMat(3.0, 0.55, 0.28));
      tailGlow.position.set(-0.092, 0.112, 0);
      tender.add(tailGlow);
      addHalo(-0.085, 0.112, 0.0, 0.8, 0.22, 0.12);
    }

    // Collapse the static body parts so each vehicle draws in a few calls.
    mergeStaticMeshes(locoBody, { vertexColorSimple: true });
    mergeStaticMeshes(tender, { vertexColorSimple: true });

    /* ===================== Steam puffs ===================== */

    const PUFF_COUNT = mobile ? 14 : 26;
    const puffPositions = new Float32Array(PUFF_COUNT * 3);
    const puffColors = new Float32Array(PUFF_COUNT * 3);
    for (let i = 0; i < PUFF_COUNT; i++) puffPositions[i * 3 + 1] = -5;
    const puffGeo = new THREE.BufferGeometry();
    puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPositions, 3));
    puffGeo.setAttribute('color', new THREE.BufferAttribute(puffColors, 3));
    const puffs = new THREE.Points(puffGeo, new THREE.PointsMaterial({
      size: mobile ? 0.1 : 0.115,
      map: mats?.textures?.snow || null,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false
    }));
    puffs.frustumCulled = false;
    puffs.renderOrder = 6;
    group.add(puffs);

    const puffPool = Array.from({ length: PUFF_COUNT }, () => ({ life: 0, max: 1, x: 0, y: -5, z: 0, vx: 0, vy: 0, vz: 0 }));
    let puffCursor = 0;
    let puffTimer = 0;

    /* ---------------- Fairy light points (tree + cab + lamp) ---------------- */

    if (bulbPositions.length) {
      const bulbGeo = new THREE.BufferGeometry();
      bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
      bulbGeo.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
      const bulbs = new THREE.Points(bulbGeo, new THREE.PointsMaterial({
        size: mobile ? 0.044 : 0.05,
        map: mats?.textures?.snow || null,
        vertexColors: true,
        transparent: true,
        alphaTest: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      bulbs.frustumCulled = false;
      bulbs.renderOrder = 8;
      group.add(bulbs);
    }
    if (glowTexture && haloPositions.length) {
      const haloGeo = new THREE.BufferGeometry();
      haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(haloPositions, 3));
      haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(haloColors, 3));
      const halos = new THREE.Points(haloGeo, new THREE.PointsMaterial({
        size: mobile ? 0.145 : 0.175,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      halos.frustumCulled = false;
      halos.renderOrder = 7;
      group.add(halos);
    }

    /* ===================== Motion ===================== */

    const LAP_SECONDS = mobile ? 24 : 21;
    const OMEGA = TAU / LAP_SECONDS;
    const SPEED = OMEGA * TRACK_R;
    const TENDER_OFFSET = (0.2725 * TRAIN_SCALE) / TRACK_R; // angular gap behind the loco
    const THETA_START = 0.62;

    const stackPos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();

    function place(vehicle, angle) {
      vehicle.position.set(Math.cos(angle) * TRACK_R, TRACK_Y, Math.sin(angle) * TRACK_R);
      // Local +X points along the direction of travel; local +Z points inward.
      vehicle.rotation.y = -(angle + Math.PI / 2);
    }

    function update(time, dt = 0.016) {
      const step = Math.min(0.05, dt);
      const theta = THETA_START + time * OMEGA;
      const dist = time * SPEED;

      place(loco, theta);
      place(tender, theta - TENDER_OFFSET);

      // All wheels roll at the speed of travel: smaller wheels turn faster.
      setWheelMatrices(locoInstances, dist);
      setWheelMatrices(tenderInstances, dist);

      // Rods follow the driver crank angle (the two sides are quartered 90°).
      const driverAngle = -dist / DRIVER_R;
      const midDriverX = (DRIVER_X[0] + DRIVER_X[3]) * 0.5;
      for (const rod of rods) {
        const a = driverAngle + rod.phase;
        const cX = CRANK_R * Math.cos(a);
        const cY = CRANK_R * Math.sin(a);
        rod.sideRod.position.set(rod.midDriverX + cX, AXLE_Y + cY, rod.sideRod.position.z);
        const crossX = rod.crossX + cX;
        rod.cross.position.x = crossX;
        p0.set(crossX, AXLE_Y, 0);
        p1.set(rod.mainDriverX + cX, AXLE_Y + cY, 0);
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        rod.mainRod.position.set((p0.x + p1.x) * 0.5, AXLE_Y + dy * 0.5, rod.mainRod.position.z);
        rod.mainRod.rotation.z = Math.atan2(dy, dx);
        rod.mainRod.scale.x = Math.sqrt(dx * dx + dy * dy);
      }

      // Steam puffs from the smokestack, drifting up with a little back-flow.
      puffTimer += step;
      const emitEvery = 0.19;
      while (puffTimer >= emitEvery) {
        puffTimer -= emitEvery;
        const back = 0.146 * TRAIN_SCALE;
        stackPos.set(
          Math.cos(theta) * TRACK_R - Math.sin(theta) * back,
          TRACK_Y + 0.222 * TRAIN_SCALE,
          Math.sin(theta) * TRACK_R + Math.cos(theta) * back
        );
        tangent.set(-Math.sin(theta), 0, Math.cos(theta));
        const p = puffPool[puffCursor];
        puffCursor = (puffCursor + 1) % PUFF_COUNT;
        p.max = 1.25 + rnd() * 0.4;
        p.life = p.max;
        p.x = stackPos.x + (rnd() - 0.5) * 0.012;
        p.y = stackPos.y;
        p.z = stackPos.z + (rnd() - 0.5) * 0.012;
        p.vx = tangent.x * SPEED * 0.12 + (rnd() - 0.5) * 0.02;
        p.vy = 0.075 + rnd() * 0.045;
        p.vz = tangent.z * SPEED * 0.12 + (rnd() - 0.5) * 0.02;
      }
      for (let i = 0; i < PUFF_COUNT; i++) {
        const p = puffPool[i];
        if (p.life > 0) {
          p.life -= step;
          p.x += p.vx * step;
          p.y += p.vy * step;
          p.z += p.vz * step;
          p.vy *= 1 - 0.35 * step;
          const u = 1 - Math.max(0, p.life) / p.max;
          const fade = Math.min(1, u / 0.12) * Math.pow(1 - u, 1.35);
          const warm = 0.92 + 0.08 * Math.sin(time * 3 + i);
          puffPositions[i * 3] = p.x;
          puffPositions[i * 3 + 1] = p.life > 0 ? p.y : -5;
          puffPositions[i * 3 + 2] = p.z;
          puffColors[i * 3] = 0.8 * fade;
          puffColors[i * 3 + 1] = 0.84 * fade * warm;
          puffColors[i * 3 + 2] = 0.92 * fade;
        } else if (puffColors[i * 3] !== 0) {
          puffColors[i * 3] = 0;
          puffColors[i * 3 + 1] = 0;
          puffColors[i * 3 + 2] = 0;
          puffPositions[i * 3 + 1] = -5;
        }
      }
      puffGeo.attributes.position.needsUpdate = true;
      puffGeo.attributes.color.needsUpdate = true;
    }

    /* ---------------- Merge static meshes ---------------- */

    const dynamic = new Set([loco, tender]);
    mergeStaticMeshes(group, {
      vertexColorSimple: true,
      skip: (mesh) => {
        let node = mesh;
        while (node && node !== group) {
          if (dynamic.has(node)) return true;
          node = node.parent;
        }
        return false;
      }
    });

    group.userData = {
      railRadius: TRACK_R,
      lapSeconds: LAP_SECONDS,
      wheels: {
        perSide: { leading: 1, drivers: 4, trailing: 2 },
        locoTotal: locoWheelDefs.length * 2,
        tenderPerSide: tenderWheelDefs.length
      }
    };

    update(0, 0.016);
    return { group, update, darkness: 1 };
  }
};
