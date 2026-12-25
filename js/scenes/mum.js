import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createKnitSet, createMasonrySet, createRoofTileSet, createSnowBasin,
  createDetailedPine, createFractalTree, createFrostShrub, createTwigTexture,
  tubeAlong, resetMaterialCache
} from './kit.js';

/* =====================================================================
 * Procedural textures (small canvases, built once)
 * ===================================================================== */

/** Classic tartan: deep red ground, forest green, navy, cream and gold lines. */
function makeTartanTexture(mobile) {
  const S = mobile ? 48 : 64;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8a1c22';
  ctx.fillRect(0, 0, S, S);
  // Repeated half-sett so the weave tiles cleanly.
  const half = S / 2;
  const band = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) ctx.fillRect(x + i * half, y + j * half, w, h);
    }
  };
  band(0, 0, half * 0.34, S, 'rgba(28, 74, 48, 0.78)');
  band(0, 0, S, half * 0.34, 'rgba(28, 74, 48, 0.78)');
  band(half * 0.42, 0, half * 0.12, S, 'rgba(22, 32, 58, 0.85)');
  band(0, half * 0.42, S, half * 0.12, 'rgba(22, 32, 58, 0.85)');
  band(half * 0.30, 0, Math.max(1, S * 0.03), S, 'rgba(224, 196, 128, 0.8)');
  band(0, half * 0.30, S, Math.max(1, S * 0.03), 'rgba(224, 196, 128, 0.8)');
  band(half * 0.24, 0, Math.max(1, S * 0.02), S, 'rgba(240, 228, 200, 0.55)');
  band(0, half * 0.24, S, Math.max(1, S * 0.02), 'rgba(240, 228, 200, 0.55)');
  return canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 });
}

/** Warm glowing window pane: amber lamp light with soft side curtains. */
function makeWindowTexture(mobile) {
  const W = mobile ? 48 : 64;
  const H = mobile ? 96 : 128;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fff0c4');
  g.addColorStop(0.45, '#ffd88e');
  g.addColorStop(1, '#eaa252');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const lamp = ctx.createRadialGradient(W * 0.5, H * 0.42, 0, W * 0.5, H * 0.42, W * 0.85);
  lamp.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
  lamp.addColorStop(0.5, 'rgba(255, 226, 166, 0.35)');
  lamp.addColorStop(1, 'rgba(255, 200, 130, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  // Warm curtains at the sides.
  ctx.fillStyle = 'rgba(112, 52, 22, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.26, 0);
  ctx.quadraticCurveTo(W * 0.13, H * 0.42, 0, H * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W * 0.74, 0);
  ctx.quadraticCurveTo(W * 0.87, H * 0.42, W, H * 0.78);
  ctx.closePath();
  ctx.fill();
  // Pelmet shadow along the top.
  ctx.fillStyle = 'rgba(84, 38, 18, 0.45)';
  ctx.fillRect(0, 0, W, H * 0.07);
  return canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 });
}

/* =====================================================================
 * Globe Four — Mum. A cosy English country cottage in a snowy globe,
 * dressed in classic Ralph Lauren Christmas style: warm white fairy
 * lights only, evergreens, red and tartan accents, glowing lamplit
 * windows with no figures in them, and a snowman in the garden that looks
 * up at the viewer and waves.
 * ===================================================================== */

