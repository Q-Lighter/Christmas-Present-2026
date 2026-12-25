import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createKnitSet, createSnowBasin, createDetailedPine,
  createFrostShrub, createTwigTexture, createMasonrySet,
  resetMaterialCache
} from './kit.js';

/* =====================================================================
 * Procedural textures for the airport (small canvases, built once)
 * ===================================================================== */

function makeRunwayTexture(mobile) {
  const W = mobile ? 192 : 320;
  const H = mobile ? 56 : 84;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(9901);

  // Dark, clear asphalt with a faint sheen along the middle.
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#07080b');
  base.addColorStop(0.5, '#151a22');
  base.addColorStop(1, '#07080b');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / 22; i++) {
    const v = 16 + Math.floor(rnd() * 30);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 8}, ${0.10 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.8, 1 + rnd());
  }
  // Rubber tyre streaks running along the strip.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = 'rgba(6, 7, 9, 0.24)';
    ctx.fillRect(0, H * (0.28 + rnd() * 0.44), W, 1 + rnd() * 2.2);
  }

  const white = 'rgba(244, 246, 250, 0.95)';
  const edgeH = Math.max(1.4, H * 0.024);
  const lineH = Math.max(1.4, H * 0.026);
  // Solid side stripes.
  ctx.fillStyle = white;
  ctx.fillRect(W * 0.025, H * 0.075, W * 0.95, edgeH);
  ctx.fillRect(W * 0.025, H * 0.925 - edgeH, W * 0.95, edgeH);
  // Dashed centreline.
  const dashLen = W * 0.05;
  const gap = W * 0.042;
  for (let x = W * 0.27; x < W * 0.72; x += dashLen + gap) {
    ctx.fillRect(x, H * 0.487, dashLen, lineH);
  }
  // Threshold piano keys at both ends.
  const keyW = W * 0.032;
  for (const right of [false, true]) {
    const x0 = right ? W * 0.868 : W * 0.10;
    for (let i = 0; i < 4; i++) {
      const ky = H * (0.155 + i * 0.185);
      const kh = H * 0.09;
      ctx.fillStyle = white;
      ctx.fillRect(x0, ky, keyW, kh);
      ctx.fillRect(x0 + keyW * 1.55, ky, keyW, kh);
    }
  }
  // Touchdown zone bars and aiming point blocks either side of centre.
  for (const cx of [0.32, 0.42, 0.58, 0.68]) {
    for (const sy of [0.25, 0.75]) {
      ctx.fillStyle = white;
      ctx.fillRect(W * cx - W * 0.011, H * sy - H * 0.028, W * 0.022, H * 0.056);
    }
  }
  for (const cx of [0.355, 0.645]) {
    for (const sy of [0.3, 0.7]) {
      ctx.fillStyle = white;
      ctx.fillRect(W * cx - W * 0.022, H * sy - H * 0.022, W * 0.044, H * 0.044);
    }
  }
  // Runway numbers, turned to read along the strip.
  ctx.fillStyle = white;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(H * 0.38)}px Arial, Helvetica, sans-serif`;
  ctx.save();
  ctx.translate(W * 0.205, H * 0.5);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('09', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(W * 0.795, H * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('27', 0, 0);
  ctx.restore();

  return canvasTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
}

function makeApronTexture(mobile) {
  const S = mobile ? 160 : 256;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(5511);
  // Pale, weathered concrete slabs.
  ctx.fillStyle = '#8b9096';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < (S * S) / 30; i++) {
    const v = 112 + Math.floor(rnd() * 52);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 3}, ${0.05 + rnd() * 0.1})`;
    const r = 2 + rnd() * 9;
    ctx.beginPath();
    ctx.ellipse(rnd() * S, rnd() * S, r, r * (0.4 + rnd() * 0.6), rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  // Expansion joints in a slab grid.
  ctx.strokeStyle = 'rgba(42, 46, 52, 0.72)';
  ctx.lineWidth = Math.max(1.4, S * 0.008);
  const cells = 5;
  for (let i = 1; i < cells; i++) {
    const p = (i / cells) * S;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
  }
  // Tyre marks and oil stains near the stand.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = 'rgba(30, 32, 36, 0.14)';
    ctx.beginPath();
    ctx.ellipse(S * (0.3 + rnd() * 0.4), S * (0.3 + rnd() * 0.4), S * 0.09, S * 0.03, rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  // Yellow stand lead-in line and orange stand safety line.
  ctx.strokeStyle = '#d9b23a';
  ctx.lineWidth = Math.max(2, S * 0.016);
  ctx.setLineDash([S * 0.07, S * 0.045]);
  ctx.beginPath();
  ctx.moveTo(S * 0.08, S * 0.86);
  ctx.lineTo(S * 0.5, S * 0.5);
  ctx.lineTo(S * 0.5, S * 0.1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(220, 92, 42, 0.85)';
  ctx.lineWidth = Math.max(1.6, S * 0.012);
  ctx.strokeRect(S * 0.24, S * 0.2, S * 0.52, S * 0.5);
  // White stand bars.
  ctx.strokeStyle = 'rgba(240, 243, 248, 0.9)';
  ctx.lineWidth = Math.max(1.8, S * 0.012);
  ctx.beginPath(); ctx.arc(S * 0.5, S * 0.5, S * 0.3, Math.PI * 0.9, Math.PI * 1.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(S * 0.5, S * 0.5, S * 0.3, Math.PI * 1.9, Math.PI * 2.1); ctx.stroke();
  return canvasTexture(canvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
}

function makeTerminalTexture(mobile) {
  const W = mobile ? 256 : 512;
  const H = mobile ? 72 : 128;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0d1219';
  ctx.fillRect(0, 0, W, H);
  // Warm light spilling down from the roof soffit.
  const soffit = ctx.createLinearGradient(0, 0, 0, H * 0.26);
  soffit.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
  soffit.addColorStop(1, 'rgba(255, 214, 150, 0)');
  ctx.fillStyle = soffit;
  ctx.fillRect(0, 0, W, H * 0.26);

  const cols = 12;
  const pw = W / cols;
  const y0 = H * 0.2;
  const ph = H * 0.63;
  for (let i = 0; i < cols; i++) {
    const x = i * pw + pw * 0.13;
    const w = pw * 0.74;
    const wave = Math.sin(i * 2.1 + 0.7);
    const bright = 0.84 + 0.16 * wave * wave;
    const pane = ctx.createLinearGradient(0, y0, 0, y0 + ph);
    pane.addColorStop(0, `rgb(${Math.round(255 * bright)}, ${Math.round(240 * bright)}, ${Math.round(186 * bright)})`);
    pane.addColorStop(0.55, `rgb(${Math.round(255 * bright)}, ${Math.round(218 * bright)}, ${Math.round(140 * bright)})`);
    pane.addColorStop(1, `rgb(${Math.round(228 * bright)}, ${Math.round(166 * bright)}, ${Math.round(96 * bright)})`);
    ctx.fillStyle = pane;
    ctx.fillRect(x, y0, w, ph);
    // Mullions.
    ctx.fillStyle = 'rgba(14, 18, 26, 0.88)';
    ctx.fillRect(x + w * 0.47, y0, Math.max(1.2, W * 0.004), ph);
    ctx.fillRect(x, y0 + ph * 0.3, w, Math.max(1.2, H * 0.018));
  }
  // Dark base wall and door recesses.
  ctx.fillStyle = '#0b0f15';
  ctx.fillRect(0, H * 0.83, W, H * 0.17);
  for (let i = 1; i < cols; i += 3) {
    ctx.fillStyle = 'rgba(255, 190, 110, 0.8)';
    ctx.fillRect(i * pw + pw * 0.2, H * 0.86, pw * 0.6, H * 0.12);
  }
  return canvasTexture(canvas, { srgb: true, wrap: THREE.RepeatWrapping, anisotropy: 4 });
}

function makeTowerCabTexture(mobile) {
  const W = mobile ? 96 : 144;
  const H = mobile ? 28 : 40;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111a24';
  ctx.fillRect(0, 0, W, H);
  const panes = 8;
  const pw = W / panes;
  for (let i = 0; i < panes; i++) {
    const x = i * pw + pw * 0.12;
    const w = pw * 0.76;
    const wave = Math.sin(i * 1.7 + 0.4);
    const bright = 0.78 + 0.22 * wave * wave;
    const g = ctx.createLinearGradient(0, H * 0.16, 0, H * 0.88);
    g.addColorStop(0, `rgb(${Math.round(255 * bright)}, ${Math.round(232 * bright)}, ${Math.round(176 * bright)})`);
    g.addColorStop(1, `rgb(${Math.round(226 * bright)}, ${Math.round(160 * bright)}, ${Math.round(86 * bright)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, H * 0.16, w, H * 0.72);
  }
  ctx.fillStyle = '#0d141d';
  ctx.fillRect(0, 0, W, H * 0.12);
  ctx.fillRect(0, H * 0.88, W, H * 0.12);
  return canvasTexture(canvas, { srgb: true, wrap: THREE.RepeatWrapping, anisotropy: 4 });
}

/* =====================================================================
 * Globe Three — Harry. A snowy airport inside the globe: a dark runway
 * with glowing edge lights, a lit ATC tower with a pulsing beacon, a
 * curved glass terminal, a huge A380 boarding at the gate, tiny black
 * travellers (with luggage, backpacks and children on shoulders) walking
 * past the lit windows, and Santa's sleigh circling overhead.
 * ===================================================================== */

export default {
  id: 'harry',
  label: 'Harry',
  placeholder: false,

  create({ mats, mobile = false } = {}) {
    resetMaterialCache();
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;
    const TOP = -0.5;
    const SEG = mobile ? 10 : 16;

    /* ---------------- Shared materials ---------------- */

    const snowPlain = snowMat({ roughness: 0.85 });
    // Smooth white snow surface for the basin; the soil shows below it.
    const snowGroundMat = snowMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.42 });
    // Concrete panels with recessed joints for the tower and terminal base.
    const concreteSet = createMasonrySet({
      w: 96, h: 128, base: '#cdd2da', mortar: '#787e87', kind: 'stone', seed: 23,
      bumpStrength: 2.6, repeat: [1, 2]
    });
    const concrete = std(0xb9bfc9, { roughness: 0.88, envMapIntensity: 0.35, map: concreteSet.map, normalMap: concreteSet.normalMap, normalScale: new THREE.Vector2(0.6, 0.6) });
    const concreteBack = std(0xffffff, {
      map: concreteSet.map, bumpMap: concreteSet.bumpMap, normalMap: concreteSet.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85), bumpScale: 0.016,
      roughness: 0.86, envMapIntensity: 0.4, side: THREE.BackSide
    });
    const shaftMat = std(0xffffff, {
      map: concreteSet.map, bumpMap: concreteSet.bumpMap, normalMap: concreteSet.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95), bumpScale: 0.02,
      roughness: 0.84, envMapIntensity: 0.42
    });
    const towerRed = std(0xb23a32, { roughness: 0.7, envMapIntensity: 0.4 });
    const towerDark = std(0x37414e, { roughness: 0.62, envMapIntensity: 0.55 });
    const metalDark = std(0x262c34, { roughness: 0.55, metalness: 0.55, envMapIntensity: 0.7 });
    const planeWhite = std(0xeef1f6, { roughness: 0.36, metalness: 0.08, envMapIntensity: 0.85 });
    const engineGrey = std(0x7d8794, { roughness: 0.42, metalness: 0.55, envMapIntensity: 0.8 });
    const windowWarm = glowMat(2.85, 2.35, 1.4);
    const windowSoft = glowMat(1.7, 1.35, 0.78);
    const bulbWarm = glowMat(2.7, 2.25, 1.35);

    /* ---------------- Snow basin filling the globe ---------------- */

    const footprints = [
      { x: -0.66, z: -0.42, r: 0.12, s: 0.42 },  // tower
      { x: 0.42, z: 0.52, r: 0.23, s: 0.32 },    // gate 1
      { x: 0.28, z: -0.02, r: 0.21, s: 0.3 },    // gate 2
      { x: 0.86, z: 0.02, r: 0.14, s: 0.34 },    // pine left
      { x: 0.12, z: -0.9, r: 0.12, s: 0.32 },    // pine back
      { x: 0.70, z: 0.16, r: 0.14, s: 0.3 },
      { x: 0.50, z: -0.2, r: 0.14, s: 0.3 },
      { x: 0.34, z: -0.52, r: 0.14, s: 0.3 },
      { x: 0.22, z: -0.7, r: 0.14, s: 0.3 }
    ];
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      footprints.push({ x: 0.36 + t * 0.45, z: 0.42 - t * 0.9, r: 0.07, s: 0.24 });
    }

    const basin = createSnowBasin({
      radius: 1.16,
      topY: TOP,
      amp: 0.018,
      seed: 37,
      footprints,
      mobile,
      material: snowGroundMat
    });
    group.add(basin.mesh);
    const groundAt = basin.heightAt;

    /* ---------------- Runway, snow banks and glowing lights ---------------- */

    const RW = { x: -0.32, z: -0.13, len: 1.31, width: 0.28, rot: 0.862, y: TOP + 0.062 };
    const rwDir = { x: Math.cos(RW.rot), z: -Math.sin(RW.rot) };
    const rwPerp = { x: Math.sin(RW.rot), z: Math.cos(RW.rot) };

    const runwayTex = makeRunwayTexture(mobile);
    const runwayMat = new THREE.MeshStandardMaterial({
      map: runwayTex,
      roughness: 0.42,
      metalness: 0.12,
      envMapIntensity: 0.7
    });
    // A cleared asphalt slab so the dark runway sits crisp above the snow.
    const runwayGeo = new THREE.BoxGeometry(RW.len, 0.12, RW.width);
    const runway = new THREE.Mesh(runwayGeo, runwayMat);
    runway.position.set(RW.x, RW.y - 0.06, RW.z);
    runway.rotation.y = RW.rot;
    group.add(runway);

    // Soft snow berms pushed up along both sides of the cleared runway.
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(rbox(RW.len + 0.06, 0.05, 0.08, 0.02, 2), snowPlain);
      bank.position.set(
        RW.x + rwPerp.x * side * (RW.width * 0.5 + 0.032),
        RW.y - 0.03,
        RW.z + rwPerp.z * side * (RW.width * 0.5 + 0.032)
      );
      bank.rotation.y = RW.rot;
      group.add(bank);
    }

    // Concrete apron in front of the terminal where the A380 stands: pale
    // slabbed concrete with expansion joints, stand lead-in lines and stains.
    const apronTop = TOP + 0.048;
    const apronTex = makeApronTexture(mobile);
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronTex, roughness: 0.84, metalness: 0.02, envMapIntensity: 0.45
    });
    const apron = new THREE.Mesh(new THREE.CircleGeometry(1, mobile ? 30 : 52), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.scale.set(0.52, 0.44, 1);
    apron.position.set(0.36, apronTop + 0.004, 0.30);
    group.add(apron);
    // A thin concrete kerb lip around the apron edge.
    const apronKerb = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 5, mobile ? 30 : 52), concrete);
    apronKerb.rotation.x = Math.PI / 2;
    apronKerb.scale.set(0.52, 0.44, 0.55);
    apronKerb.position.set(0.36, apronTop + 0.004, 0.30);
    group.add(apronKerb);

    // Taxi lane linking the runway to the apron: dark asphalt, dashed yellow
    // centreline, holding bars and blue taxiway edge lights.
    const laneTop = TOP + 0.056;
    const edgeSpecsHold = [];
    {
      const A = { x: -0.225, z: -0.052 };
      const B = { x: 0.13, z: 0.19 };
      const dx = B.x - A.x;
      const dz = B.z - A.z;
      const len = Math.hypot(dx, dz);
      const rot = Math.atan2(-dz, dx);
      const mx = (A.x + B.x) * 0.5;
      const mz = (A.z + B.z) * 0.5;
      const laneMat = new THREE.MeshStandardMaterial({ color: 0x2c3037, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.5 });
      const lane = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.095), laneMat);
      lane.position.set(mx, laneTop - 0.025, mz);
      lane.rotation.y = rot;
      group.add(lane);
      const lineMat = glowMat(1.5, 1.12, 0.34);
      for (let i = 0; i < 5; i++) {
        const t = 0.12 + i * 0.19;
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.003, 0.009), lineMat);
        dash.position.set(A.x + dx * t, laneTop + 0.002, A.z + dz * t);
        dash.rotation.y = rot;
        group.add(dash);
      }
      // Holding point bars where the lane meets the runway.
      for (const off of [-0.014, 0.014]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.003, 0.085), std(0xd9b23a, { roughness: 0.6, emissive: 0x6a4a10, emissiveIntensity: 0.6 }));
        bar.position.set(A.x + dx * 0.02 + off * 0.76, laneTop + 0.002, A.z + dz * 0.02 + off * 0.65);
        bar.rotation.y = rot;
        group.add(bar);
      }
      // Blue taxiway edge lights down both sides of the lane.
      const sideX = -dz / len;
      const sideZ = dx / len;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const t = 0.14 + i * 0.24;
          edgeSpecsHold.push({
            x: A.x + dx * t + sideX * side * 0.057,
            y: laneTop + 0.008,
            z: A.z + dz * t + sideZ * side * 0.057,
            r: 0.5, g: 1.2, b: 2.8
          });
        }
      }
    }

    // Edge lights (instanced, warm white and cool blue) + one glow Points halo.
    const edgeSpecs = [];
    edgeSpecs.push(...edgeSpecsHold);
    const edgeCount = mobile ? 10 : 13;
    for (let i = 0; i < edgeCount; i++) {
      const t = -RW.len * 0.5 + 0.06 + (i / (edgeCount - 1)) * (RW.len - 0.12);
      for (const side of [-1, 1]) {
        const px = RW.x + rwDir.x * t + rwPerp.x * side * (RW.width * 0.5 + 0.022);
        const pz = RW.z + rwDir.z * t + rwPerp.z * side * (RW.width * 0.5 + 0.022);
        const blue = i % 4 === 1;
        edgeSpecs.push({
          x: px, y: RW.y + 0.036, z: pz,
          r: blue ? 0.55 : 2.55, g: blue ? 1.35 : 2.15, b: blue ? 3.0 : 1.35
        });
      }
    }
    const centerCount = mobile ? 5 : 7;
    for (let i = 0; i < centerCount; i++) {
      const t = -RW.len * 0.32 + (i / (centerCount - 1)) * RW.len * 0.64;
      edgeSpecs.push({
        x: RW.x + rwDir.x * t, y: RW.y + 0.008, z: RW.z + rwDir.z * t,
        r: 1.25, g: 1.6, b: 2.35
      });
    }
    const edgeGeo = new THREE.SphereGeometry(0.0125, mobile ? 6 : 8, mobile ? 4 : 6);
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const edgeLights = new THREE.InstancedMesh(edgeGeo, edgeMat, edgeSpecs.length);
    const edgeDummy = new THREE.Object3D();
    const edgeColor = new THREE.Color();
    edgeSpecs.forEach((spec, i) => {
      edgeDummy.position.set(spec.x, spec.y, spec.z);
      edgeDummy.updateMatrix();
      edgeLights.setMatrixAt(i, edgeDummy.matrix);
      edgeColor.setRGB(spec.r, spec.g, spec.b);
      edgeLights.setColorAt(i, edgeColor);
    });
    edgeLights.instanceMatrix.needsUpdate = true;
    if (edgeLights.instanceColor) edgeLights.instanceColor.needsUpdate = true;
    edgeLights.frustumCulled = false;
    group.add(edgeLights);

    if (glowTexture) {
      const haloGeo = new THREE.BufferGeometry();
      const hp = [];
      const hc = [];
      edgeSpecs.forEach((spec) => {
        hp.push(spec.x, spec.y, spec.z);
        hc.push(spec.r * 0.42, spec.g * 0.42, spec.b * 0.42);
      });
      haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
      haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3));
      const halos = new THREE.Points(haloGeo, new THREE.PointsMaterial({
        size: mobile ? 0.13 : 0.15,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      halos.frustumCulled = false;
      halos.renderOrder = 7;
      group.add(halos);
    }

    /* ---------------- ATC tower with a lit cab and pulsing beacon ---------------- */

    const towerX = -0.66;
    const towerZ = -0.42;
    const tower = new THREE.Group();
    tower.position.set(towerX, groundAt(towerX, towerZ) - 0.01, towerZ);
    group.add(tower);

    // Base and tapered shaft with two red warning bands.
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.06, SEG), concrete);
    basePlinth.position.y = 0.03;
    tower.add(basePlinth);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.05, 0.8, SEG), shaftMat);
    shaft.position.y = 0.46;
    tower.add(shaft);
    // Service door, frame and two small warm windows on the shaft front.
    const doorAng = 1.05;
    const doorFrame = new THREE.Mesh(rbox(0.07, 0.122, 0.008, 0.003, 1), concrete);
    doorFrame.position.set(Math.sin(doorAng) * 0.053, 0.088, Math.cos(doorAng) * 0.053);
    doorFrame.rotation.y = doorAng;
    tower.add(doorFrame);
    const door = new THREE.Mesh(rbox(0.05, 0.1, 0.012, 0.004, 1), towerDark);
    door.position.set(Math.sin(doorAng) * 0.057, 0.084, Math.cos(doorAng) * 0.057);
    door.rotation.y = doorAng;
    tower.add(door);
    for (const wy of [0.4, 0.55]) {
      const wr = 0.05 - 0.014 * (wy / 0.8);
      const wFrame = new THREE.Mesh(rbox(0.03, 0.05, 0.008, 0.003, 1), towerDark);
      wFrame.position.set(Math.sin(doorAng) * (wr + 0.001), wy, Math.cos(doorAng) * (wr + 0.001));
      wFrame.rotation.y = doorAng;
      tower.add(wFrame);
      const wPane = new THREE.Mesh(rbox(0.02, 0.036, 0.006, 0.002, 1), windowSoft);
      wPane.position.set(Math.sin(doorAng) * (wr + 0.006), wy, Math.cos(doorAng) * (wr + 0.006));
      wPane.rotation.y = doorAng;
      tower.add(wPane);
    }
    for (const by of [0.27, 0.61]) {
      const h = by - 0.06;
      const rb = 0.05 - 0.014 * (h / 0.8);
      const rt = 0.05 - 0.014 * ((h + 0.075) / 0.8);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(rt + 0.0015, rb + 0.0015, 0.075, SEG, 1, true), towerRed);
      band.position.y = by + 0.037;
      tower.add(band);
    }
    // Gallery deck, lit cab, dark roof and snow cap.
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.068, 0.03, SEG), towerDark);
    gallery.position.y = 0.875;
    tower.add(gallery);
    const cabTex = makeTowerCabTexture(mobile);
    const cabMat = new THREE.MeshBasicMaterial({
      map: cabTex,
      color: new THREE.Color(1.9, 1.75, 1.45),
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.076, 0.095, SEG, 1, true), cabMat);
    cab.position.y = 0.94;
    tower.add(cab);
    // Cab mullions, sill and head rings clearly frame the lit windows.
    for (let i = 0; i < SEG; i++) {
      const a = ((i + 0.5) / SEG) * TAU;
      const mullion = new THREE.Mesh(rbox(0.008, 0.102, 0.008, 0.002, 1), towerDark);
      mullion.position.set(Math.cos(a) * 0.083, 0.94, Math.sin(a) * 0.083);
      mullion.rotation.y = -a + Math.PI / 2;
      tower.add(mullion);
    }
    for (const [ry, rr2] of [[0.894, 0.081], [0.987, 0.09]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr2, 0.005, 5, SEG * 2), towerDark);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      tower.add(ring);
    }
    const cabFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.012, SEG), towerDark);
    cabFloor.position.y = 0.89;
    tower.add(cabFloor);
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.092, 0.022, SEG), towerDark);
    cabRoof.position.y = 0.998;
    tower.add(cabRoof);
    const roofSnow = new THREE.Mesh(new THREE.SphereGeometry(0.095, SEG, 6), snowPlain);
    roofSnow.scale.set(1, 0.24, 1);
    roofSnow.position.y = 1.012;
    tower.add(roofSnow);
    // Gallery rail posts, top rail and snow resting on the ledge.
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * TAU;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.038, 5), towerDark);
      post.position.set(Math.cos(a) * 0.093, 0.906, Math.sin(a) * 0.093);
      tower.add(post);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.093, 0.0042, 5, SEG * 2), towerDark);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.925;
    tower.add(rail);
    for (const a of [0.35, 1.45, 2.55, 3.75, 4.9, 5.9]) {
      const drift = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 5), snowPlain);
      drift.scale.set(1.35, 0.42, 0.8);
      drift.position.set(Math.cos(a) * 0.086, 0.894, Math.sin(a) * 0.086);
      drift.rotation.y = -a;
      tower.add(drift);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.11, 6), towerDark);
    mast.position.y = 1.06;
    tower.add(mast);
    // Roof radar dish on a side bracket and an anemometer cross on the mast.
    const radarBracket = new THREE.Mesh(rbox(0.07, 0.012, 0.012, 0.003, 1), towerDark);
    radarBracket.position.set(0.09, 1.0, 0.0);
    tower.add(radarBracket);
    const radarDish = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 6, 0, TAU, 0, Math.PI * 0.45), concrete);
    radarDish.scale.set(0.42, 1, 1.0);
    radarDish.rotation.z = -0.5;
    radarDish.position.set(0.132, 1.03, 0);
    tower.add(radarDish);
    const anemo = new THREE.Mesh(rbox(0.07, 0.006, 0.006, 0.002, 1), towerDark);
    anemo.position.set(0, 1.075, 0);
    tower.add(anemo);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 5), towerDark);
      cup.position.set(s * 0.036, 1.075, 0);
      tower.add(cup);
    }
    // Red obstruction lamps on the two warning bands and a lit doorway hood.
    for (const by of [0.3, 0.64]) {
      for (const a of [0.35, 3.5]) {
        const wr = 0.05 - 0.014 * (by / 0.8) + 0.008;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), glowMat(3.0, 0.32, 0.2));
        lamp.position.set(Math.sin(a) * wr, by, Math.cos(a) * wr);
        tower.add(lamp);
      }
    }
    const hood = new THREE.Mesh(rbox(0.095, 0.014, 0.05, 0.005, 1), towerDark);
    hood.position.set(Math.sin(doorAng) * 0.075, 0.152, Math.cos(doorAng) * 0.075);
    hood.rotation.y = doorAng;
    tower.add(hood);
    const doorLamp = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), glowMat(2.8, 2.0, 0.9));
    doorLamp.position.set(Math.sin(doorAng) * 0.07, 0.142, Math.cos(doorAng) * 0.07);
    tower.add(doorLamp);

    const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.8, 0.3, 0.16), toneMapped: false });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.023, 8, 6), beaconMat);
    beacon.position.y = 1.122;
    tower.add(beacon);
    let beaconGlow = null;
    if (glowTexture) {
      beaconGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xff3a22,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false
      }));
      beaconGlow.position.set(0, 1.122, 0);
      beaconGlow.scale.set(0.44, 0.44, 1);
      tower.add(beaconGlow);
    }

    /* ---------------- Curved glass terminal flush against the back-right glass ---------------- */

    const TH0 = 1.55;          // arc start (right side)
    const TLEN = 1.0;          // arc length in radians (to back-right)
    const TRF = 0.86;          // front face radius (faces the centre)
    const TY0 = TOP + 0.018;
    const TY1 = -0.18;
    const TH = TY1 - TY0;
    const TRB_TOP = 1.105;     // roof edge leans out to meet the glass

    const terminal = new THREE.Group();
    group.add(terminal);

    const termTex = makeTerminalTexture(mobile);
    const termMat = new THREE.MeshBasicMaterial({
      map: termTex,
      color: new THREE.Color(2.1, 1.9, 1.58),
      toneMapped: false,
      side: THREE.BackSide
    });
    const termWall = new THREE.Mesh(
      new THREE.CylinderGeometry(TRF, TRF, TH, mobile ? 16 : 26, 1, true, TH0, TLEN),
      termMat
    );
    termWall.position.y = (TY0 + TY1) * 0.5;
    terminal.add(termWall);

    // Snow-covered roof swept from the front eave right out to the glass.
    const roofGeo = new THREE.RingGeometry(TRF - 0.035, TRB_TOP, mobile ? 16 : 26, 1, TH0 - Math.PI / 2, TLEN);
    roofGeo.rotateX(-Math.PI / 2);
    const roof = new THREE.Mesh(roofGeo, snowPlain);
    roof.position.y = TY1 + 0.002;
    terminal.add(roof);

    // Thick snow drifts on the roof for depth.
    for (const [a, w, d] of [[TH0 + 0.14, 0.18, 0.11], [TH0 + 0.36, 0.2, 0.13], [TH0 + 0.56, 0.17, 0.11], [TH0 + 0.74, 0.2, 0.12], [TH0 + 0.9, 0.14, 0.1]]) {
      const lump = new THREE.Mesh(rbox(w, 0.05, d, 0.024, 2), snowPlain);
      lump.position.set(Math.sin(a) * 0.92, TY1 + 0.03, Math.cos(a) * 0.92);
      lump.rotation.y = a;
      terminal.add(lump);
    }
    // Warm fascia strip under the front eave.
    const fasciaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.15, 0.86, 0.5), toneMapped: false, side: THREE.BackSide });
    const fascia = new THREE.Mesh(
      new THREE.CylinderGeometry(TRF + 0.004, TRF + 0.004, 0.018, mobile ? 16 : 26, 1, true, TH0, TLEN),
      fasciaMat
    );
    fascia.position.y = TY1 - 0.004;
    terminal.add(fascia);

    // Concrete kick plate along the glass base (inner face).
    const kick = new THREE.Mesh(
      new THREE.CylinderGeometry(TRF - 0.005, TRF - 0.005, 0.055, mobile ? 16 : 26, 1, true, TH0, TLEN),
      concreteBack
    );
    kick.position.y = TY0 + 0.026;
    terminal.add(kick);

    // Mullion columns in front of the glazing and two warm entrance doors.
    const terminalTrim = std(0x3c4551, { roughness: 0.6, envMapIntensity: 0.55 });
    for (let k = 0; k < 7; k++) {
      const a = TH0 + 0.04 + (k / 6) * (TLEN - 0.08);
      const column = new THREE.Mesh(rbox(0.014, TH, 0.015, 0.003, 1), terminalTrim);
      column.position.set(Math.sin(a) * (TRF - 0.012), (TY0 + TY1) * 0.5, Math.cos(a) * (TRF - 0.012));
      column.rotation.y = a;
      terminal.add(column);
    }
    for (const da of [TH0 + 0.3, TH0 + 0.7]) {
      const frame = new THREE.Mesh(rbox(0.07, 0.12, 0.01, 0.004, 1), terminalTrim);
      frame.position.set(Math.sin(da) * (TRF - 0.012), TY0 + 0.075, Math.cos(da) * (TRF - 0.012));
      frame.rotation.y = da;
      terminal.add(frame);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.09), windowWarm);
      pane.position.set(Math.sin(da) * (TRF - 0.02), TY0 + 0.075, Math.cos(da) * (TRF - 0.02));
      pane.rotation.y = da + Math.PI;
      terminal.add(pane);
      const bar = new THREE.Mesh(rbox(0.007, 0.1, 0.006, 0.002, 1), terminalTrim);
      bar.position.set(Math.sin(da) * (TRF - 0.023), TY0 + 0.075, Math.cos(da) * (TRF - 0.023));
      bar.rotation.y = da;
      terminal.add(bar);
    }

    // Building end walls (run radially from the front face out to the glass).
    for (const a of [TH0 + 0.008, TH0 + TLEN - 0.008]) {
      const cap = new THREE.Mesh(rbox(0.26, TH, 0.034, 0.01, 2), concrete);
      cap.position.set(Math.sin(a) * 0.985, (TY0 + TY1) * 0.5, Math.cos(a) * 0.985);
      cap.rotation.y = a;
      terminal.add(cap);
    }

    // Two enclosed jet bridges reaching the aircraft doors.
    const bridgeMat = std(0xd4d8de, { roughness: 0.6, envMapIntensity: 0.5 });
    function addBridge(x1, z1, x2, z2) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const y = -0.305;
      const bridge = new THREE.Mesh(rbox(len, 0.042, 0.052, 0.014, 2), bridgeMat);
      bridge.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
      bridge.rotation.y = Math.atan2(-dz, dx);
      terminal.add(bridge);
      const leg = new THREE.Mesh(rbox(0.022, 0.2, 0.022, 0.007, 1), towerDark);
      leg.position.set((x1 + x2) * 0.5, y - 0.118, (z1 + z2) * 0.5);
      terminal.add(leg);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.8, 0.012), windowSoft);
      strip.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5 + 0.0);
      strip.rotation.y = Math.atan2(-dz, dx);
      strip.translateZ(0.0275);
      terminal.add(strip);
    }
    // One jet bridge from the terminal's right end to the A380's forward door
    // on the camera-side flank, so the aircraft is visibly boarding at the gate.
    addBridge(0.844, -0.050, 0.458, 0.233);

    // Rooftop plant: snow-capped air handling units, vent stacks and red
    // obstruction lights along the terminal roof.
    for (const [a, w, d] of [[TH0 + 0.22, 0.11, 0.085], [TH0 + 0.48, 0.13, 0.09], [TH0 + 0.74, 0.1, 0.08]]) {
      const r = 0.95;
      const unit = new THREE.Group();
      unit.position.set(Math.sin(a) * r, TY1 + 0.045, Math.cos(a) * r);
      unit.rotation.y = a;
      const body = new THREE.Mesh(rbox(w, 0.055, d, 0.008, 1), terminalTrim);
      unit.add(body);
      const grill = new THREE.Mesh(rbox(w * 0.6, 0.012, d * 0.6, 0.003, 1), towerDark);
      grill.position.y = 0.032;
      unit.add(grill);
      const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 5), snowPlain);
      capSnow.scale.set(w * 1.15, 0.3, d * 1.1);
      capSnow.position.y = 0.036;
      unit.add(capSnow);
      terminal.add(unit);
    }
    // A row of warm soffit downlights under the front eave.
    for (let k = 0; k < 9; k++) {
      const a = TH0 + 0.06 + (k / 8) * (TLEN - 0.12);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), windowWarm);
      bulb.position.set(Math.sin(a) * (TRF - 0.045), TY1 - 0.028, Math.cos(a) * (TRF - 0.045));
      terminal.add(bulb);
    }
    // Gate signs above the two entrance doors.
    for (const da of [TH0 + 0.3, TH0 + 0.7]) {
      const sign = new THREE.Mesh(rbox(0.058, 0.024, 0.008, 0.003, 1), windowSoft);
      sign.position.set(Math.sin(da) * (TRF - 0.014), TY0 + 0.15, Math.cos(da) * (TRF - 0.014));
      sign.rotation.y = da;
      terminal.add(sign);
      const frame = new THREE.Mesh(rbox(0.07, 0.032, 0.006, 0.002, 1), terminalTrim);
      frame.position.set(Math.sin(da) * (TRF - 0.008), TY0 + 0.15, Math.cos(da) * (TRF - 0.008));
      frame.rotation.y = da;
      terminal.add(frame);
    }
    // Concrete kerb and bollards along the terminal forecourt.
    const forecourt = new THREE.Mesh(
      new THREE.CylinderGeometry(TRF + 0.022, TRF + 0.03, 0.03, mobile ? 16 : 26, 1, true, TH0, TLEN),
      concrete
    );
    forecourt.position.y = TY0 + 0.012;
    terminal.add(forecourt);
    for (let k = 0; k < 8; k++) {
      const a = TH0 + 0.05 + (k / 7) * (TLEN - 0.1);
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.06, 6), terminalTrim);
      bollard.position.set(Math.sin(a) * (TRF + 0.06), TY0 + 0.036, Math.cos(a) * (TRF + 0.06));
      terminal.add(bollard);
      const snowTop = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 4), snowPlain);
      snowTop.scale.set(1, 0.5, 1);
      snowTop.position.set(Math.sin(a) * (TRF + 0.06), TY0 + 0.069, Math.cos(a) * (TRF + 0.06));
      terminal.add(snowTop);
    }

    // Soft volumetric floodlight cones spilling from the terminal roof onto
    // the apron. Cheap additive cones, fine on phones.
    const floodMat = new THREE.MeshBasicMaterial({
      color: 0xffd9a0, transparent: true, opacity: 0.035,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false
    });
    for (const [fx, fz, tilt] of [[0.82, -0.1, 0.32], [0.66, -0.52, 0.24]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.42, mobile ? 10 : 16, 1, true), floodMat);
      cone.position.set(fx - 0.06, -0.3, fz + 0.05);
      cone.rotation.z = tilt;
      cone.rotation.x = -0.22;
      group.add(cone);
    }

    /* ---------------- Hero A380 double-decker boarding at the gate ---------------- */

    const planeWing = std(0xdde2e9, { roughness: 0.42, metalness: 0.06, envMapIntensity: 0.7 });
    const tyreMat = std(0x15171b, { roughness: 0.85 });
    const windowPaneGeo = new THREE.PlaneGeometry(mobile ? 0.019 : 0.018, mobile ? 0.011 : 0.0105);
    const windowDim = glowMat(0.85, 0.66, 0.36);
    const windowBand = std(0x1b2330, { roughness: 0.55, envMapIntensity: 0.4 });

    function buildA380({ x, z, rotY, tailHex, stripeHex, scale = 1.7, seed = 1 }) {
      const g = new THREE.Group();
      g.position.set(x, Math.max(groundAt(x, z), apronTop) - 0.004, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);
      group.add(g);

      const tailMat = std(tailHex, { roughness: 0.4, metalness: 0.05, envMapIntensity: 0.7 });
      const stripeMat = std(stripeHex, { roughness: 0.45, envMapIntensity: 0.6 });
      const FR = 0.048; // wide-body fuselage radius
      const FY = 0.108; // fuselage centre height

      // Long, fat fuselage: tube + rounded double-deck nose + tapered tail cone.
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(FR, FR, 0.44, SEG + 4, 1), planeWhite);
      tube.rotation.z = -Math.PI / 2;
      tube.position.set(-0.01, FY, 0);
      g.add(tube);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(FR, SEG + 4, mobile ? 6 : 9), planeWhite);
      nose.scale.set(2.05, 1, 1);
      nose.position.set(0.20, FY, 0);
      g.add(nose);
      const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.011, FR, 0.14, SEG + 2, 1), planeWhite);
      tailCone.rotation.z = Math.PI / 2;
      tailCone.position.set(-0.295, FY, 0);
      g.add(tailCone);

      // Double-deck flight deck glazing on the nose.
      const cockpitLow = new THREE.Mesh(rbox(0.032, 0.012, 0.06, 0.005, 1), metalDark);
      cockpitLow.position.set(0.262, FY + 0.004, 0);
      cockpitLow.rotation.z = 0.34;
      g.add(cockpitLow);
      const cockpitHigh = new THREE.Mesh(rbox(0.036, 0.011, 0.05, 0.005, 1), metalDark);
      cockpitHigh.position.set(0.236, FY + 0.028, 0);
      cockpitHigh.rotation.z = 0.24;
      g.add(cockpitHigh);

      // Livery cheatlines: one between the two decks and one along the belly.
      for (const s of [-1, 1]) {
        const belt = new THREE.Mesh(rbox(0.43, 0.011, 0.004, 0.0012, 1), stripeMat);
        belt.position.set(-0.01, FY + 0.003, s * (Math.sqrt(FR * FR - 0.000009) + 0.0018));
        g.add(belt);
        const lower = new THREE.Mesh(rbox(0.30, 0.008, 0.004, 0.0012, 1), stripeMat);
        lower.position.set(-0.02, FY - 0.032, s * (Math.sqrt(FR * FR - 0.001024) + 0.0018));
        g.add(lower);
      }

      // Two full rows of lit cabin windows (upper deck and lower deck) along
      // the whole tube on both flanks.
      const zUpper = Math.sqrt(FR * FR - 0.022 * 0.022) + 0.0026;
      const zLower = Math.sqrt(FR * FR - 0.015 * 0.015) + 0.0026;
      const rows = [
        { dy: 0.022, z: zUpper },
        { dy: -0.015, z: zLower }
      ];
      const winStep = 0.0242;
      let wi = 0;
      // A dark band behind each deck's panes makes the two rows of warm
      // windows read clearly against the white fuselage.
      for (const row of rows) {
        for (const s of [-1, 1]) {
          const band = new THREE.Mesh(rbox(0.408, 0.0175, 0.004, 0.0016, 1), windowBand);
          band.position.set(-0.01, FY + row.dy, s * (row.z - 0.0024));
          g.add(band);
        }
      }
      for (let wx = -0.205; wx <= 0.185; wx += winStep) {
        for (const row of rows) {
          wi++;
          const dim = (wi * 7 + seed * 3) % 13 === 0;
          for (const s of [-1, 1]) {
            const pane = new THREE.Mesh(windowPaneGeo, dim ? windowDim : windowWarm);
            pane.position.set(wx, FY + row.dy, s * row.z);
            pane.rotation.y = s > 0 ? 0 : Math.PI;
            g.add(pane);
          }
        }
      }

      // Big swept wings with wingtip fences, thick wing roots, and four large
      // engines (two per wing) slung below the wings.
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(rbox(0.15, 0.010, 0.30, 0.004, 1), planeWing);
        wing.position.set(-0.04, FY - 0.012, s * 0.17);
        wing.rotation.y = -s * 0.40;
        g.add(wing);
        const wingRoot = new THREE.Mesh(rbox(0.19, 0.024, 0.06, 0.009, 1), planeWing);
        wingRoot.position.set(-0.03, FY - 0.004, s * 0.065);
        g.add(wingRoot);
        const fence = new THREE.Mesh(rbox(0.062, 0.040, 0.007, 0.002, 1), tailMat);
        fence.position.set(-0.105, FY + 0.006, s * 0.312);
        g.add(fence);
        for (let k = 0; k < 2; k++) {
          const ez = s * (0.112 + k * 0.108);
          const ex = 0.012 - k * 0.032;
          const engineLen = 0.088;
          const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.023, engineLen, mobile ? 7 : 10), engineGrey);
          engine.rotation.z = -Math.PI / 2;
          engine.position.set(ex, FY - 0.058, ez);
          g.add(engine);
          const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, mobile ? 7 : 10), metalDark);
          intake.rotation.z = -Math.PI / 2;
          intake.position.set(ex + engineLen * 0.5 + 0.002, FY - 0.058, ez);
          g.add(intake);
          const fan = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.022, 8), planeWing);
          fan.rotation.z = Math.PI / 2;
          fan.position.set(ex + engineLen * 0.5 + 0.008, FY - 0.058, ez);
          g.add(fan);
          const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.02, mobile ? 6 : 8), metalDark);
          nozzle.rotation.z = -Math.PI / 2;
          nozzle.position.set(ex - engineLen * 0.5 - 0.008, FY - 0.058, ez);
          g.add(nozzle);
          const pylon = new THREE.Mesh(rbox(0.05, 0.024, 0.008, 0.002, 1), planeWing);
          pylon.position.set(ex, FY - 0.034, ez);
          g.add(pylon);
        }
      }

      // Large swept tail fin in the livery colour, with a stripe and cap.
      const fin = new THREE.Mesh(rbox(0.115, 0.175, 0.018, 0.007, 2), tailMat);
      fin.position.set(-0.305, FY + 0.118, 0);
      fin.rotation.z = 0.22;
      g.add(fin);
      const finStripe = new THREE.Mesh(rbox(0.06, 0.03, 0.021, 0.004, 1), stripeMat);
      finStripe.position.set(-0.325, FY + 0.075, 0);
      finStripe.rotation.z = 0.22;
      g.add(finStripe);
      const finCap = new THREE.Mesh(rbox(0.05, 0.012, 0.020, 0.004, 1), planeWhite);
      finCap.position.set(-0.325, FY + 0.207, 0);
      finCap.rotation.z = 0.22;
      g.add(finCap);
      const stab = new THREE.Mesh(rbox(0.07, 0.008, 0.25, 0.003, 1), planeWing);
      stab.position.set(-0.33, FY + 0.014, 0);
      g.add(stab);

      // Passenger doors on both decks, flap-track fairings and nav lights.
      for (const s of [-1, 1]) {
        for (const dxp of [-0.175, -0.06, 0.05, 0.14]) {
          for (const row of rows) {
            const door = new THREE.Mesh(rbox(0.022, 0.034, 0.004, 0.004, 1), windowBand);
            door.position.set(dxp, FY + row.dy, s * (row.z + 0.0007));
            g.add(door);
          }
        }
        for (const fx of [-0.09, -0.04, 0.01]) {
          const fairing = new THREE.Mesh(rbox(0.036, 0.012, 0.012, 0.004, 1), planeWing);
          fairing.position.set(fx, FY - 0.026, s * 0.172);
          g.add(fairing);
        }
        const nav = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 5), glowMat(s < 0 ? 3.0 : 0.35, s < 0 ? 0.4 : 2.9, 0.35));
        nav.position.set(-0.105, FY + 0.012, s * 0.318);
        g.add(nav);
        // Flight deck side panes.
        const pane1 = new THREE.Mesh(rbox(0.018, 0.010, 0.012, 0.003, 1), metalDark);
        pane1.position.set(0.263, FY + 0.009, s * 0.024);
        pane1.rotation.set(0, s * 0.28, 0.34);
        g.add(pane1);
      }
      // Tail cone APU exhaust and a white tail strobe.
      const apu = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.02, 8), metalDark);
      apu.rotation.z = Math.PI / 2;
      apu.position.set(-0.37, FY, 0);
      g.add(apu);
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), glowMat(3.0, 3.0, 2.7));
      strobe.position.set(-0.352, FY + 0.218, 0);
      g.add(strobe);

      // Landing gear: nose strut and two main bogies, wheels touching y = 0.
      const noseStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), metalDark);
      noseStrut.position.set(0.16, 0.056, 0);
      g.add(noseStrut);
      for (const wz of [-0.014, 0.014]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.011, mobile ? 8 : 12), tyreMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0.16, 0.017, wz);
        g.add(wheel);
      }
      for (const s of [-1, 1]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.075, 6), metalDark);
        strut.position.set(-0.03, 0.055, s * 0.072);
        g.add(strut);
        for (const wz of [-0.028, 0.028]) {
          for (const wx of [-0.024, 0.024]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.013, mobile ? 8 : 12), tyreMat);
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(-0.03 + wx, 0.019, s * 0.072 + wz * 0.5);
            g.add(wheel);
          }
        }
      }
      return g;
    }

    // The hero A380: one huge double-decker parked at the gate in a three-
    // quarter view (flank toward the viewer so both window decks and all four
    // engines read), jet bridge meeting its forward door on the camera side.
    buildA380({ x: 0.18, z: 0.30, rotY: 0.55, tailHex: 0x9b252b, stripeHex: 0xd7b46a, scale: 1.7, seed: 1 });

    /* ---------------- Framing pines ---------------- */

    const boughMat = new THREE.MeshStandardMaterial({
      map: createBoughTexture(mobile, 0),
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0,
      envMapIntensity: 0.35,
      color: 0xffffff
    });
    const barkMat = std(0x4a3122, { roughness: 0.95, envMapIntensity: 0.3 });
    const coreMat = std(0x153326, { roughness: 0.95, envMapIntensity: 0.3 });
    for (const [px, pz, ph, pr] of [[-0.86, 0.02, 0.44, 0.17], [0.12, -0.9, 0.36, 0.14], [-0.58, 0.46, 0.34, 0.135], [-0.36, -0.84, 0.30, 0.12]]) {
      group.add(createDetailedPine({
        height: ph, radius: pr, tiers: mobile ? 3 : 4,
        needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
        mobile, variant: px > 0 ? 5 : 2, x: px, y: groundAt(px, pz) - 0.014, z: pz
      }));
    }
    // Two snow-dusted shrubs on the open snow at the front-left.
    const twigMat = new THREE.MeshStandardMaterial({
      map: createTwigTexture(mobile, 5), alphaTest: 0.34, side: THREE.DoubleSide,
      roughness: 0.9, metalness: 0, envMapIntensity: 0.35
    });
    const berryMat = std(0x9c2428, { roughness: 0.5, envMapIntensity: 0.7 });
    for (const [sx, sz, w, h, seed] of [[-0.38, 0.64, 0.24, 0.16, 1], [-0.14, 0.74, 0.21, 0.14, 2], [-0.66, 0.34, 0.20, 0.13, 3], [-0.30, 0.80, 0.19, 0.125, 4]]) {
      const shrub = createFrostShrub({ twigMat, snowMaterial: snowPlain, berryMat, width: w, height: h, seed });
      shrub.position.set(sx, groundAt(sx, sz) - 0.008, sz);
      shrub.rotation.y = seed * 0.7;
      group.add(shrub);
    }

    /* ---------------- Tiny black silhouettes strolling inside the lit terminal windows ---------------- */

    // The painted glazing band spans from y0 = 0.2*TH to 0.83*TH of the wall.
    const termSillY = TY0 + 0.2 * TH + 0.004;
    const SIL_COUNT = mobile ? 12 : 16;
    const SIL_R = TRF - 0.016; // a hair in front of the painted panes, inside the terminal
    const LEG_LEN = 0.030;
    const silRnd = mulberry32(3301);
    const silMat = new THREE.MeshBasicMaterial({ color: 0x050608, toneMapped: false, fog: false });
    const silDotGeo = new THREE.SphereGeometry(0.016, mobile ? 6 : 8, mobile ? 5 : 6);
    silDotGeo.scale(0.85, 1.25, 0.78);
    const silLegGeo = new THREE.CylinderGeometry(0.0054, 0.0044, LEG_LEN, 5);
    silLegGeo.translate(0, -LEG_LEN * 0.5, 0);
    // Swinging arms: a shoulder-to-hand segment on each side with its own
    // pivot at the shoulder, counter-swinging the legs like a real walk.
    const silArmGeo = new THREE.CylinderGeometry(0.0042, 0.0034, 0.023, 5);
    silArmGeo.translate(0, -0.0115, 0);
    const silDots = new THREE.InstancedMesh(silDotGeo, silMat, SIL_COUNT);
    const silLegs = new THREE.InstancedMesh(silLegGeo, silMat, SIL_COUNT * 2);
    const silArms = new THREE.InstancedMesh(silArmGeo, silMat, SIL_COUNT * 2);
    silDots.frustumCulled = false;
    silLegs.frustumCulled = false;
    silArms.frustumCulled = false;
    silDots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    silLegs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    silArms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(silDots, silLegs, silArms);

    // Traveller accessories, all the same pure black: a small rolling case
    // trailing behind a walker, a backpack bump on the back, and a child
    // riding on an adult's shoulders with little legs dangling either side.
    const silCaseGeo = rbox(0.019, 0.025, 0.011, 0.0035, 1);
    silCaseGeo.translate(0, 0.0125, 0);
    const silHandleGeo = rbox(0.011, 0.004, 0.004, 0.0015, 1);
    silHandleGeo.translate(0, 0.028, 0);
    const silPackGeo = rbox(0.016, 0.021, 0.010, 0.005, 2);
    const silChildDotGeo = new THREE.SphereGeometry(0.0125, mobile ? 6 : 8, mobile ? 5 : 6);
    silChildDotGeo.scale(0.85, 1.22, 0.78);
    const silChildLegGeo = new THREE.CylinderGeometry(0.0042, 0.0035, 0.019, 5);
    silChildLegGeo.translate(0, -0.0095, 0);

    const silPeople = [];
    const silArcStart = TH0 + 0.12;
    const silArcEnd = TH0 + TLEN - 0.12;
    let caseCount = 0;
    let packCount = 0;
    let childCount = 0;
    for (let i = 0; i < SIL_COUNT; i++) {
      const person = {
        mid: silArcStart + (i / Math.max(1, SIL_COUNT - 1)) * (silArcEnd - silArcStart) + (silRnd() - 0.5) * 0.03,
        amp: 0.045 + silRnd() * 0.07,
        speed: 0.28 + silRnd() * 0.34,
        phase: silRnd() * TAU,
        stride: 3.1 + silRnd() * 1.3,
        r: SIL_R + (silRnd() - 0.5) * 0.010,
        scale: 1.0 + silRnd() * 0.34,
        role: i % 4,
        caseSlot: -1,
        packSlot: -1,
        childSlot: -1
      };
      // Mix of travellers along the windows: cases, backpacks and children.
      if (person.role === 0 || person.role === 3) person.caseSlot = caseCount++;
      else if (person.role === 1) person.packSlot = packCount++;
      else person.childSlot = childCount++;
      silPeople.push(person);
    }
    const silCases = new THREE.InstancedMesh(silCaseGeo, silMat, Math.max(1, caseCount));
    const silHandles = new THREE.InstancedMesh(silHandleGeo, silMat, Math.max(1, caseCount));
    const silPacks = new THREE.InstancedMesh(silPackGeo, silMat, Math.max(1, packCount));
    const silChildDots = new THREE.InstancedMesh(silChildDotGeo, silMat, Math.max(1, childCount));
    const silChildLegs = new THREE.InstancedMesh(silChildLegGeo, silMat, Math.max(1, childCount * 2));
    const silExtras = [silCases, silHandles, silPacks, silChildDots, silChildLegs, silArms];
    for (const extra of silExtras) {
      extra.frustumCulled = false;
      extra.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(extra);
    }

    const silM = new THREE.Matrix4();
    const silQ = new THREE.Quaternion();
    const silE = new THREE.Euler();
    const silP = new THREE.Vector3();
    const silS = new THREE.Vector3();

    /* ---------------- Santa's sleigh circling high overhead ---------------- */

    const sleigh = new THREE.Group();
    sleigh.rotation.order = 'YXZ';
    group.add(sleigh);
    const sleighRed = std(0xa51f26, { roughness: 0.5, envMapIntensity: 0.6 });
    const sleighGold = std(0xd2a553, { metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 });
    const deerBrown = std(0x6b4426, { roughness: 0.86 });
    const deerAntler = std(0x3a2a1c, { roughness: 0.86 });
    const furWhite = std(0xf2efe8, { roughness: 0.9 });
    const sackBrown = std(0x8a5a32, { roughness: 0.86 });
    const santaSkin = std(0xe0b08a, { roughness: 0.75 });

    // Runners with curved fronts, posts and gold trim.
    for (const s of [-1, 1]) {
      const z = s * 0.027;
      sleigh.add(limb(new THREE.Vector3(-0.085, 0.008, z), new THREE.Vector3(0.05, 0.008, z), 0.004, sleighGold, 5));
      sleigh.add(limb(new THREE.Vector3(0.05, 0.008, z), new THREE.Vector3(0.078, 0.03, z), 0.004, sleighGold, 5));
      for (const px of [-0.032, 0.03]) {
        sleigh.add(limb(new THREE.Vector3(px, 0.008, z), new THREE.Vector3(px, 0.036, z), 0.003, sleighGold, 4));
      }
    }
    // Sleigh body, high back and gold band.
    const sleighBody = new THREE.Mesh(rbox(0.1, 0.036, 0.052, 0.014, 2), sleighRed);
    sleighBody.position.set(0.005, 0.05, 0);
    sleigh.add(sleighBody);
    const sleighBack = new THREE.Mesh(rbox(0.014, 0.05, 0.052, 0.006, 1), sleighRed);
    sleighBack.position.set(-0.048, 0.074, 0);
    sleigh.add(sleighBack);
    const sleighBand = new THREE.Mesh(rbox(0.104, 0.007, 0.056, 0.003, 1), sleighGold);
    sleighBand.position.set(0.005, 0.035, 0);
    sleigh.add(sleighBand);
    // Toy sack.
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.028, mobile ? 8 : 12, mobile ? 6 : 8), sackBrown);
    sack.scale.set(1.15, 1.0, 0.95);
    sack.position.set(-0.022, 0.084, 0.008);
    sleigh.add(sack);
    // Santa at the reins.
    const santaBody = new THREE.Mesh(new THREE.SphereGeometry(0.017, mobile ? 8 : 10, mobile ? 6 : 8), sleighRed);
    santaBody.scale.set(1, 1.25, 1);
    santaBody.position.set(0.018, 0.078, 0);
    sleigh.add(santaBody);
    const santaHead = new THREE.Mesh(new THREE.SphereGeometry(0.0115, mobile ? 8 : 10, mobile ? 6 : 8), santaSkin);
    santaHead.position.set(0.023, 0.107, 0);
    sleigh.add(santaHead);
    const santaBeard = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), furWhite);
    santaBeard.scale.set(0.8, 1, 0.9);
    santaBeard.position.set(0.031, 0.099, 0);
    sleigh.add(santaBeard);
    const santaTrim = new THREE.Mesh(new THREE.TorusGeometry(0.0105, 0.0035, 5, 8), furWhite);
    santaTrim.rotation.x = Math.PI / 2;
    santaTrim.position.set(0.023, 0.115, 0);
    sleigh.add(santaTrim);
    const santaHat = new THREE.Mesh(new THREE.ConeGeometry(0.0105, 0.026, 7), sleighRed);
    santaHat.position.set(0.03, 0.127, 0);
    santaHat.rotation.z = -0.42;
    sleigh.add(santaHat);
    // Reins to the lead reindeer.
    const reins = limb(new THREE.Vector3(0.06, 0.062, 0), new THREE.Vector3(0.09, 0.076, 0), 0.0016, deerAntler, 4);
    sleigh.add(reins);

    // Three reindeer flying in front.
    for (const rx of [0.088, 0.146, 0.204]) {
      const body = new THREE.Mesh(rbox(0.05, 0.02, 0.017, 0.007, 1), deerBrown);
      body.position.set(rx, 0.068, 0);
      sleigh.add(body);
      sleigh.add(limb(new THREE.Vector3(rx + 0.02, 0.076, 0), new THREE.Vector3(rx + 0.036, 0.094, 0), 0.0055, deerBrown, 5, 0.0045));
      const head = new THREE.Mesh(rbox(0.024, 0.014, 0.013, 0.005, 1), deerBrown);
      head.position.set(rx + 0.046, 0.098, 0);
      sleigh.add(head);
      sleigh.add(limb(new THREE.Vector3(rx - 0.025, 0.07, 0), new THREE.Vector3(rx - 0.036, 0.078, 0), 0.003, deerBrown, 4));
      for (const s of [-1, 1]) {
        sleigh.add(limb(new THREE.Vector3(rx + 0.044, 0.105, s * 0.003), new THREE.Vector3(rx + 0.041, 0.121, s * 0.013), 0.0018, deerAntler, 4));
        sleigh.add(limb(new THREE.Vector3(rx + 0.042, 0.116, s * 0.010), new THREE.Vector3(rx + 0.051, 0.123, s * 0.016), 0.0014, deerAntler, 4));
        for (const lx of [-0.016, 0.016]) {
          sleigh.add(limb(new THREE.Vector3(rx + lx, 0.06, s * 0.006), new THREE.Vector3(rx + lx - 0.007, 0.031, s * 0.008), 0.0032, deerBrown, 4, 0.0026));
        }
      }
      const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 6, 5), glowMat(3.0, 0.45, 0.25));
      noseTip.position.set(rx + 0.059, 0.099, 0);
      sleigh.add(noseTip);
    }

    // Soft warm glow trail behind the sleigh (one Points draw call).
    let sleighTrail = null;
    if (glowTexture) {
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.095, 0.068, 0, -0.13, 0.076, 0.006, -0.165, 0.07, -0.006,
        -0.2, 0.08, 0.004, -0.235, 0.072, 0, -0.105, 0.046, 0.01
      ], 3));
      trailGeo.setAttribute('color', new THREE.Float32BufferAttribute([
        1.0, 0.78, 0.42, 0.8, 0.6, 0.3, 0.62, 0.46, 0.22, 0.46, 0.34, 0.16, 0.3, 0.22, 0.1, 0.6, 0.46, 0.24
      ], 3));
      sleighTrail = new THREE.Points(trailGeo, new THREE.PointsMaterial({
        size: mobile ? 0.18 : 0.2,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      sleighTrail.frustumCulled = false;
      sleighTrail.renderOrder = 8;
      sleigh.add(sleighTrail);
    }

    // Merge the sleigh's own parts so its loop costs only a few draw calls.
    mergeStaticMeshes(sleigh, { vertexColorSimple: true });

    // Larger sleigh on a tighter, lower orbit so it never touches the glass.
    // Worst case is the tail fin top (local -0.38, 0.30): at scale 1.18,
    // R 0.36, Y 0.60 its distance from the globe centre is about 1.11,
    // leaving a safe margin inside the 1.16 glass.
    sleigh.scale.setScalar(1.18);
    const SLEIGH_R = 0.36;
    const SLEIGH_Y = 0.6;

    /* ---------------- Animation ---------------- */

    function update(time) {
      // Pulsing red beacon on top of the tower.
      const bp = 0.5 + 0.5 * Math.sin(time * 3.2);
      const gp = bp * bp * bp;
      beaconMat.color.setRGB(0.45 + 3.0 * gp, 0.05 + 0.3 * gp, 0.04 + 0.14 * gp);
      if (beaconGlow) {
        beaconGlow.material.opacity = 0.2 + 0.8 * gp;
        const sc = 0.26 + 0.36 * gp;
        beaconGlow.scale.set(sc, sc, 1);
      }

      // Santa's sleigh loops slowly around the top of the globe, banking in.
      const sa = time * 0.32 + 0.55;
      sleigh.position.set(
        Math.cos(sa) * SLEIGH_R,
        SLEIGH_Y + Math.sin(time * 1.15) * 0.012,
        Math.sin(sa) * SLEIGH_R
      );
      sleigh.rotation.y = -Math.PI / 2 - sa;
      sleigh.rotation.x = -0.15 + 0.04 * Math.sin(sa * 2.0);
      sleigh.rotation.z = 0.03 * Math.sin(sa * 3.1);

      // Tiny black silhouettes strolling back and forth along the lit windows.
      for (let i = 0; i < silPeople.length; i++) {
        const p = silPeople[i];
        const ph = time * p.speed + p.phase;
        const a = p.mid + p.amp * Math.sin(ph);
        const x = Math.sin(a) * p.r;
        const z = Math.cos(a) * p.r;
        const direction = Math.cos(ph) >= 0 ? 1 : -1;
        const heading = a + (direction > 0 ? 0 : Math.PI);
        const stridePhase = time * p.stride + p.phase * 2.3;
        const swing = Math.sin(stridePhase) * 0.62;
        const bob = Math.abs(Math.sin(stridePhase)) * 0.0032;
        const hipY = termSillY + LEG_LEN * p.scale + bob;
        const sh = Math.sin(heading);
        const ch = Math.cos(heading);

        silS.setScalar(p.scale);

        // Two thin legs swinging forward and back from the hip joint.
        for (const side of [-1, 1]) {
          silE.set(side > 0 ? -swing * 0.8 : swing * 0.8, heading, side * 0.045, 'YXZ');
          silQ.setFromEuler(silE);
          silP.set(
            x + side * 0.0055 * p.scale * sh,
            hipY,
            z + side * 0.0055 * p.scale * ch
          );
          silM.compose(silP, silQ, silS);
          silLegs.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), silM);
        }
        // Two arms counter-swinging from the shoulder joints.
        const armSwing = Math.sin(stridePhase) * 0.62;
        for (const side of [-1, 1]) {
          silE.set(side > 0 ? armSwing * 0.75 : -armSwing * 0.75, heading, side * 0.1, 'YXZ');
          silQ.setFromEuler(silE);
          silP.set(
            x + side * 0.0105 * p.scale * ch,
            hipY + 0.028 * p.scale,
            z - side * 0.0105 * p.scale * sh
          );
          silS.setScalar(p.scale);
          silM.compose(silP, silQ, silS);
          silArms.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), silM);
        }
        silS.setScalar(p.scale);

        // The dark dot body above the hips.
        silE.set(0, heading, 0, 'YXZ');
        silQ.setFromEuler(silE);
        silP.set(x, hipY + 0.015 * p.scale, z);
        silM.compose(silP, silQ, silS);
        silDots.setMatrixAt(i, silM);

        // Helper: place a local offset (forward, up, outward) in walker space.
        const place = (lx, ly, lz) => silP.set(
          x + (lx * ch + lz * sh) * p.scale,
          ly,
          z + (-lx * sh + lz * ch) * p.scale
        );

        if (p.caseSlot >= 0) {
          // Rolling suitcase trailing behind the walker, with a raised handle.
          const roll = Math.sin(stridePhase) * 0.05;
          silE.set(0, heading, roll, 'YXZ');
          silQ.setFromEuler(silE);
          place(-0.029, termSillY + bob + 0.001, 0.011);
          silS.setScalar(p.scale * 0.94);
          silM.compose(silP, silQ, silS);
          silCases.setMatrixAt(p.caseSlot, silM);
          silHandles.setMatrixAt(p.caseSlot, silM);
        }

        if (p.packSlot >= 0) {
          // Backpack: a rounded bump on the back, against the lit window.
          silE.set(0, heading, 0, 'YXZ');
          silQ.setFromEuler(silE);
          place(-0.002, hipY + 0.021 * p.scale, 0.0135);
          silS.setScalar(p.scale);
          silM.compose(silP, silQ, silS);
          silPacks.setMatrixAt(p.packSlot, silM);
        }

        if (p.childSlot >= 0) {
          // Child riding on the adult's shoulders, legs dangling and swinging.
          const shoulderY = hipY + 0.034 * p.scale;
          silE.set(0, heading, Math.sin(stridePhase * 0.5) * 0.03, 'YXZ');
          silQ.setFromEuler(silE);
          place(0.002, shoulderY + 0.0145 * p.scale, 0.001);
          silS.setScalar(p.scale * 0.62);
          silM.compose(silP, silQ, silS);
          silChildDots.setMatrixAt(p.childSlot, silM);
          for (const side of [-1, 1]) {
            silE.set(side * 0.42, heading, side * Math.sin(stridePhase * 0.5) * 0.16, 'YXZ');
            silQ.setFromEuler(silE);
            place(0.004, shoulderY + 0.002 * p.scale, side * 0.0105);
            silS.setScalar(p.scale * 0.95);
            silM.compose(silP, silQ, silS);
            silChildLegs.setMatrixAt(p.childSlot * 2 + (side > 0 ? 1 : 0), silM);
          }
        }
      }
      silDots.instanceMatrix.needsUpdate = true;
      silLegs.instanceMatrix.needsUpdate = true;
      for (const extra of silExtras) extra.instanceMatrix.needsUpdate = true;
    }

    /* ---------------- Merge static meshes ---------------- */

    const dynamic = new Set([beacon, sleigh].filter(Boolean));
    dynamic.add(beaconGlow);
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
