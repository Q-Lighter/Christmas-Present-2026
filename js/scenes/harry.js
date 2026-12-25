import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createKnitSet, createSnowBasin, createDetailedPine,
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
    const bright = 0.7 + 0.3 * wave * wave;
    const pane = ctx.createLinearGradient(0, y0, 0, y0 + ph);
    pane.addColorStop(0, `rgb(${Math.round(255 * bright)}, ${Math.round(228 * bright)}, ${Math.round(166 * bright)})`);
    pane.addColorStop(0.55, `rgb(${Math.round(255 * bright)}, ${Math.round(206 * bright)}, ${Math.round(128 * bright)})`);
    pane.addColorStop(1, `rgb(${Math.round(212 * bright)}, ${Math.round(150 * bright)}, ${Math.round(84 * bright)})`);
    ctx.fillStyle = pane;
    ctx.fillRect(x, y0, w, ph);
    // A soft dark figure at some panes.
    if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(26, 18, 14, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x + w * 0.32, y0 + ph * 0.74, w * 0.11, ph * 0.18, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + w * 0.32, y0 + ph * 0.5, w * 0.08, 0, TAU);
      ctx.fill();
    }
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
 * curved glass terminal, two A380s boarding at the gates, travellers
 * walking past the windows and Santa's sleigh circling overhead.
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
    const snowKnit = createKnitSet('#f1f5ff', '#d5e2f4', mobile);
    const snowGroundMat = snowMat({
      vertexColors: true,
      bumpMap: snowKnit.bumpMap,
      normalMap: snowKnit.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      bumpScale: 0.012,
      roughness: 0.88
    });
    snowGroundMat.bumpMap.repeat.set(6, 6);
    snowGroundMat.normalMap.repeat.set(6, 6);
    const concrete = std(0xb9bfc9, { roughness: 0.88, envMapIntensity: 0.35 });
    const shaftMat = std(0xccd2db, { roughness: 0.8, envMapIntensity: 0.4 });
    const towerRed = std(0xb23a32, { roughness: 0.7, envMapIntensity: 0.4 });
    const towerDark = std(0x37414e, { roughness: 0.62, envMapIntensity: 0.55 });
    const metalDark = std(0x262c34, { roughness: 0.55, metalness: 0.55, envMapIntensity: 0.7 });
    const planeWhite = std(0xeef1f6, { roughness: 0.36, metalness: 0.08, envMapIntensity: 0.85 });
    const engineGrey = std(0x98a2ae, { roughness: 0.42, metalness: 0.55, envMapIntensity: 0.8 });
    const windowWarm = glowMat(2.35, 1.95, 1.15);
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

    // Dark cleared apron in front of the terminal where the A380s stand.
    const apronTop = TOP + 0.048;
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x2b3038, roughness: 0.58, metalness: 0.1, envMapIntensity: 0.6
    });
    const apron = new THREE.Mesh(new THREE.CircleGeometry(1, mobile ? 28 : 44), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.scale.set(0.52, 0.44, 1);
    apron.position.set(0.36, apronTop, 0.30);
    group.add(apron);

    // Edge lights (instanced, warm white and cool blue) + one glow Points halo.
    const edgeSpecs = [];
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
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.11, 6), towerDark);
    mast.position.y = 1.06;
    tower.add(mast);

    const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.8, 0.3, 0.16), toneMapped: false });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), beaconMat);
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
      beaconGlow.scale.set(0.34, 0.34, 1);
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
      color: new THREE.Color(1.85, 1.7, 1.45),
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
      const y = -0.275;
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
    addBridge(0.80, 0.30, 0.575, 0.395);
    addBridge(0.80, -0.24, 0.455, -0.115);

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

    /* ---------------- Two A380 double-deckers at the gates ---------------- */

    const planeWing = std(0xdde2e9, { roughness: 0.42, metalness: 0.06, envMapIntensity: 0.7 });
    const windowGeo = new THREE.PlaneGeometry(mobile ? 0.0155 : 0.018, mobile ? 0.0105 : 0.012);

    function buildA380({ x, z, rotY, tailHex, stripeHex, seed }) {
      const g = new THREE.Group();
      g.position.set(x, Math.max(groundAt(x, z), apronTop) - 0.004, z);
      g.rotation.y = rotY;
      group.add(g);

      const tailMat = std(tailHex, { roughness: 0.4, metalness: 0.05, envMapIntensity: 0.7 });
      const stripeMat = std(stripeHex, { roughness: 0.45, envMapIntensity: 0.6 });
      const FY = 0.088; // fuselage centre height
      const FR = 0.035; // fuselage radius

      // Fuselage: long tube, rounded nose and tapered tail cone.
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(FR, FR, 0.4, SEG, 1), planeWhite);
      tube.rotation.z = -Math.PI / 2;
      tube.position.set(0, FY, 0);
      g.add(tube);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(FR, SEG, mobile ? 6 : 9), planeWhite);
      nose.scale.set(1.95, 1, 1);
      nose.position.set(0.2, FY, 0);
      g.add(nose);
      const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.01, FR, 0.115, SEG, 1), planeWhite);
      tailCone.rotation.z = Math.PI / 2;
      tailCone.position.set(-0.2575, FY, 0);
      g.add(tailCone);
      // Cockpit glazing.
      const cockpit = new THREE.Mesh(rbox(0.034, 0.013, 0.04, 0.005, 1), metalDark);
      cockpit.position.set(0.206, FY + 0.019, 0);
      cockpit.rotation.z = 0.32;
      g.add(cockpit);
      // Livery stripe down both flanks.
      for (const s of [-1, 1]) {
        const stripe = new THREE.Mesh(rbox(0.36, 0.02, 0.004, 0.001, 1), stripeMat);
        stripe.position.set(-0.005, FY - 0.002, s * (FR + 0.0012));
        g.add(stripe);
        const stripeLow = new THREE.Mesh(rbox(0.36, 0.008, 0.004, 0.001, 1), stripeMat);
        stripeLow.position.set(-0.005, FY - 0.016, s * (FR * 0.9));
        g.add(stripeLow);
      }

      // Swept wings, wingtip fences.
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(rbox(0.092, 0.008, 0.23, 0.004, 1), planeWing);
        wing.position.set(-0.03, FY - 0.008, s * 0.132);
        wing.rotation.y = -s * 0.36;
        g.add(wing);
        const fence = new THREE.Mesh(rbox(0.05, 0.028, 0.006, 0.002, 1), tailMat);
        fence.position.set(-0.072, FY + 0.008, s * 0.238);
        g.add(fence);
        // Two engines per wing with dark intakes and pylons.
        for (let k = 0; k < 2; k++) {
          const ez = s * (0.082 + k * 0.088);
          const ex = -0.004 - k * 0.032;
          const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0175, 0.052, mobile ? 6 : 9), engineGrey);
          engine.rotation.z = -Math.PI / 2;
          engine.position.set(ex, FY - 0.028, ez);
          g.add(engine);
          const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.005, mobile ? 6 : 9), metalDark);
          intake.rotation.z = -Math.PI / 2;
          intake.position.set(ex + 0.027, FY - 0.028, ez);
          g.add(intake);
          const pylon = new THREE.Mesh(rbox(0.032, 0.014, 0.007, 0.002, 1), planeWing);
          pylon.position.set(ex, FY - 0.012, ez);
          g.add(pylon);
        }
      }

      // Tall swept tail fin, stabilisers.
      const fin = new THREE.Mesh(rbox(0.086, 0.115, 0.014, 0.006, 2), tailMat);
      fin.position.set(-0.258, FY + 0.085, 0);
      fin.rotation.z = 0.2;
      g.add(fin);
      const finCap = new THREE.Mesh(rbox(0.04, 0.012, 0.016, 0.004, 1), planeWhite);
      finCap.position.set(-0.27, FY + 0.142, 0);
      g.add(finCap);
      const stab = new THREE.Mesh(rbox(0.055, 0.007, 0.185, 0.003, 1), planeWing);
      stab.position.set(-0.292, FY + 0.012, 0);
      g.add(stab);

      // Landing gear.
      const noseGear = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.052, 6), metalDark);
      noseGear.position.set(0.175, 0.032, 0);
      g.add(noseGear);
      for (const s of [-1, 1]) {
        const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.054, 6), metalDark);
        gear.position.set(-0.02, 0.033, s * 0.06);
        g.add(gear);
      }

      // Two rows of warm cabin windows on both decks and both flanks.
      const stepX = mobile ? 0.036 : 0.027;
      const rows = [
        { dy: -0.007, z: Math.sqrt(FR * FR - 0.000049) + 0.0008 },
        { dy: 0.02, z: Math.sqrt(FR * FR - 0.0004) + 0.0008 }
      ];
      let wi = 0;
      for (let wx = -0.15; wx <= 0.15; wx += stepX) {
        for (const row of rows) {
          wi++;
          if ((wi + seed) % 8 === 3) continue; // a few dark panes
          for (const s of [-1, 1]) {
            const pane = new THREE.Mesh(windowGeo, windowWarm);
            pane.position.set(wx, FY + row.dy, s * row.z);
            pane.rotation.y = s > 0 ? 0 : Math.PI;
            g.add(pane);
          }
        }
      }
      g.scale.setScalar(1.3);
      return g;
    }

    buildA380({ x: 0.38, z: 0.58, rotY: 0.92, tailHex: 0x9b252b, stripeHex: 0xba2e34, seed: 1 });
    buildA380({ x: 0.14, z: 0.04, rotY: 0.38, tailHex: 0x1f4f8a, stripeHex: 0x2c63aa, seed: 2 });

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
    for (const [px, pz, ph, pr] of [[-0.86, 0.02, 0.42, 0.15], [0.12, -0.9, 0.33, 0.12]]) {
      group.add(createDetailedPine({
        height: ph, radius: pr, tiers: mobile ? 3 : 4,
        needleMat: boughMat, barkMat, coreMat, snowMaterial: snowPlain,
        mobile, variant: px > 0 ? 5 : 2, x: px, y: groundAt(px, pz) - 0.014, z: pz
      }));
    }

    /* ---------------- Traveller figures: walkers, children and luggage ---------------- */

    const FS = mobile ? 6 : 8;

    // Builds a small bundled-up figure facing +Z, feet at y = 0, then merges
    // all of its parts into one vertex-coloured mesh (one draw call each).
    function makeFigure({ scale = 1, coat, trouser, skin, hat, glove, bag = null, backpack = null, child = null }) {
      const g = new THREE.Group();
      const add = (mesh) => { g.add(mesh); return mesh; };

      // Legs and boots.
      for (const s of [-1, 1]) {
        add(limb(new THREE.Vector3(s * 0.013, 0.014, 0), new THREE.Vector3(s * 0.012, 0.08, 0), 0.0105, trouser, FS, 0.009));
        const boot = add(new THREE.Mesh(rbox(0.026, 0.017, 0.044, 0.006, 1), trouser));
        boot.position.set(s * 0.013, 0.009, 0.009);
      }
      // Long winter coat.
      const torso = add(new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 8 : 12, mobile ? 6 : 9), coat));
      torso.scale.set(0.036, 0.06, 0.028);
      torso.position.set(0, 0.113, 0);
      const hem = add(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.041, 0.072, mobile ? 8 : 10, 1, true), coat));
      hem.position.set(0, 0.083, 0);
      // Arms and mittens.
      for (const s of [-1, 1]) {
        add(limb(new THREE.Vector3(s * 0.033, 0.148, 0), new THREE.Vector3(s * 0.041, 0.099, 0.012), 0.0085, coat, FS, 0.007));
        const mitt = add(new THREE.Mesh(new THREE.SphereGeometry(0.009, FS, 5), glove));
        mitt.position.set(s * 0.041, 0.094, 0.013);
      }
      // Scarf, head, beanie.
      const scarf = add(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.007, 5, mobile ? 8 : 12), hat));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.158, 0);
      const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.019, mobile ? 8 : 12, mobile ? 6 : 9), skin));
      head.position.set(0, 0.175, 0);
      const beanie = add(new THREE.Mesh(new THREE.SphereGeometry(0.0205, mobile ? 8 : 12, mobile ? 6 : 8, 0, TAU, 0, Math.PI * 0.56), hat));
      beanie.position.set(0, 0.177, 0);
      const brim = add(new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.006, 5, mobile ? 8 : 12), glove));
      brim.rotation.x = Math.PI / 2;
      brim.position.set(0, 0.178, 0);

      // Rolling suitcase with an extended handle and wheels.
      if (bag) {
        const caseMesh = add(new THREE.Mesh(rbox(0.036, 0.062, 0.025, 0.008, 2), bag));
        caseMesh.position.set(0.054, 0.044, 0.002);
        caseMesh.rotation.y = 0.12;
        for (const zz of [-0.008, 0.012]) {
          const wheel = add(new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), trouser));
          wheel.position.set(0.054, 0.008, zz);
        }
        add(limb(new THREE.Vector3(0.052, 0.074, -0.002), new THREE.Vector3(0.05, 0.108, -0.016), 0.003, trouser, 5));
        // Arm reaching back for the handle.
        add(limb(new THREE.Vector3(0.033, 0.1, 0.006), new THREE.Vector3(0.05, 0.104, -0.014), 0.007, coat, FS, 0.006));
      }
      // Backpack.
      if (backpack) {
        const pack = add(new THREE.Mesh(rbox(0.044, 0.056, 0.026, 0.010, 2), backpack));
        pack.position.set(0, 0.122, -0.031);
        const pocket = add(new THREE.Mesh(rbox(0.03, 0.024, 0.012, 0.005, 1), backpack));
        pocket.position.set(0, 0.108, -0.047);
      }
      // Child sitting on the adult's shoulders, legs dangling in front.
      if (child) {
        for (const s of [-1, 1]) {
          add(limb(new THREE.Vector3(s * 0.014, 0.188, 0.022), new THREE.Vector3(s * 0.024, 0.146, 0.039), 0.0075, child.trouser, FS, 0.0065));
          const boot = add(new THREE.Mesh(rbox(0.018, 0.013, 0.03, 0.005, 1), child.trouser));
          boot.position.set(s * 0.025, 0.141, 0.044);
          add(limb(new THREE.Vector3(s * 0.025, 0.228, -0.002), new THREE.Vector3(s * 0.035, 0.202, 0.014), 0.006, child.coat, FS, 0.005));
        }
        const kidTorso = add(new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 8 : 10, mobile ? 6 : 8), child.coat));
        kidTorso.scale.set(0.025, 0.037, 0.021);
        kidTorso.position.set(0, 0.21, -0.003);
        const kidHead = add(new THREE.Mesh(new THREE.SphereGeometry(0.016, mobile ? 8 : 10, mobile ? 6 : 8), child.skin));
        kidHead.position.set(0, 0.254, 0.002);
        const kidHat = add(new THREE.Mesh(new THREE.SphereGeometry(0.0172, mobile ? 8 : 10, mobile ? 5 : 7, 0, TAU, 0, Math.PI * 0.58), child.hat));
        kidHat.position.set(0, 0.257, 0.002);
        const pom = add(new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 5), child.hat));
        pom.position.set(0, 0.272, 0.002);
      }

      g.scale.setScalar(scale);
      mergeStaticMeshes(g, { vertexColorSimple: true });
      return g;
    }

    // Dark, bundled silhouettes that walk back and forth in front of the
    // glowing terminal windows.
    const silCoats = [std(0x1b2233, { roughness: 0.74 }), std(0x2a2530, { roughness: 0.78 }), std(0x20302b, { roughness: 0.78 }), std(0x30241f, { roughness: 0.78 })];
    const silTrousers = std(0x171a20, { roughness: 0.82 });
    const silSkin = std(0x8a6650, { roughness: 0.8 });
    const silGloves = std(0x3b3037, { roughness: 0.85 });
    const silHats = [std(0x3a1f24, { roughness: 0.85 }), std(0x24323f, { roughness: 0.85 }), std(0x4a3a24, { roughness: 0.85 }), std(0x5a1f24, { roughness: 0.85 })];
    const bagMats = [std(0x3d2a1c, { roughness: 0.7 }), std(0x1e3a40, { roughness: 0.7 }), std(0x4a2428, { roughness: 0.72 }), std(0x27384a, { roughness: 0.7 })];
    const kidCoats = [std(0x8f2d2d, { roughness: 0.8 }), std(0x2b5a8a, { roughness: 0.8 }), std(0xc2913a, { roughness: 0.8 })];
    const kidHats = [std(0xd9c7a2, { roughness: 0.9 }), std(0x2c6a4a, { roughness: 0.88 }), std(0x7d2628, { roughness: 0.88 })];

    const walkers = [];
    const walkerSpecs = [
      { r: 0.72, mid: 1.93, amp: 0.39, speed: 0.42, phase: 0.2, scale: 1.0, coat: 0, hat: 0, bag: 0, backpack: null, child: null },
      { r: 0.75, mid: 2.02, amp: 0.34, speed: -0.36, phase: 1.4, scale: 0.96, coat: 1, hat: 1, bag: null, backpack: 1, child: { coat: 0, hat: 0 } },
      { r: 0.735, mid: 1.86, amp: 0.37, speed: 0.5, phase: 2.6, scale: 1.03, coat: 2, hat: 2, bag: 2, backpack: null, child: null },
      { r: 0.76, mid: 2.1, amp: 0.3, speed: -0.45, phase: 3.7, scale: 0.94, coat: 3, hat: 3, bag: 1, backpack: null, child: null },
      { r: 0.725, mid: 1.78, amp: 0.32, speed: 0.38, phase: 4.9, scale: 1.0, coat: 1, hat: 2, bag: 3, backpack: 3, child: { coat: 1, hat: 1 } },
      { r: 0.755, mid: 2.16, amp: 0.28, speed: -0.48, phase: 0.9, scale: 0.98, coat: 0, hat: 3, bag: null, backpack: 0, child: null }
    ];
    for (const spec of walkerSpecs) {
      const kid = spec.child ? { coat: kidCoats[spec.child.coat], trouser: silTrousers, skin: silSkin, hat: kidHats[spec.child.hat] } : null;
      const fig = makeFigure({
        scale: spec.scale * 1.45,
        coat: silCoats[spec.coat],
        trouser: silTrousers,
        skin: silSkin,
        hat: silHats[spec.hat],
        glove: silGloves,
        bag: spec.bag === null ? null : bagMats[spec.bag],
        backpack: spec.backpack === null ? null : bagMats[spec.backpack],
        child: kid
      });
      group.add(fig);
      walkers.push({ group: fig, ...spec });
    }

    // Passengers boarding at Gate 1: small colourful figures walking from the
    // apron toward the jet bridge and looping back.
    const BA = { x: 0.665, z: 0.635 };
    const BB = { x: 0.588, z: 0.41 };
    const boardRot = Math.atan2(BB.x - BA.x, BB.z - BA.z);
    const boardY0 = Math.max(groundAt(BA.x, BA.z), apronTop);
    const boardY1 = Math.max(groundAt(BB.x, BB.z), apronTop);
    const boardCoats = [std(0xb2322c, { roughness: 0.78 }), std(0x2d6a4c, { roughness: 0.78 }), std(0x2f5a8a, { roughness: 0.78 }), std(0xc99a3a, { roughness: 0.78 }), std(0x7a4680, { roughness: 0.78 })];
    const boardTrousers = std(0x23262d, { roughness: 0.82 });
    const boardSkin = std(0xd8a882, { roughness: 0.76 });
    const boardHats = [std(0x8f2d2d, { roughness: 0.86 }), std(0xe0d2b4, { roughness: 0.88 }), std(0x27415c, { roughness: 0.86 }), std(0x2f6a4a, { roughness: 0.86 }), std(0xb98a3a, { roughness: 0.86 })];
    const boarders = [];
    for (let i = 0; i < 5; i++) {
      const fig = makeFigure({
        scale: 0.8 + (i % 2) * 0.06,
        coat: boardCoats[i],
        trouser: boardTrousers,
        skin: boardSkin,
        hat: boardHats[i],
        glove: boardTrousers,
        bag: i % 2 === 0 ? bagMats[(i + 1) % bagMats.length] : null,
        backpack: i % 3 === 0 ? bagMats[(i + 2) % bagMats.length] : null,
        child: null
      });
      group.add(fig);
      boarders.push({ group: fig, offset: i / 5, speed: 0.055 + (i % 3) * 0.008 });
    }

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
        size: mobile ? 0.13 : 0.15,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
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

    const SLEIGH_R = 0.5;
    const SLEIGH_Y = 0.7;

    /* ---------------- Animation ---------------- */

    function update(time) {
      // Pulsing red beacon on top of the tower.
      const bp = 0.5 + 0.5 * Math.sin(time * 3.2);
      const gp = bp * bp * bp;
      beaconMat.color.setRGB(0.45 + 3.0 * gp, 0.05 + 0.3 * gp, 0.04 + 0.14 * gp);
      if (beaconGlow) {
        beaconGlow.material.opacity = 0.14 + 0.62 * gp;
        const sc = 0.2 + 0.26 * gp;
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

      // Travellers stroll back and forth past the lit terminal windows.
      for (const w of walkers) {
        const ph = time * w.speed + w.phase;
        const s = Math.sin(ph);
        const ds = Math.cos(ph) * w.speed;
        const a = w.mid + w.amp * s;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const x = w.r * sinA;
        const z = w.r * cosA;
        const bob = Math.abs(Math.sin(time * 6.4 + w.phase * 2.1)) * 0.005;
        w.group.position.set(x, groundAt(x, z) - 0.006 + bob, z);
        const dir = ds >= 0 ? 1 : -1;
        w.group.rotation.y = Math.atan2(cosA * dir, -sinA * dir);
        w.group.rotation.z = 0.035 * Math.sin(time * 6.4 + w.phase * 2.1);
      }

      // Boarding passengers loop from the apron to the gate bridge.
      for (const b of boarders) {
        const p = (time * b.speed + b.offset) % 1;
        const x = BA.x + (BB.x - BA.x) * p;
        const z = BA.z + (BB.z - BA.z) * p;
        const bob = Math.abs(Math.sin(time * 9 + b.offset * 31)) * 0.004;
        b.group.position.set(x, boardY0 + (boardY1 - boardY0) * p - 0.004 + bob, z);
        b.group.rotation.y = boardRot;
      }
    }

    /* ---------------- Merge static meshes ---------------- */

    const dynamic = new Set([beacon, ...walkers.map((w) => w.group), ...boarders.map((b) => b.group), sleigh].filter(Boolean));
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