export default {
  id: 'mum',
  label: 'Mum',
  placeholder: false,

  create({ mats, mobile = false } = {}) {
    resetMaterialCache();
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;
    const TOP = -0.5;
    const rnd = mulberry32(20261225);

    /* ---------------- Shared materials ---------------- */

    const snowPlain = snowMat({ roughness: 0.85 });
    // Smooth white snow surface for the basin; the soil shows below it.
    const snowGroundMat = snowMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.42 });

    // Walls and roof carry relief maps: each stone and brick is raised with
    // recessed mortar, and the roof is laid in overlapping tile courses.
    const stoneSet = createMasonrySet({
      w: mobile ? 96 : 128, h: mobile ? 96 : 128, base: '#c2a37e', mortar: '#7d6a54',
      kind: 'stone', seed: 14, bumpStrength: 3.4
    });
    const stoneWall = std(0xffffff, {
      map: stoneSet.map,
      bumpMap: stoneSet.bumpMap,
      normalMap: stoneSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      bumpScale: 0.02,
      roughness: 0.92,
      envMapIntensity: 0.32
    });
    const brickSet = createMasonrySet({
      w: 96, h: 96, base: '#8f4638', mortar: '#bda98f', kind: 'brick', seed: 8, bumpStrength: 3.4
    });
    const brickMat = std(0xffffff, {
      map: brickSet.map,
      bumpMap: brickSet.bumpMap,
      normalMap: brickSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      bumpScale: 0.02,
      roughness: 0.9,
      envMapIntensity: 0.35
    });
    const tileSet = createRoofTileSet({ w: 128, h: 128, base: '#5c4237', dark: '#2a1d18', rows: 8, cols: 8, seed: 5 });
    const roofMat = std(0xffffff, {
      map: tileSet.map,
      bumpMap: tileSet.bumpMap,
      normalMap: tileSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      bumpScale: 0.02,
      roughness: 0.86,
      envMapIntensity: 0.4
    });
    const timberMat = std(0x3a271a, { roughness: 0.78, envMapIntensity: 0.38 });
    const frameMat = std(0x4c3725, { roughness: 0.8, envMapIntensity: 0.4 });
    const doorRed = std(0x8f1f24, { roughness: 0.5, envMapIntensity: 0.65 });
    const doorRedDark = std(0x6d161a, { roughness: 0.55, envMapIntensity: 0.55 });
    const shutterGreen = std(0x234b3a, { roughness: 0.86, envMapIntensity: 0.35 });
    const wreathGreen = std(0x1b4a32, { roughness: 0.9, envMapIntensity: 0.35 });
    const boxGreen = std(0x214232, { roughness: 0.88, envMapIntensity: 0.35 });
    const berryRed = std(0xa31d24, { roughness: 0.42, envMapIntensity: 0.8 });
    const baubleRed = std(0xb2242a, { roughness: 0.24, metalness: 0.15, envMapIntensity: 1.05 });
    const brassMat = std(0xd2a553, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.3 });
    const ironMat = std(0x1f1b18, { metalness: 0.45, roughness: 0.58, envMapIntensity: 0.5 });
    const fenceMat = std(0xd9cdb4, { roughness: 0.88, envMapIntensity: 0.36 });
    const flagMat = std(0x8d8579, { roughness: 0.9, envMapIntensity: 0.3 });
    const barkMat = std(0x4a3122, { roughness: 0.95, envMapIntensity: 0.3 });
    const coreMat = std(0x163627, { roughness: 0.95, envMapIntensity: 0.3 });
    const boughMat = new THREE.MeshStandardMaterial({
      map: createBoughTexture(mobile, 0),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0,
      envMapIntensity: 0.35,
      color: 0xffffff
    });
    const twigMat = new THREE.MeshStandardMaterial({
      map: createTwigTexture(mobile, 2),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.86,
      envMapIntensity: 0.35,
      color: 0xffffff
    });
    const tartanMat = std(0xffffff, { map: makeTartanTexture(mobile), roughness: 0.86, envMapIntensity: 0.35 });
    const windowMat = new THREE.MeshBasicMaterial({
      map: makeWindowTexture(mobile),
      color: new THREE.Color(1.9, 1.55, 1.05),
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const bulbWarm = glowMat(3.1, 2.05, 0.95); // warm white only, no colours
    const lanternGlow = glowMat(2.9, 1.9, 0.82);

    // Snowman and silhouette materials.
    const coalMat = std(0x15100d, { roughness: 0.6 });
    const carrotMat = std(0xdf7a2f, { roughness: 0.55 });
    const snowmanTwig = std(0x4c3322, { roughness: 0.92 });
    const snowmanHat = std(0x211b19, { roughness: 0.8 });
    const cheekMat = std(0xe59a8a, { roughness: 0.85 });

    // Fairy light and halo points are collected here and emitted as Points.
    const bulbPositions = [];
    const bulbColors = [];
    const haloPositions = [];
    const haloColors = [];
    const addBulb = (x, y, z, strength = 1) => {
      bulbPositions.push(x, y, z);
      bulbColors.push(3.1 * strength, 2.02 * strength, 0.9 * strength);
      haloPositions.push(x, y, z);
      haloColors.push(1.15 * strength, 0.74 * strength, 0.33 * strength);
    };
    const addHalo = (x, y, z, r = 1.0, g = 0.68, b = 0.34) => {
      haloPositions.push(x, y, z);
      haloColors.push(r, g, b);
    };

    /* ---------------- Snow basin filling the globe ---------------- */

    const footprints = [
      { x: 0.0, z: -0.52, r: 0.34, s: 0.44 },   // centred cottage front
      { x: 0.0, z: -0.36, r: 0.26, s: 0.36 },   // path in front of door
      { x: -0.68, z: -0.15, r: 0.18, s: 0.42 }, // big pine
      { x: 0.64, z: -0.12, r: 0.13, s: 0.4 },   // small pine
      { x: -0.56, z: 0.16, r: 0.1, s: 0.34 },   // bare tree
      { x: 0.36, z: 0.34, r: 0.11, s: 0.36 },   // snowman
      { x: -0.74, z: 0.4, r: 0.08, s: 0.3 }     // fence
    ];
    const basin = createSnowBasin({
      radius: 1.16,
      topY: TOP,
      amp: 0.02,
      seed: 41,
      footprints,
      mobile,
      material: snowGroundMat
    });
    group.add(basin.mesh);
    const groundAt = basin.heightAt;

    /* ---------------- Cottage layout constants ---------------- */

    // The cottage sits centred at the back of the globe and is large: the
    // front facade is a wide vertical cylinder arc (r = rFront) that fills
    // the middle of the view, and the back wall follows the glass sphere at
    // every height, so there is no gap behind it.
    const COT = { angle: Math.PI, arc: 1.3, rFront: 0.55, wallTop: 0.5, gable: 0.26, rSafe: 1.13 };
    const halfArc = COT.arc * 0.5;
    const RF = COT.rFront;
    // Facade-relative radius: the cottage parts were first built around a
    // facade at radius 0.8, so F() moves them onto the new, closer facade.
    const F = (v) => RF + (v - 0.8);
    const gx = Math.sin(COT.angle) * RF;
    const gz = Math.cos(COT.angle) * RF;
    const baseY = groundAt(gx, gz) - 0.045;

    const cot = new THREE.Group();
    cot.position.set(0, baseY, 0);
    cot.rotation.y = COT.angle;
    group.add(cot);

    const rGlassLocal = (y) => Math.sqrt(Math.max(0.04, COT.rSafe * COT.rSafe - (baseY + y) * (baseY + y)));
    const rBack = (y) => rGlassLocal(y) + 0.004;
    const rRidge = COT.rFront + (rBack(COT.wallTop) - COT.rFront) * 0.46;
    const ridgeY = COT.wallTop + COT.gable;
    const rAt = (a, r, y) => new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    const aOfU = (u) => -halfArc + u * COT.arc;
    // Rotate a cottage-local point into the scene, adding the base height.
    const cotToScene = (x, y, z) => {
      const c = Math.cos(COT.angle);
      const s = Math.sin(COT.angle);
      return [x * c + z * s, baseY + y, -x * s + z * c];
    };
    const addCotBulb = (p, strength = 1) => {
      const q = cotToScene(p.x, p.y, p.z);
      addBulb(q[0], q[1], q[2], strength);
    };
    const pt = (a, r, y) => {
      const p = rAt(a, r, y);
      return [p.x, p.y, p.z];
    };

    const segs = mobile ? 12 : 22;
    // Curved strip on the facade or roof: u runs along the arc, v runs up.
    function strip({ a0 = -halfArc, a1 = halfArc, nCols = segs, nRows = 1, point, flip = true, uvU = 1, uvV = 1 }) {
      const pos = [];
      const uv = [];
      const idx = [];
      const rc = nRows + 1;
      for (let j = 0; j <= nCols; j++) {
        for (let k = 0; k <= nRows; k++) {
          const a = a0 + (a1 - a0) * (j / nCols);
          const p = point(a, k / nRows);
          pos.push(p[0], p[1], p[2]);
          uv.push((j / nCols) * uvU, (k / nRows) * uvV);
        }
      }
      for (let j = 0; j < nCols; j++) {
        for (let k = 0; k < nRows; k++) {
          const a = j * rc + k;
          const b = a + 1;
          const c = (j + 1) * rc + k;
          const d = c + 1;
          if (flip) idx.push(a, b, c, b, d, c);
          else idx.push(a, c, b, c, d, b);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    }

    /* ---------------- Cottage shell ---------------- */

    // Front wall (faces the centre of the globe).
    cot.add(new THREE.Mesh(
      strip({
        point: (a, v) => pt(a, COT.rFront, 0.02 + v * (COT.wallTop - 0.02)),
        flip: true,
        uvU: COT.arc * 1.15,
        uvV: COT.wallTop * 2.2
      }),
      stoneWall
    ));
    // Back wall hugging the glass.
    cot.add(new THREE.Mesh(
      strip({
        point: (a, v) => {
          const y = 0.02 + v * (COT.wallTop - 0.02);
          return pt(a, rBack(y), y);
        },
        flip: false,
        uvU: COT.arc * 1.15,
        uvV: COT.wallTop * 2.2
      }),
      stoneWall
    ));
    // Stone plinth around the front.
    cot.add(new THREE.Mesh(
      strip({
        point: (a, v) => pt(a, COT.rFront - 0.012, v * 0.075),
        flip: true,
        uvU: COT.arc * 1.2,
        uvV: 0.3
      }),
      brickMat
    ));
    // Timber bands between the two window rows and under the eave.
    for (const [y0, y1] of [[0.375, 0.393], [COT.wallTop - 0.02, COT.wallTop + 0.004]]) {
      cot.add(new THREE.Mesh(
        strip({
          point: (a, v) => pt(a, COT.rFront - 0.013, y0 + v * (y1 - y0)),
          flip: true
        }),
        timberMat
      ));
    }
    // Timber posts between the bays.
    for (const u of [0.2, 0.4, 0.6, 0.8]) {
      const a = aOfU(u);
      const post = new THREE.Mesh(rbox(0.018, COT.wallTop - 0.075, 0.02, 0.005, 1), timberMat);
      post.position.set(Math.sin(a) * (COT.rFront - 0.014), (0.075 + COT.wallTop) * 0.5 + 0.005, Math.cos(a) * (COT.rFront - 0.014));
      post.rotation.y = a;
      cot.add(post);
    }

    // Gable end walls (the low-angle end faces the viewer).
    const capProfile = [
      [COT.rFront, 0.02],
      [rBack(0.02), 0.02],
      [rBack(COT.wallTop), COT.wallTop],
      [rRidge, ridgeY],
      [COT.rFront, COT.wallTop]
    ];
    for (const side of [-1, 1]) {
      const a = side * halfArc;
      const pos = [];
      const uv = [];
      for (const [pr, py] of capProfile) {
        pos.push(Math.sin(a) * pr, py, Math.cos(a) * pr);
        uv.push(pr * 2, py * 2);
      }
      const idx = side < 0 ? [0, 1, 2, 0, 2, 3, 0, 3, 4] : [0, 2, 1, 0, 3, 2, 0, 4, 3];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      cot.add(new THREE.Mesh(geo, stoneWall));
    }

    // Steep roof: front slope faces the viewer, back slope tucks to the glass.
    const eaveF = { r: COT.rFront - 0.03, y: COT.wallTop + 0.004 };
    const eaveB = { r: rBack(COT.wallTop) + 0.012, y: COT.wallTop + 0.004 };
    const ridge = { r: rRidge, y: ridgeY };
    const slope = (from, to, flip, mat, lift = 0) => {
      const mesh = new THREE.Mesh(
        strip({
          point: (a, v) => pt(a, from.r + (to.r - from.r) * v, from.y + (to.y - from.y) * v + lift),
          nRows: 3,
          flip
        }),
        mat
      );
      cot.add(mesh);
      return mesh;
    };
    // Tiled roof slopes; snow lies thick along the upper half and in patches
    // lower down, so the tile courses show through.
    slope(eaveF, ridge, true, roofMat);
    slope(eaveB, ridge, false, roofMat);
    const snowEdgeF = { r: eaveF.r + (ridge.r - eaveF.r) * 0.46, y: eaveF.y + (ridge.y - eaveF.y) * 0.46 };
    slope({ r: snowEdgeF.r, y: snowEdgeF.y + 0.028 }, { r: ridge.r, y: ridge.y + 0.036 }, true, snowPlain);
    slope({ r: eaveB.r + 0.003, y: eaveB.y + 0.03 }, { r: ridge.r, y: ridge.y + 0.036 }, false, snowPlain);

    // Thick snow roll along the ridge, and a soft roll where the snow sheet ends.
    const ridgePts = [];
    const snowEdgePts = [];
    for (let i = 0; i <= 8; i++) {
      const a = -halfArc - 0.005 + (i / 8) * (COT.arc + 0.01);
      ridgePts.push(rAt(a, ridge.r, ridge.y + 0.042));
      snowEdgePts.push(rAt(a, snowEdgeF.r, snowEdgeF.y + 0.03));
    }
    cot.add(tubeAlong(ridgePts, mobile ? 0.026 : 0.03, snowPlain, mobile ? 10 : 16, 6));
    cot.add(tubeAlong(snowEdgePts, mobile ? 0.014 : 0.017, snowPlain, mobile ? 10 : 16, 5));

    // Soft snow patches resting on the lower tiles.
    for (const [a, rF, sx] of [[-0.3, 0.24, 1.3], [-0.1, 0.38, 1.0], [0.12, 0.26, 1.4], [0.28, 0.36, 1.1]]) {
      const rr = eaveF.r + (ridge.r - eaveF.r) * rF;
      const yy = eaveF.y + (ridge.y - eaveF.y) * rF + 0.032;
      const lump = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), snowPlain);
      lump.scale.set(sx, 0.34, 0.7);
      lump.position.copy(rAt(a, rr, yy));
      lump.rotation.y = a;
      cot.add(lump);
    }
    // Eave fascia board at the front roof edge.
    cot.add(new THREE.Mesh(
      strip({
        point: (a, v) => pt(a, eaveF.r + 0.006, COT.wallTop - 0.012 + v * 0.03),
        flip: true
      }),
      timberMat
    ));
    // Half-round gutter along the front eave with downpipes at both gable ends.
    {
      const gPts = [];
      const n = mobile ? 8 : 14;
      for (let i = 0; i <= n; i++) {
        const a = -halfArc - 0.006 + (i / n) * (COT.arc + 0.012);
        gPts.push(rAt(a, eaveF.r + 0.014, COT.wallTop - 0.004));
      }
      cot.add(tubeAlong(gPts, 0.013, ironMat, mobile ? 12 : 20, 6));
      for (const side of [-1, 1]) {
        const a = side * (halfArc - 0.035);
        const gr = eaveF.r + 0.014;
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, COT.wallTop - 0.075, 7), ironMat);
        pipe.position.set(Math.sin(a) * gr, COT.wallTop * 0.5 - 0.045, Math.cos(a) * gr);
        cot.add(pipe);
        const shoe = new THREE.Mesh(rbox(0.022, 0.02, 0.03, 0.004, 1), ironMat);
        shoe.position.set(Math.sin(a) * (gr + 0.012), COT.wallTop - 0.1, Math.cos(a) * (gr + 0.012));
        shoe.rotation.y = a;
        cot.add(shoe);
      }
    }

    // Brick chimney on the ridge, with a cap and snow.
    {
      const aC = 0.17;
      const rC = ridge.r - 0.015;
      const yC = ridgeY - 0.02;
      const chim = new THREE.Mesh(rbox(0.06, 0.17, 0.06, 0.012, 2), brickMat);
      chim.position.copy(rAt(aC, rC, yC + 0.08));
      chim.rotation.y = aC;
      cot.add(chim);
      const cap = new THREE.Mesh(rbox(0.078, 0.02, 0.078, 0.007, 1), roofMat);
      cap.position.copy(rAt(aC, rC, yC + 0.172));
      cap.rotation.y = aC;
      cot.add(cap);
      // Two clay chimney pots side by side, with a stone mid-band and snow.
      for (const off of [-0.018, 0.018]) {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.05, 10), brickMat);
        pot.position.copy(rAt(aC, rC, yC + 0.2));
        pot.position.x += Math.cos(aC) * off;
        pot.position.z -= Math.sin(aC) * off;
        cot.add(pot);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.008, 10), ironMat);
        rim.position.copy(pot.position);
        rim.position.y += 0.027;
        cot.add(rim);
      }
      const band = new THREE.Mesh(rbox(0.068, 0.016, 0.068, 0.006, 1), stoneWall);
      band.position.copy(rAt(aC, rC, yC + 0.146));
      band.rotation.y = aC;
      cot.add(band);
      const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), snowPlain);
      capSnow.scale.set(1.05, 0.42, 0.78);
      capSnow.position.copy(rAt(aC, rC, yC + 0.19));
      capSnow.rotation.y = aC;
      cot.add(capSnow);
    }

    /* ---------------- Windows, shutters, window boxes ---------------- */

    function addWindow({ a, yBottom, w, h, colsPaned, rowsPaned, shutters = false, box = false, framePad = 0.024 }) {
      const yc = yBottom + h * 0.5;
      // Frame border behind the pane.
      const frame = new THREE.Mesh(rbox(w + framePad, h + framePad, 0.014, 0.006, 2), frameMat);
      frame.position.copy(rAt(a, F(0.794), yc));
      frame.rotation.y = a;
      cot.add(frame);
      // Glowing pane.
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat);
      pane.position.copy(rAt(a, F(0.786), yc));
      pane.rotation.y = a + Math.PI;
      cot.add(pane);
      // Muntin bars in front of the pane.
      const mv = new THREE.Mesh(rbox(0.006, h, 0.008, 0.002, 1), frameMat);
      mv.position.copy(rAt(a, F(0.782), yc));
      mv.rotation.y = a;
      cot.add(mv);
      for (let r = 1; r < rowsPaned; r++) {
        const mh = new THREE.Mesh(rbox(w, 0.006, 0.008, 0.002, 1), frameMat);
        mh.position.copy(rAt(a, F(0.782), yBottom + (h * r) / rowsPaned));
        mh.rotation.y = a;
        cot.add(mh);
      }
      // Sill and snow on it.
      const sill = new THREE.Mesh(rbox(w + 0.05, 0.014, 0.036, 0.005, 1), frameMat);
      sill.position.copy(rAt(a, F(0.787), yBottom - 0.018));
      sill.rotation.y = a;
      cot.add(sill);
      const sillSnow = new THREE.Mesh(new THREE.SphereGeometry(w * 0.52, 8, 5), snowPlain);
      sillSnow.scale.set(1.0, 0.3, 0.45);
      sillSnow.position.copy(rAt(a, F(0.775), yBottom - 0.008));
      sillSnow.rotation.y = a;
      cot.add(sillSnow);
      if (shutters) {
        const da = (w * 0.5 + 0.024) / F(0.8);
        for (const side of [-1, 1]) {
          const aS = a + side * da;
          const shutter = new THREE.Mesh(rbox(0.022, h + 0.02, 0.008, 0.003, 1), shutterGreen);
          shutter.position.copy(rAt(aS, F(0.795), yc));
          shutter.rotation.y = aS + side * 0.14;
          cot.add(shutter);
        }
      }
      if (box) {
        const planter = new THREE.Mesh(rbox(w + 0.024, 0.034, 0.038, 0.008, 1), boxGreen);
        planter.position.copy(rAt(a, F(0.774), yBottom - 0.036));
        planter.rotation.y = a;
        cot.add(planter);
        for (let i = 0; i < 4; i++) {
          const da = ((i - 1.5) / 4) * (w * 0.92 / F(0.79));
          const t = (i + 0.5) / 4;
          const aB = a + da;
          const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.017, 7, 5), i % 2 ? wreathGreen : boxGreen);
          tuft.scale.set(1.2, 1.0, 0.9);
          tuft.position.copy(rAt(aB, F(0.766), yBottom - 0.018 + (i % 2) * 0.004));
          cot.add(tuft);
          if (i % 2 === 0) {
            const berry = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 6, 5), berryRed);
            berry.position.copy(rAt(aB + 0.008, F(0.757), yBottom - 0.01));
            cot.add(berry);
          }
          void t;
        }
      }
    }

    // Four tall ground-floor windows: the lit stages for the silhouettes.
    const WIN = { bottom: 0.06, height: 0.3, width: 0.105 };
    const windowUs = [0.105, 0.32, 0.68, 0.895];
    windowUs.forEach((u, i) => {
      addWindow({
        a: aOfU(u), yBottom: WIN.bottom, w: WIN.width, h: WIN.height,
        colsPaned: 2, rowsPaned: 4, shutters: true, box: i === 1 || i === 2 || i === 3
      });
    });
    // Two small upper windows tucked under the eaves.
    for (const u of [0.32, 0.68]) {
      addWindow({
        a: aOfU(u), yBottom: 0.408, w: 0.085, h: 0.06,
        colsPaned: 2, rowsPaned: 2, shutters: false, framePad: 0.02
      });
    }
    // One small lit window in the visible gable end.
    {
      const a = -halfArc;
      const rG = RF + (rBack(0.3) - RF) * 0.45;
      const yG = 0.56;
      const gableWin = new THREE.Group();
      gableWin.position.copy(rAt(a, rG, yG));
      gableWin.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a));
      const frame = new THREE.Mesh(rbox(0.052, 0.068, 0.01, 0.005, 1), frameMat);
      gableWin.add(frame);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.052), windowMat);
      pane.position.z = 0.0065;
      gableWin.add(pane);
      const mv = new THREE.Mesh(rbox(0.005, 0.052, 0.006, 0.002, 1), frameMat);
      mv.position.z = 0.011;
      gableWin.add(mv);
      const mh = new THREE.Mesh(rbox(0.036, 0.005, 0.006, 0.002, 1), frameMat);
      mh.position.z = 0.011;
      gableWin.add(mh);
      cot.add(gableWin);
    }

    /* ---------------- Red front door, wreath and garland ---------------- */

    const doorW = 0.105;
    const doorBottom = 0.042;
    const doorTop = 0.308;
    {
      const door = new THREE.Mesh(rbox(doorW, doorTop - doorBottom, 0.018, 0.01, 2), doorRed);
      door.position.copy(rAt(0, F(0.788), (doorBottom + doorTop) * 0.5));
      cot.add(door);
      for (const [py, ph] of [[0.115, 0.105], [0.235, 0.115]]) {
        const panel = new THREE.Mesh(rbox(doorW - 0.04, ph, 0.006, 0.004, 1), doorRedDark);
        panel.position.copy(rAt(0, F(0.778), py));
        cot.add(panel);
      }
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), brassMat);
      knob.position.copy(rAt(0.042, F(0.776), 0.172));
      cot.add(knob);
      // Timber door frame and lintel.
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(rbox(0.022, 0.29, 0.024, 0.005, 1), timberMat);
        const aP = side * ((doorW * 0.5 + 0.012) / F(0.79));
        post.position.copy(rAt(aP, F(0.792), 0.188));
        post.rotation.y = aP;
        cot.add(post);
      }
      const lintel = new THREE.Mesh(rbox(0.17, 0.026, 0.03, 0.006, 1), timberMat);
      lintel.position.copy(rAt(0, F(0.792), 0.322));
      lintel.rotation.y = 0;
      cot.add(lintel);

      // Brick step, with snow piled either side.
      const step = new THREE.Mesh(rbox(0.16, 0.04, 0.085, 0.012, 2), brickMat);
      step.position.copy(rAt(0, F(0.745), 0.022));
      cot.add(step);
      for (const side of [-1, 1]) {
        const drift = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), snowPlain);
        drift.scale.set(1.0, 0.5, 0.7);
        drift.position.copy(rAt(side * 0.095, F(0.76), 0.045));
        cot.add(drift);
      }

      // Wreath: thick greenery ring with red baubles and a tartan bow.
      const wy = 0.216;
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.0115, 8, 22), wreathGreen);
      wreath.position.copy(rAt(0, F(0.774), wy));
      cot.add(wreath);
      const wreathInner = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.007, 6, 18), boxGreen);
      wreathInner.position.copy(rAt(0, F(0.768), wy));
      cot.add(wreathInner);
      for (let i = 0; i < 4; i++) {
        const phi = 0.6 + i * 1.45;
        const bauble = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 7, 5), baubleRed);
        bauble.position.set(Math.cos(phi) * 0.031, wy + Math.sin(phi) * 0.031, F(0.764));
        cot.add(bauble);
        // Tiny warm white bulbs nestled into the wreath.
        const phiB = phi + 0.72;
        addCotBulb(new THREE.Vector3(Math.cos(phiB) * 0.033, wy + Math.sin(phiB) * 0.033, F(0.762)), 0.7);
      }
      // Tartan bow (two loops, knot and tails) at the foot of the wreath.
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(rbox(0.026, 0.015, 0.008, 0.005, 2), tartanMat);
        loop.position.set(side * 0.016, wy - 0.042, F(0.766));
        loop.rotation.z = side * 0.45;
        cot.add(loop);
        const tail = new THREE.Mesh(rbox(0.012, 0.04, 0.005, 0.002, 1), tartanMat);
        tail.position.set(side * 0.012, wy - 0.068, F(0.764));
        tail.rotation.z = side * 0.22;
        cot.add(tail);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 7, 5), tartanMat);
      knot.position.set(0, wy - 0.043, F(0.769));
      cot.add(knot);

      // Greenery garland swagged around the door frame.
      const garlandMat = wreathGreen;
      const leftPts = [rAt(-0.108, F(0.778), 0.06), rAt(-0.11, F(0.776), 0.19), rAt(-0.106, F(0.778), 0.305)];
      const rightPts = leftPts.map((p) => new THREE.Vector3(-p.x, p.y, p.z));
      const topPts = [
        rAt(-0.112, F(0.778), 0.305),
        rAt(-0.06, F(0.774), 0.334),
        rAt(0, F(0.772), 0.34),
        rAt(0.06, F(0.774), 0.334),
        rAt(0.112, F(0.778), 0.305)
      ];
      cot.add(tubeAlong(leftPts, 0.014, garlandMat, 10, 6));
      cot.add(tubeAlong(rightPts, 0.014, garlandMat, 10, 6));
      cot.add(tubeAlong(topPts, 0.015, garlandMat, 14, 6));
      // Warm white bulbs along the top swag.
      for (let i = 0; i < 5; i++) {
        const t = (i + 0.5) / 5;
        const phi = -0.112 + t * 0.224;
        const topY = 0.336 - Math.abs(t - 0.5) * 0.05;
        addCotBulb(rAt(phi, F(0.762), topY), F(0.8));
      }
      // And down both side swags.
      for (const side of [-1, 1]) {
        for (const yy of [0.13, 0.22, 0.29]) {
          addCotBulb(rAt(side * 0.112, F(0.762), yy), 0.75);
        }
      }
      for (const [aX, yY] of [[-0.11, 0.12], [0.11, 0.12], [-0.08, 0.33], [0.08, 0.33]]) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), baubleRed);
        const p = rAt(aX, F(0.764), yY);
        orb.position.set(p.x, p.y, p.z);
        cot.add(orb);
      }
      // Tartan bow on the top of the garland.
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(rbox(0.032, 0.018, 0.009, 0.006, 2), tartanMat);
        loop.position.copy(rAt(side * 0.026, F(0.754), 0.346));
        loop.rotation.z = side * 0.5;
        cot.add(loop);
      }
      const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 5), tartanMat);
      bowKnot.position.copy(rAt(0, F(0.753), 0.35));
      cot.add(bowKnot);
    }

    /* ---------------- Eave garland with warm white bulbs ---------------- */

    {
      const pts = [];
      const n = mobile ? 8 : 12;
      for (let i = 0; i <= n; i++) {
        const a = -halfArc + 0.015 + (i / n) * (COT.arc - 0.03);
        pts.push(rAt(a, eaveF.r - 0.012, COT.wallTop + 0.002));
      }
      cot.add(tubeAlong(pts, 0.0135, wreathGreen, mobile ? 14 : 22, 6));
      const bulbs = mobile ? 10 : 15;
      for (let i = 0; i < bulbs; i++) {
        const t = (i + 0.5) / bulbs;
        const a = -halfArc + 0.03 + t * (COT.arc - 0.06);
        const sag = (i % 2) * 0.012 + 0.008;
        addCotBulb(rAt(a, eaveF.r - 0.026, COT.wallTop + 0.006 - sag), 0.9);
      }
      // Red baubles tucked into the eave garland.
      for (const u of [0.2, 0.5, 0.8]) {
        const a = aOfU(u);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), baubleRed);
        orb.position.copy(rAt(a, eaveF.r - 0.028, COT.wallTop - 0.004));
        cot.add(orb);
      }
    }

    // Warm light spilling from the windows onto the snow in front.
    {
      const spillMat = new THREE.MeshBasicMaterial({
        map: glowTexture || null,
        color: new THREE.Color(1.0, 0.64, 0.3),
        transparent: true,
        opacity: glowTexture ? 0.13 : 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      });
      if (glowTexture) {
        const spill = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.6), spillMat);
        spill.rotation.x = -Math.PI / 2;
        const sr = RF - 0.11;
        spill.position.set(Math.sin(COT.angle) * sr, groundAt(Math.sin(COT.angle) * sr, Math.cos(COT.angle) * sr) + 0.014, Math.cos(COT.angle) * sr);
        spill.renderOrder = 3;
        group.add(spill);
      }
    }
    // Window halos (warm, soft) in front of the ground-floor windows.
    for (const u of windowUs) {
      const a = COT.angle + aOfU(u);
      const rr = RF - 0.16;
      addHalo(Math.sin(a) * rr, baseY + 0.22, Math.cos(a) * rr, 0.95, 0.6, 0.3);
    }

    /* ---------------- Natural trees ---------------- */

    const pineBase = (x, z) => groundAt(x, z) - 0.014;
    group.add(createDetailedPine({
      height: 0.64, radius: 0.22, tiers: mobile ? 4 : 5,
      needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 3, x: -0.68, y: pineBase(-0.68, -0.15), z: -0.15
    }));
    group.add(createDetailedPine({
      height: 0.48, radius: 0.17, tiers: mobile ? 3 : 4,
      needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 6, x: 0.64, y: pineBase(0.64, -0.12), z: -0.12
    }));
    group.add(createFractalTree({
      height: 0.44, depth: 3, barkMat, snowMaterial: snowPlain,
      mobile, seed: 4, x: -0.56, y: groundAt(-0.56, 0.16) - 0.01, z: 0.16
    }));

    // Fuller garden: extra pines and frosted bare trees tucked at the back
    // corners and along the sides, clear of the cottage front and the path.
    group.add(createDetailedPine({
      height: 0.38, radius: 0.145, tiers: mobile ? 3 : 4,
      needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 8, x: -0.82, y: pineBase(-0.82, -0.56), z: -0.56
    }));
    group.add(createDetailedPine({
      height: 0.36, radius: 0.14, tiers: mobile ? 3 : 4,
      needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 11, x: 0.80, y: pineBase(0.80, -0.50), z: -0.50
    }));
    group.add(createDetailedPine({
      height: 0.30, radius: 0.12, tiers: mobile ? 3 : 4,
      needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 14, x: -0.44, y: pineBase(-0.44, -0.62), z: -0.62
    }));
    group.add(createFractalTree({
      height: 0.40, depth: 3, barkMat, snowMaterial: snowPlain,
      mobile, seed: 9, x: 0.50, y: groundAt(0.50, -0.56) - 0.01, z: -0.56
    }));
    group.add(createFractalTree({
      height: 0.34, depth: 3, barkMat, snowMaterial: snowPlain,
      mobile, seed: 12, x: -0.82, y: groundAt(-0.82, 0.32) - 0.01, z: 0.32
    }));

    // Warm white lights wound around the big garden pine.
    {
      const tx = -0.68;
      const tz = -0.15;
      const ty = groundAt(tx, tz);
      const count = mobile ? 14 : 20;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const yy = 0.17 + t * 0.41;
        const rr = 0.21 * (1 - t * 0.82) + 0.015;
        const a = t * 10.5 + 0.6;
        addBulb(tx + Math.cos(a) * rr, ty + yy, tz + Math.sin(a) * rr, 0.85);
      }
      addHalo(tx, ty + 0.36, tz, 0.55, 0.35, 0.16);
      // Small pine: a few warm white bulbs.
      const sx = 0.64;
      const sz = -0.12;
      const sy = groundAt(sx, sz);
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const yy = 0.14 + t * 0.27;
        const rr = 0.155 * (1 - t * 0.8) + 0.012;
        const a = t * 6.8 + 1.3;
        addBulb(sx + Math.cos(a) * rr, sy + yy, sz + Math.sin(a) * rr, 0.72);
      }
      // A few lights caught in the frosted bare tree.
      const bx = -0.56;
      const bz = 0.16;
      const by = groundAt(bx, bz);
      for (const [dx, dy, dz] of [[0.11, 0.21, 0.05], [-0.09, 0.27, -0.04], [0.03, 0.35, 0.08], [-0.04, 0.17, 0.09]]) {
        addBulb(bx + dx, by + dy, bz + dz, 0.7);
      }
    }

    /* ---------------- Holly shrubs with red berries ---------------- */

    for (const [sx, sz, w, h, seed] of [
      [0.44, -0.4, 0.17, 0.12, 1],
      [-0.44, -0.4, 0.16, 0.11, 2],
      [0.62, 0.18, 0.16, 0.1, 3],
      [0.78, 0.36, 0.16, 0.11, 4],
      [-0.30, 0.62, 0.17, 0.12, 5],
      [0.16, 0.64, 0.15, 0.105, 6],
      [0.60, -0.46, 0.16, 0.11, 7],
      [-0.38, -0.54, 0.16, 0.11, 8]
    ]) {
      const shrub = createFrostShrub({
        twigMat, snowMaterial: snowPlain, berryMat: berryRed,
        width: w, height: h, seed
      });
      shrub.position.set(sx, groundAt(sx, sz) - 0.006, sz);
      shrub.rotation.y = seed * 0.7;
      group.add(shrub);
    }

    /* ---------------- Picket fence with a lantern on the left ---------------- */

    const FENCE = { a0: -1.28, a1: -0.76, r: 0.86 };
    {
      const postCount = 2;
      const pickets = 11;
      for (let i = 0; i < pickets; i++) {
        const t = i / (pickets - 1);
        const a = FENCE.a0 + t * (FENCE.a1 - FENCE.a0);
        const x = Math.sin(a) * FENCE.r;
        const z = Math.cos(a) * FENCE.r;
        const gy = groundAt(x, z);
        const picket = new THREE.Mesh(rbox(0.026, 0.105, 0.013, 0.006, 1), fenceMat);
        picket.position.set(x, gy + 0.048, z);
        picket.rotation.y = a;
        group.add(picket);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), snowPlain);
        tip.scale.set(0.9, 0.5, 0.7);
        tip.position.set(x, gy + 0.104, z);
        tip.rotation.y = a;
        group.add(tip);
      }
      // Top and bottom rails following the snow.
      for (const railY of [0.07, 0.03]) {
        const pts = [];
        const n = 8;
        for (let i = 0; i <= n; i++) {
          const a = FENCE.a0 + (i / n) * (FENCE.a1 - FENCE.a0);
          const x = Math.sin(a) * FENCE.r;
          const z = Math.cos(a) * FENCE.r;
          pts.push(new THREE.Vector3(x, groundAt(x, z) + railY, z));
        }
        group.add(tubeAlong(pts, 0.006, fenceMat, 14, 5));
      }
      // Two taller posts; the front one carries a lit lantern.
      for (let pi = 0; pi < postCount; pi++) {
        const a = pi === 0 ? FENCE.a0 : FENCE.a1;
        const x = Math.sin(a) * FENCE.r;
        const z = Math.cos(a) * FENCE.r;
        const gy = groundAt(x, z);
        const post = new THREE.Mesh(rbox(0.038, 0.2, 0.038, 0.008, 2), fenceMat);
        post.position.set(x, gy + 0.095, z);
        post.rotation.y = a;
        group.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 5), snowPlain);
        cap.scale.set(1.1, 0.5, 1.1);
        cap.position.set(x, gy + 0.2, z);
        group.add(cap);
        if (pi === 1) {
          // Lantern: dark iron frame, warm glowing core, snow lid.
          const lx = x;
          const lz = z;
          const ly = gy + 0.265;
          const base = new THREE.Mesh(rbox(0.05, 0.012, 0.05, 0.004, 1), ironMat);
          base.position.set(lx, ly - 0.032, lz);
          group.add(base);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.035, 4), ironMat);
          roof.rotation.y = Math.PI / 4;
          roof.position.set(lx, ly + 0.04, lz);
          group.add(roof);
          for (const [dx, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            const bar = new THREE.Mesh(rbox(0.006, 0.062, 0.006, 0.002, 1), ironMat);
            bar.position.set(lx + dx * 0.019, ly, lz + dz * 0.019);
            group.add(bar);
          }
          const glass = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, 0.032), lanternGlow);
          glass.position.set(lx, ly, lz);
          group.add(glass);
          const lid = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 5), snowPlain);
          lid.scale.set(1.15, 0.5, 1.15);
          lid.position.set(lx, ly + 0.062, lz);
          group.add(lid);
          addBulb(lx, ly, lz, 1.0);
          addHalo(lx, ly, lz, 0.95, 0.58, 0.26);
        }
      }
      // Greenery swag along the fence top with warm white bulbs and a bow.
      const swagPts = [];
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const a = FENCE.a0 + t * (FENCE.a1 - FENCE.a0);
        const x = Math.sin(a) * FENCE.r;
        const z = Math.cos(a) * FENCE.r;
        const sag = Math.sin(Math.PI * t) * 0.022;
        swagPts.push(new THREE.Vector3(x, groundAt(x, z) + 0.092 - sag, z));
      }
      group.add(tubeAlong(swagPts, 0.012, wreathGreen, 18, 6));
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const p = swagPts[Math.round(t * n)];
        addBulb(p.x, p.y - 0.012, p.z, 0.75);
      }
      const mid = swagPts[5];
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(rbox(0.03, 0.016, 0.008, 0.005, 2), tartanMat);
        loop.position.set(mid.x + side * 0.022, mid.y - 0.014, mid.z + 0.014);
        loop.rotation.z = side * 0.5;
        group.add(loop);
      }
    }

    /* ---------------- Snowy stepping-stone path ---------------- */

    {
      const pathPts = [
        [0.0, 0.46], [0.045, 0.35], [-0.03, 0.23], [0.03, 0.11],
        [-0.025, -0.02], [0.025, -0.15], [-0.015, -0.28], [0.0, -0.4]
      ];
      pathPts.forEach(([x, z], i) => {
        const stone = new THREE.Mesh(rbox(0.11, 0.014, 0.075, 0.018, 2), flagMat);
        stone.position.set(x, groundAt(x, z) + 0.004, z);
        stone.rotation.y = 0.12 + i * 0.09;
        group.add(stone);
        const snowPatch = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 5), snowPlain);
        snowPatch.scale.set(1.3, 0.28, 0.75);
        snowPatch.position.set(x + 0.06, groundAt(x + 0.06, z + 0.04) + 0.008, z + 0.04);
        group.add(snowPatch);
      });
    }

    /* ---------------- Snowman looking up at the viewer, waving ---------------- */

    const snowman = new THREE.Group();
    {
      const SN = { x: 0.36, z: 0.34 };
      const sy = groundAt(SN.x, SN.z) - 0.006;
      snowman.position.set(SN.x, sy, SN.z);
      snowman.rotation.y = 0.05;
      group.add(snowman);

      // Three snowballs (static body).
      const baseBall = new THREE.Mesh(new THREE.SphereGeometry(0.108, mobile ? 12 : 18, mobile ? 9 : 13), snowPlain);
      baseBall.scale.set(1.0, 0.94, 1.0);
      baseBall.position.y = 0.097;
      snowman.add(baseBall);
      const midBall = new THREE.Mesh(new THREE.SphereGeometry(0.08, mobile ? 12 : 18, mobile ? 9 : 13), snowPlain);
      midBall.scale.set(1.0, 0.95, 1.0);
      midBall.position.y = 0.198;
      snowman.add(midBall);

      // Coal buttons.
      for (const [by, bz] of [[0.232, 0.066], [0.198, 0.076], [0.164, 0.07]]) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 7, 5), coalMat);
        btn.position.set(0, by, bz);
        snowman.add(btn);
      }

      // Tartan scarf: ring at the neck, tail hanging down the front.
      const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.019, 8, 22), tartanMat);
      scarfRing.rotation.x = Math.PI / 2;
      scarfRing.position.set(0, 0.252, 0.002);
      snowman.add(scarfRing);
      const scarfTail = new THREE.Mesh(rbox(0.036, 0.095, 0.016, 0.007, 2), tartanMat);
      scarfTail.position.set(0.038, 0.202, 0.068);
      scarfTail.rotation.set(-0.16, 0.25, 0.2);
      snowman.add(scarfTail);

      // Head group tilted up so the face looks at the viewer.
      const head = new THREE.Group();
      head.position.set(0, 0.29, 0.006);
      head.rotation.x = -0.32;
      snowman.add(head);
      const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.06, mobile ? 12 : 18, mobile ? 9 : 13), snowPlain);
      head.add(headBall);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 7, 5), coalMat);
        eye.position.set(s * 0.02, 0.016, 0.052);
        head.add(eye);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.011, 7, 5), cheekMat);
        cheek.scale.set(1, 0.7, 0.35);
        cheek.position.set(s * 0.032, -0.007, 0.045);
        head.add(cheek);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.0105, 0.05, 8), carrotMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.0, 0.078);
      head.add(nose);
      for (let i = -2; i <= 2; i++) {
        const coal = new THREE.Mesh(new THREE.SphereGeometry(0.0044, 6, 4), coalMat);
        coal.position.set(i * 0.011, -0.037 + i * i * 0.003, 0.051 - i * i * 0.0014);
        head.add(coal);
      }
      // Dark top hat with a tartan band and a snow cap.
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), snowmanHat);
      brim.position.y = 0.048;
      head.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.039, 0.075, 14), snowmanHat);
      crown.position.y = 0.087;
      head.add(crown);
      const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.017, 14, 1, true), tartanMat);
      hatBand.position.y = 0.06;
      head.add(hatBand);
      const hatSnow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 5), snowPlain);
      hatSnow.scale.set(1.05, 0.3, 1.05);
      hatSnow.position.y = 0.128;
      head.add(hatSnow);

      // Resting twig arm (drawn down by its side).
      snowman.add(limb(new THREE.Vector3(-0.07, 0.228, 0.0), new THREE.Vector3(-0.162, 0.188, 0.022), 0.0075, snowmanTwig, 5, 0.0045));
      snowman.add(limb(new THREE.Vector3(-0.162, 0.188, 0.022), new THREE.Vector3(-0.198, 0.205, 0.03), 0.004, snowmanTwig, 4, 0.0022));
      snowman.add(limb(new THREE.Vector3(-0.162, 0.188, 0.022), new THREE.Vector3(-0.182, 0.162, 0.03), 0.0038, snowmanTwig, 4, 0.002));
    }

    // Waving twig arm with two joints: a shoulder group and an elbow group,
    // so the upper twig and the twig hand swing on separate, offset pivots.
    const waveArm = new THREE.Group();
    const waveElbow = new THREE.Group();
    {
      waveArm.position.set(0.07, 0.235, 0.0);
      snowman.add(waveArm);
      // Upper twig from shoulder to elbow.
      const upperArm = new THREE.Group();
      waveArm.add(upperArm);
      upperArm.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.07, 0, 0), 0.0085, snowmanTwig, 6, 0.0065));
      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 7, 5), snowmanTwig);
      elbowJoint.position.set(0.07, 0, 0);
      upperArm.add(elbowJoint);
      mergeStaticMeshes(upperArm);
      // Forearm and twig fingers from the elbow joint.
      waveElbow.position.set(0.07, 0, 0);
      waveArm.add(waveElbow);
      const armGroup = new THREE.Group();
      waveElbow.add(armGroup);
      armGroup.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 0, 0), 0.0062, snowmanTwig, 6, 0.0042));
      armGroup.add(limb(new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0.098, 0.03, 0.012), 0.0042, snowmanTwig, 5, 0.0024));
      armGroup.add(limb(new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0.092, -0.028, 0.02), 0.004, snowmanTwig, 5, 0.0022));
      armGroup.add(limb(new THREE.Vector3(0.06, 0, 0), new THREE.Vector3(0.102, 0.005, -0.02), 0.004, snowmanTwig, 5, 0.0022));
      mergeStaticMeshes(armGroup);
      waveArm.rotation.z = 0.82;
      waveArm.rotation.x = 0.1;
    }

    /* ---------------- Cutaway burrow with a sleeping fox in the soil ---------------- */

    const burrow = new THREE.Group();
    {
      const soilR = Math.sqrt(Math.max(0.04, 1.16 * 1.16 - 0.69 * 0.69)) - 0.004;
      const ang = 0.34;
      const bp = new THREE.Vector3(Math.sin(ang) * soilR, -0.69, Math.cos(ang) * soilR);
      burrow.position.copy(bp);
      // Face the opening outward from the globe's centre and tilt with the
      // curved soil surface so the cutaway is seen straight on.
      burrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bp.clone().normalize());
      group.add(burrow);

      const cavityMat = std(0x1b110b, { roughness: 0.98, emissive: 0x120a06, emissiveIntensity: 0.6 });
      const rimMat = std(0x5c4029, { roughness: 0.96, emissive: 0x24160d, emissiveIntensity: 0.5, side: THREE.DoubleSide });
      const foxMat = std(0xc4632a, { roughness: 0.86, emissive: 0x4a1f0b, emissiveIntensity: 0.7 });
      const foxWhite = std(0xf1e6d2, { roughness: 0.88, emissive: 0x40372c, emissiveIntensity: 0.6 });
      const foxDark = std(0x2a1a12, { roughness: 0.7 });

      // Dark hollow set just under the soil surface.
      const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 12), cavityMat);
      cavity.scale.set(1.18, 0.78, 0.42);
      cavity.position.set(0, 0, -0.028);
      burrow.add(cavity);

      // Raised earth lip around the opening.
      const lip = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.022, 8, 22), rimMat);
      lip.scale.set(1.18, 0.78, 0.75);
      lip.position.set(0, 0, 0.012);
      burrow.add(lip);

      // Fox curled up asleep inside, facing outward.
      const fox = new THREE.Group();
      fox.position.set(0.006, -0.012, 0.03);
      burrow.add(fox);

      const foxBody = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), foxMat);
      foxBody.scale.set(1.35, 0.72, 0.74);
      foxBody.position.set(-0.01, 0.004, 0);
      fox.add(foxBody);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), foxWhite);
      belly.scale.set(1.2, 0.5, 0.56);
      belly.position.set(0.026, -0.026, 0.03);
      fox.add(belly);

      // Head resting on paws, turned out to the viewer.
      const foxHead = new THREE.Group();
      foxHead.position.set(0.052, 0, 0.035);
      foxHead.rotation.set(0.06, 0.45, -0.12);
      fox.add(foxHead);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 9), foxMat);
      skull.scale.set(1.05, 0.88, 0.92);
      foxHead.add(skull);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 7), foxWhite);
      muzzle.scale.set(0.92, 0.72, 1.2);
      muzzle.position.set(0.026, -0.012, 0.016);
      foxHead.add(muzzle);
      const noseF = new THREE.Mesh(new THREE.SphereGeometry(0.008, 7, 5), foxDark);
      noseF.position.set(0.049, -0.008, 0.022);
      foxHead.add(noseF);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0022, 5, 8, Math.PI), foxDark);
        eye.position.set(0.016 + s * 0.014, 0.01, 0.028 + s * 0.004);
        eye.rotation.set(0.1, s * 0.35, s > 0 ? 0.2 : Math.PI - 0.2);
        foxHead.add(eye);
      }
      // Ears on pivots so they can twitch during a fidget.
      const ears = [];
      for (const s of [-1, 1]) {
        const ear = new THREE.Group();
        ear.position.set(-0.004, 0.026, s * 0.02);
        ear.rotation.z = -0.22;
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.04, 6), foxMat);
        cone.position.y = 0.018;
        ear.add(cone);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.024, 5), foxWhite);
        inner.position.set(0.004, 0.014, 0);
        ear.add(inner);
        foxHead.add(ear);
        ears.push(ear);
      }
      // Curled bushy tail wrapping around the front, with a white tip.
      const tail = new THREE.Group();
      tail.position.set(-0.07, -0.006, 0.025);
      fox.add(tail);
      const tailBody = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 8), foxMat);
      tailBody.scale.set(1.9, 0.62, 0.66);
      tailBody.rotation.z = 0.26;
      tail.add(tailBody);
      const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 7), foxWhite);
      tailTip.scale.set(1.25, 0.8, 0.8);
      tailTip.position.set(0.062, 0.02, 0.004);
      tail.add(tailTip);
      // Front paws tucked under the chin.
      for (const s of [-1, 1]) {
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), foxDark);
        paw.scale.set(1.5, 0.6, 0.9);
        paw.position.set(0.072, -0.03, 0.045 + s * 0.02);
        fox.add(paw);
      }

      burrow.userData = { body: foxBody, head: foxHead, tail, ears, baseHeadY: foxHead.position.y, baseHeadRotZ: foxHead.rotation.z };
    }

    /* ---------------- Fairy light points (all warm white) ---------------- */

    if (bulbPositions.length) {
      const bulbGeo = new THREE.BufferGeometry();
      bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
      bulbGeo.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
      const bulbs = new THREE.Points(bulbGeo, new THREE.PointsMaterial({
        size: mobile ? 0.075 : 0.08,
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
        size: mobile ? 0.3 : 0.34,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      halos.frustumCulled = false;
      halos.renderOrder = 7;
      group.add(halos);
    }

    /* ---------------- Animation ---------------- */

    function update(time) {
      // Snowman waves with a clear side-to-side swing: shoulder leads, the
      // elbow follows a little later, and the head tilts with each wave.
      const wave = Math.sin(time * 3.4);
      waveArm.rotation.z = 0.82 + 0.34 * wave;
      waveArm.rotation.x = 0.1 + 0.06 * Math.sin(time * 1.7);
      waveElbow.rotation.z = 0.18 + 0.32 * Math.sin(time * 3.4 - 0.7);
      waveElbow.rotation.x = 0.14 * Math.sin(time * 1.7 - 0.5);
      if (typeof head !== 'undefined' && head) {
        head.rotation.x = -0.32 + 0.05 * Math.sin(time * 1.7);
        head.rotation.z = 0.07 * Math.sin(time * 3.4 - 0.4);
      }
      snowman.rotation.z = 0.022 * Math.sin(time * 1.7);

      // Burrow fox: slow gentle breathing, a lazy tail flick, and a small
      // fidget every few seconds (ear twitch, head lift, body wiggle).
      {
        const b = burrow.userData;
        const cycle = (time + 1.4) % 7.5;
        let env = 0;
        let wiggle = 0;
        if (cycle > 5.6 && cycle < 6.7) {
          const u = (cycle - 5.6) / 1.1;
          env = Math.sin(Math.PI * u);
          wiggle = Math.sin(u * Math.PI * 5.0);
        }
        const breath = Math.sin(time * 1.7);
        b.body.scale.set(1.35 * (1 + 0.045 * breath), 0.72 * (1 + 0.06 * breath), 0.74 * (1 + 0.03 * breath));
        b.tail.rotation.z = 0.04 * Math.sin(time * 1.1) + 0.24 * env * (0.6 + 0.4 * wiggle);
        b.ears[0].rotation.x = 0.12 * env * Math.max(0, wiggle);
        b.ears[1].rotation.x = 0.1 * env * Math.max(0, -wiggle);
        b.head.position.y = b.baseHeadY + 0.014 * env + 0.002 * breath;
        b.head.rotation.z = b.baseHeadRotZ + 0.17 * env * (0.6 + 0.4 * wiggle);
        b.head.rotation.x = 0.06 + 0.05 * Math.sin(time * 0.9) + 0.1 * env;
      }
    }

    /* ---------------- Merge static meshes ---------------- */

    const dynamic = new Set([waveArm, waveElbow, burrow]);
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

    update(0);
    return { group, update };
  }
};
