import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createKnitSet, createPaintedWoodSet, createMasonryTexture,
  createCobbleTexture, createSnowBasin, createDetailedPine, cablePoint, tubeAlong, resetMaterialCache
} from './kit.js';

function boughMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0,
    envMapIntensity: 0.35,
    color: 0xffffff
  });
}

function stripeTexture(a, b) {
  const canvas = makeCanvas(32, 16);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? a : b;
    ctx.fillRect(i * 4, 0, 4, 16);
  }
  return canvasTexture(canvas, { srgb: true, repeat: [1, 1], anisotropy: 4 });
}

/**
 * Globe Two — Grandma.
 * A festive village square in a snow-filled globe: cosy lit buildings ring a
 * cobbled square with market stalls, glowing string lights overhead, a small
 * band playing in rhythm on one side, dressed snowmen and slow-dancing couples.
 */
export default {
  id: 'grandma',
  label: 'Grandma',
  placeholder: false,

  create({ mats, mobile = false } = {}) {
    resetMaterialCache();
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;
    const rnd = mulberry32(11235);

    const TOP = -0.5;
    const PLAZA = { x: 0, z: 0.06, r: 0.34, y: TOP + 0.032 };

    /* ---------------- Shared materials ---------------- */

    const snowPlain = snowMat({ roughness: 0.85 });
    const snowKnit = createKnitSet('#f1f5ff', '#d5e2f4', mobile);
    const snowGroundMat = snowMat({
      vertexColors: true,
      bumpMap: snowKnit.bumpMap,
      normalMap: snowKnit.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      bumpScale: 0.008,
      roughness: 0.88
    });
    snowGroundMat.bumpMap.repeat.set(6, 6);
    snowGroundMat.normalMap.repeat.set(6, 6);
    const boughA = boughMaterial(createBoughTexture(mobile, 0));
    const boughB = boughMaterial(createBoughTexture(mobile, 1));
    const barkMat = std(0x4a3122, { roughness: 0.95, envMapIntensity: 0.3 });
    const coreMat = std(0x163627, { roughness: 0.95, envMapIntensity: 0.3 });
    const woodBump = createPaintedWoodSet({ w: 96, h: 96, base: '#6a4326', dark: '#3a2414', planks: 4, horizontal: true, seed: 12 });
    const woodMat = std(0xffffff, { map: woodBump.map, roughness: 0.82, envMapIntensity: 0.4 });
    const trimMat = std(0x3d2818, { roughness: 0.72, envMapIntensity: 0.45 });
    const stoneMat = std(0xffffff, {
      map: createMasonryTexture({ w: 128, h: 128, base: '#8b8277', mortar: '#5e574f', kind: 'stone', seed: 5 }),
      roughness: 0.92,
      envMapIntensity: 0.32
    });
    const wallCream = std(0xffffff, { map: createMasonryTexture({ w: 128, h: 128, base: '#e2cda9', kind: 'plaster', seed: 2 }), roughness: 0.9, envMapIntensity: 0.35 });
    const wallOchre = std(0xffffff, { map: createMasonryTexture({ w: 128, h: 128, base: '#d5ad7e', kind: 'plaster', seed: 6 }), roughness: 0.9, envMapIntensity: 0.35 });
    const wallBrick = std(0xffffff, {
      map: createMasonryTexture({ w: 128, h: 128, base: '#a85c47', mortar: '#c9b39c', kind: 'brick', seed: 9 }),
      roughness: 0.9,
      envMapIntensity: 0.35
    });
    const wallBlue = std(0xffffff, { map: createMasonryTexture({ w: 128, h: 128, base: '#9db3c0', kind: 'plaster', seed: 13 }), roughness: 0.9, envMapIntensity: 0.35 });
    const roofDark = std(0x4a3030, { roughness: 0.82, envMapIntensity: 0.35 });
    const roofGreen = std(0x2f4538, { roughness: 0.82, envMapIntensity: 0.35 });
    const doorWood = std(0x4c2c19, { roughness: 0.72, envMapIntensity: 0.4 });
    const windowMat = glowMat(2.45, 1.42, 0.58);
    const fairyMat = glowMat(3.0, 1.85, 0.78);
    const goldMat = std(0xd2a553, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.3 });
    const brassMat = std(0xc99b55, { metalness: 0.95, roughness: 0.32, envMapIntensity: 1.2 });
    const ironMat = std(0x241f1c, { metalness: 0.5, roughness: 0.6, envMapIntensity: 0.45 });
    const shutRed = std(0x7d2628, { roughness: 0.84 });
    const shutGreen = std(0x27503c, { roughness: 0.84 });
    const wreathGreen = std(0x1e4a33, { roughness: 0.9 });
    const berryMat = std(0xa31f25, { roughness: 0.5, envMapIntensity: 0.7 });
    const haloPositions = [];
    const haloColors = [];
    const addHalo = (x, y, z, r = 1.0, g = 0.62, b = 0.3) => {
      haloPositions.push(x, y, z);
      haloColors.push(r, g, b);
    };

    /* ---------------- Snow basin ---------------- */

    const footprints = [
      { x: -0.06, z: -0.30, r: 0.34, s: 0.42 },  // town hall (centre-back)
      { x: 0.69, z: -0.61, r: 0.30, s: 0.4 },    // curved building, back-right glass
      { x: 0.92, z: 0.07, r: 0.26, s: 0.38 },    // curved building, right glass
      { x: -0.70, z: -0.06, r: 0.26, s: 0.4 },   // big Christmas tree
      { x: -0.64, z: 0.30, r: 0.17, s: 0.36 },   // market stall (front-left)
      { x: -0.24, z: 0.68, r: 0.12, s: 0.32 },   // big snowman
      { x: 0.36, z: 0.70, r: 0.09, s: 0.28 },    // small snowman
      { x: 0.06, z: 0.34, r: 0.14, s: 0.34 },    // dancing couple
      { x: 0.48, z: 0.26, r: 0.19, s: 0.38 }     // band stage
    ];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      footprints.push({
        x: PLAZA.x + Math.cos(a) * PLAZA.r * 1.02,
        z: PLAZA.z + Math.sin(a) * PLAZA.r * 1.02,
        r: 0.055, s: 0.3
      });
    }

    const basin = createSnowBasin({
      radius: 1.16,
      topY: TOP,
      amp: 0.022,
      seed: 23,
      footprints,
      mobile,
      material: snowGroundMat
    });
    group.add(basin.mesh);
    const groundAt = basin.heightAt;

    /* ---------------- Cobbled plaza ---------------- */

    const plazaMat = std(0xffffff, {
      map: createCobbleTexture(mobile, 7),
      roughness: 0.62,
      envMapIntensity: 0.5
    });
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA.r, mobile ? 36 : 52), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(PLAZA.x, PLAZA.y, PLAZA.z);
    group.add(plaza);
    // Low snowy kerb.
    const kerb = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, mobile ? 40 : 60), snowPlain);
    kerb.rotation.x = Math.PI / 2;
    kerb.scale.set(PLAZA.r, 0.026, PLAZA.r);
    kerb.position.set(PLAZA.x, PLAZA.y - 0.008, PLAZA.z);
    group.add(kerb);

    /* ---------------- Buildings ---------------- */

    function addBuilding({
      x, z, rotY, w, h, d, wallMat, roofMat, shutters, cols = 2, clock = false, scale = 1.24
    }) {
      const g = new THREE.Group();
      const baseY = groundAt(x, z) - 0.03;
      g.position.set(x, baseY, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);
      group.add(g);

      const plinthH = 0.045;
      const bodyY = plinthH + h * 0.5;
      const body = new THREE.Mesh(rbox(w, h, d, 0.018, 2), wallMat);
      body.position.y = bodyY;
      body.castShadow = false;
      body.receiveShadow = false;
      g.add(body);
      const plinth = new THREE.Mesh(rbox(w + 0.03, plinthH, d + 0.03, 0.012, 2), stoneMat);
      plinth.position.y = plinthH * 0.5;
      g.add(plinth);

      const topY = plinthH + h;
      const gh = w * 0.42;
      // Front gable triangle.
      const shape = new THREE.Shape();
      shape.moveTo(-w * 0.5, 0);
      shape.lineTo(w * 0.5, 0);
      shape.lineTo(0, gh);
      shape.closePath();
      const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: d * 0.98, bevelEnabled: false });
      gableGeo.translate(0, 0, -d * 0.49);
      const gable = new THREE.Mesh(gableGeo, wallMat);
      gable.position.y = topY;
      g.add(gable);

      // Roof slabs, thick snow and ridge cap.
      const halfSpan = w * 0.5 + 0.025;
      const angle = Math.atan2(gh, w * 0.5 + 0.025);
      const slopeLen = Math.hypot(halfSpan, gh);
      for (const side of [-1, 1]) {
        const slab = new THREE.Mesh(rbox(slopeLen + 0.02, 0.022, d + 0.055, 0.008, 2), roofMat);
        slab.position.set(side * (w * 0.25 + 0.006), topY + gh * 0.5 + 0.012, 0);
        slab.rotation.z = -side * angle;
        g.add(slab);
        const snow = new THREE.Mesh(rbox(slopeLen * 0.98, 0.034, d + 0.062, 0.014, 2), snowPlain);
        snow.position.set(side * (w * 0.25 + 0.006), topY + gh * 0.5 + 0.036, 0);
        snow.rotation.z = -side * angle;
        g.add(snow);
        const snowLump = new THREE.Mesh(new THREE.SphereGeometry(w * 0.16, 10, 6), snowPlain);
        snowLump.scale.set(1.2, 0.42, 1.5);
        snowLump.position.set(side * w * 0.2, topY + gh * 0.42 + 0.055, d * 0.2);
        snowLump.rotation.z = -side * angle;
        g.add(snowLump);
      }
      const ridge = new THREE.Mesh(new THREE.SphereGeometry(w * 0.09, 10, 6), snowPlain);
      ridge.scale.set(1.2, 0.7, d * 2.5 / Math.max(0.1, w * 0.9));
      ridge.position.set(0, topY + gh + 0.03, 0);
      g.add(ridge);

      // Timber frame on the front face.
      const zf = d * 0.5 + 0.007;
      for (const bx of [-w * 0.46, 0, w * 0.46]) {
        const beam = new THREE.Mesh(rbox(0.016, h + 0.012, 0.016, 0.005, 1), trimMat);
        beam.position.set(bx, topY - h * 0.5, zf);
        g.add(beam);
      }
      for (const by of [plinthH + 0.022, topY - 0.012, plinthH + h * 0.52]) {
        const beam = new THREE.Mesh(rbox(w + 0.012, 0.016, 0.018, 0.005, 1), trimMat);
        beam.position.set(0, by, zf);
        g.add(beam);
      }
      for (const side of [-1, 1]) {
        const brace = new THREE.Mesh(rbox(0.014, h * 0.3, 0.014, 0.004, 1), trimMat);
        brace.position.set(side * w * 0.28, plinthH + h * 0.27, zf + 0.002);
        brace.rotation.z = side * 0.62;
        g.add(brace);
      }
      // Gable king post + collar beam.
      const king = new THREE.Mesh(rbox(0.014, gh * 0.8, 0.014, 0.004, 1), trimMat);
      king.position.set(0, topY + gh * 0.5, zf);
      g.add(king);

      // Chimney.
      const chimney = new THREE.Mesh(rbox(0.055, 0.16, 0.055, 0.012, 2), stoneMat);
      chimney.position.set(w * 0.25, topY + gh * 0.55, -d * 0.14);
      g.add(chimney);
      const cap = new THREE.Mesh(rbox(0.068, 0.02, 0.068, 0.008, 1), roofMat);
      cap.position.set(w * 0.25, topY + gh * 0.55 + 0.085, -d * 0.14);
      g.add(cap);
      const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), snowPlain);
      capSnow.scale.set(1.15, 0.45, 1.15);
      capSnow.position.set(w * 0.25, topY + gh * 0.55 + 0.103, -d * 0.14);
      g.add(capSnow);

      // Windows: warm panes, dark frames, muntins, shutters and snowy sills.
      const rows = h > 0.225 ? 2 : 1;
      const winW = w > 0.3 ? 0.052 : 0.05;
      const winH = 0.064;
      const lowerY = plinthH + (rows === 2 ? h * 0.29 : h * 0.56);
      const upperY = plinthH + h * 0.76;
      const zWin = d * 0.5 + 0.012;
      for (let r = 0; r < rows; r++) {
        const wy = rows === 2 ? (r === 0 ? lowerY : upperY) : h * 0.58 + plinthH;
        for (let c = 0; c < cols; c++) {
          const wx = (c - (cols - 1) / 2) * (w * 0.62);
          if (r === 0 && Math.abs(wx) < w * 0.13 && cols > 1) continue; // leave room for the door
          if (r === 0 && cols === 1) continue;
          const frame = new THREE.Mesh(rbox(winW + 0.024, winH + 0.024, 0.012, 0.006, 2), trimMat);
          frame.position.set(wx, wy, zWin);
          g.add(frame);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), windowMat);
          pane.position.set(wx, wy, zWin + 0.0075);
          g.add(pane);
          const mv = new THREE.Mesh(rbox(0.006, winH, 0.006, 0.002, 1), trimMat);
          mv.position.set(wx, wy, zWin + 0.012);
          g.add(mv);
          const mh = new THREE.Mesh(rbox(winW, 0.006, 0.006, 0.002, 1), trimMat);
          mh.position.set(wx, wy, zWin + 0.012);
          g.add(mh);
          if (shutters) {
            for (const side of [-1, 1]) {
              const shutter = new THREE.Mesh(rbox(0.02, winH + 0.018, 0.008, 0.003, 1), shutters);
              shutter.position.set(wx + side * (winW * 0.5 + 0.024), wy, zWin + 0.002);
              shutter.rotation.y = side * 0.22;
              g.add(shutter);
            }
          }
          const sill = new THREE.Mesh(rbox(winW + 0.04, 0.013, 0.028, 0.005, 1), trimMat);
          sill.position.set(wx, wy - winH * 0.5 - 0.016, zWin + 0.008);
          g.add(sill);
          const sillSnow = new THREE.Mesh(new THREE.SphereGeometry(winW * 0.58, 8, 5), snowPlain);
          sillSnow.scale.set(1.0, 0.3, 0.42);
          sillSnow.position.set(wx, wy - winH * 0.5 - 0.006, zWin + 0.02);
          g.add(sillSnow);
        }
      }

      // Door, wreath and stone step.
      const doorX = cols > 1 ? 0 : w * 0.26;
      const door = new THREE.Mesh(rbox(0.078, 0.13, 0.016, 0.012, 2), doorWood);
      door.position.set(doorX, plinthH + 0.066, d * 0.5 + 0.006);
      g.add(door);
      const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.016, 12, 1, false, 0, Math.PI), doorWood);
      doorArch.rotation.x = Math.PI / 2;
      doorArch.rotation.z = 0;
      doorArch.position.set(doorX, plinthH + 0.131, d * 0.5 + 0.006);
      g.add(doorArch);
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.008, 6, 14), wreathGreen);
      wreath.position.set(doorX, plinthH + 0.092, d * 0.5 + 0.018);
      g.add(wreath);
      const bow = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), berryMat);
      bow.position.set(doorX, plinthH + 0.071, d * 0.5 + 0.021);
      g.add(bow);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), brassMat);
      knob.position.set(doorX + 0.024, plinthH + 0.064, d * 0.5 + 0.019);
      g.add(knob);
      const step = new THREE.Mesh(rbox(0.11, 0.025, 0.05, 0.008, 1), stoneMat);
      step.position.set(doorX, 0.01, d * 0.5 + 0.035);
      g.add(step);

      if (clock) {
        const towerW = 0.1;
        const towerH = 0.15;
        const ty = topY + gh * 0.5;
        const tower = new THREE.Mesh(rbox(towerW, towerH, 0.085, 0.012, 2), wallCream);
        tower.position.set(0, ty, -d * 0.08);
        g.add(tower);
        const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.86, 0.09, 4), roofGreen);
        towerRoof.rotation.y = Math.PI / 4;
        towerRoof.position.set(0, ty + towerH * 0.5 + 0.045, -d * 0.08);
        g.add(towerRoof);
        const towerSnow = new THREE.Mesh(new THREE.ConeGeometry(towerW * 0.82, 0.04, 4), snowPlain);
        towerSnow.rotation.y = Math.PI / 4;
        towerSnow.position.set(0, ty + towerH * 0.5 + 0.075, -d * 0.08);
        g.add(towerSnow);
        const faceZ = -d * 0.08 + 0.085 * 0.5 + 0.005;
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.032, 20), std(0xf2e2b8, { roughness: 0.5, emissive: 0x4a3416, emissiveIntensity: 0.4 }));
        face.position.set(0, ty + 0.016, faceZ);
        g.add(face);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 20), goldMat);
        rim.position.set(0, ty + 0.016, faceZ + 0.002);
        g.add(rim);
        const handH = new THREE.Mesh(rbox(0.0045, 0.021, 0.004, 0.001, 1), trimMat);
        handH.position.set(0.006, ty + 0.024, faceZ + 0.004);
        handH.rotation.z = -0.55;
        g.add(handH);
        const handM = new THREE.Mesh(rbox(0.004, 0.027, 0.004, 0.001, 1), trimMat);
        handM.position.set(-0.004, ty + 0.027, faceZ + 0.004);
        handM.rotation.z = 0.5;
        g.add(handM);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), goldMat);
        finial.position.set(0, ty + towerH * 0.5 + 0.1, -d * 0.08);
        g.add(finial);
      }

      // Snow drift at the foot of the wall.
      const drift = new THREE.Mesh(new THREE.SphereGeometry(w * 0.32, 10, 6), snowPlain);
      drift.scale.set(1.25, 0.28, 0.42);
      drift.position.set(-w * 0.18, 0.008, d * 0.5 + 0.02);
      g.add(drift);

      // Soft warm halo in front of the lit windows (packed into one glow draw).
      g.updateMatrixWorld(true);
      const haloWorld = g.localToWorld(new THREE.Vector3(0, h * 0.55, d * 0.5 + 0.15));
      addHalo(haloWorld.x, haloWorld.y, haloWorld.z, 1.0, 0.64, 0.32);
      return g;
    }

    // The town hall stands free in the centre-back of the square.
    addBuilding({
      x: -0.06, z: -0.30, rotY: 0.04, w: 0.50, h: 0.34, d: 0.25,
      wallMat: wallCream, roofMat: roofDark, shutters: shutGreen, cols: 3, clock: true, scale: 1.45
    });

    /* ---------------- Curved buildings fitted flush to the glass ---------------- */

    // A curved building follows the inside of the glass sphere. `angle` is the
    // polar direction from +z toward +x, `arc` is its angular width and `depth`
    // is its radial thickness. The back wall sits 4 mm inside the glass at every
    // height, so there is no gap behind it and it never pokes outside.
    function addCurvedBuilding({ angle, arc, depth, h, gh, wallMat, roofMat, shutters, cols = 3, chimney: withChimney = false }) {
      const g = new THREE.Group();
      const centreR = 0.9;
      const baseY = groundAt(Math.sin(angle) * centreR, Math.cos(angle) * centreR) - 0.014;
      g.position.set(0, baseY, 0);
      g.rotation.y = angle;
      group.add(g);

      const halfArc = arc * 0.5;
      const R_SAFE = 1.13;
      const rGlass = (y) => Math.sqrt(Math.max(0.05, R_SAFE * R_SAFE - Math.pow(baseY + y, 2)));
      const rBack = (y) => rGlass(y) + 0.004;
      const rFront = (y) => rBack(y) - depth;
      const segs = mobile ? 12 : 20;
      const rows = mobile ? 3 : 5;
      const yTop = h + gh;

      function stripGeometry({ nCols, rowCount, point, flip = false, uvU = 1, uvV = 1 }) {
        const pos = [];
        const uv = [];
        const idx = [];
        const rc = rowCount + 1;
        for (let j = 0; j <= nCols; j++) {
          for (let k = 0; k <= rowCount; k++) {
            const p = point(j / nCols, k / rowCount);
            pos.push(p[0], p[1], p[2]);
            uv.push((j / nCols) * uvU, (k / rowCount) * uvV);
          }
        }
        for (let j = 0; j < nCols; j++) {
          for (let k = 0; k < rowCount; k++) {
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

      // Arc point: u across the arc, r radius from the globe axis, y height.
      const arcPoint = (u, r, y) => {
        const a = -halfArc + u * halfArc * 2;
        return [Math.sin(a) * r, y, Math.cos(a) * r];
      };

      // Front wall (faces the square) and back wall (against the glass).
      const frontWall = new THREE.Mesh(
        stripGeometry({
          nCols: segs,
          rowCount: rows,
          point: (u, v) => {
            const y = 0.02 + v * (h - 0.02);
            return arcPoint(u, rFront(y), y);
          },
          flip: true,
          uvU: arc * 0.9,
          uvV: h * 2.4
        }),
        wallMat
      );
      g.add(frontWall);
      const backWall = new THREE.Mesh(
        stripGeometry({
          nCols: segs,
          rowCount: rows,
          point: (u, v) => {
            const y = 0.02 + v * (h - 0.02);
            return arcPoint(u, rBack(y), y);
          },
          flip: false,
          uvU: arc * 0.9,
          uvV: h * 2.4
        }),
        wallMat
      );
      g.add(backWall);

      // Curved stone plinth band and timber bands on the front face.
      g.add(new THREE.Mesh(
        stripGeometry({
          nCols: segs,
          rowCount: 1,
          point: (u, v) => {
            const y = v * 0.07;
            return arcPoint(u, rFront(0.02 + y) - 0.012, y);
          },
          flip: true
        }),
        stoneMat
      ));
      for (const by of [0.09, h * 0.52, h - 0.016]) {
        g.add(new THREE.Mesh(
          stripGeometry({
            nCols: segs,
            rowCount: 1,
            point: (u, v) => arcPoint(u, rFront(by + v * 0.018) - 0.014, by + v * 0.018),
            flip: true
          }),
          trimMat
        ));
      }
      // Vertical timber posts on the front face.
      for (const u of [0.03, 0.265, 0.5, 0.735, 0.97]) {
        const a = -halfArc + u * halfArc * 2;
        const yMid = h * 0.5 + 0.03;
        const rr = rFront(yMid) - 0.016;
        const post = new THREE.Mesh(rbox(0.018, h - 0.07, 0.02, 0.006, 1), trimMat);
        post.position.set(Math.sin(a) * rr, yMid, Math.cos(a) * rr);
        post.rotation.y = a;
        g.add(post);
      }

      // Roof: two curved slopes meeting at a ridge arc, with thick snow on top.
      const eaveF = { r: rFront(h) - 0.02, y: h + 0.004 };
      const eaveB = { r: rBack(h) + 0.02, y: h + 0.004 };
      const ridge = { r: rBack(yTop) - depth * 0.5, y: yTop };
      const slope = (from, to, flip) => stripGeometry({
        nCols: segs,
        rowCount: 3,
        point: (u, v) => arcPoint(u, from.r + (to.r - from.r) * v, from.y + (to.y - from.y) * v),
        flip
      });
      g.add(new THREE.Mesh(slope(eaveF, ridge, true), roofMat));
      g.add(new THREE.Mesh(slope(eaveB, ridge, false), roofMat));
      g.add(new THREE.Mesh(slope({ r: eaveF.r - 0.005, y: eaveF.y + 0.028 }, { r: ridge.r, y: ridge.y + 0.034 }, true), snowPlain));
      g.add(new THREE.Mesh(slope({ r: eaveB.r + 0.005, y: eaveB.y + 0.028 }, { r: ridge.r, y: ridge.y + 0.034 }, false), snowPlain));
      // Snow roll along the ridge.
      const ridgePts = [];
      for (let i = 0; i <= 8; i++) {
        const a = -halfArc + (i / 8) * halfArc * 2;
        ridgePts.push(new THREE.Vector3(Math.sin(a) * ridge.r, ridge.y + 0.04, Math.cos(a) * ridge.r));
      }
      g.add(tubeAlong(ridgePts, mobile ? 0.024 : 0.028, snowPlain, mobile ? 10 : 16, 6));

      // End caps (gable ends at both sides of the arc).
      const capPts = [
        [rFront(0.02), 0.02], [rBack(0.02), 0.02], [rBack(h), h], [ridge.r, ridge.y], [rFront(h), h]
      ];
      for (const side of [-1, 1]) {
        const a = side * halfArc;
        const pos = [];
        const uv = [];
        for (const [pr, py] of capPts) {
          pos.push(Math.sin(a) * pr, py, Math.cos(a) * pr);
          uv.push(pr * 2, py * 2);
        }
        const idx = side < 0 ? [0, 1, 2, 0, 2, 3, 0, 3, 4] : [0, 2, 1, 0, 3, 2, 0, 4, 3];
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        g.add(new THREE.Mesh(geo, wallMat));
      }

      // Windows, frames, muntins, shutters, snowy sills.
      const winW = 0.055;
      const winH = 0.072;
      const rowYs = [h * 0.33, h * 0.74];
      for (let r = 0; r < rowYs.length; r++) {
        const wy = rowYs[r];
        for (let c = 0; c < cols; c++) {
          const u = (c + 0.5) / cols;
          const a = -halfArc + u * halfArc * 2;
          if (r === 0 && Math.abs(u - 0.5) < 0.5 / cols) continue; // leave room for the door
          const rr = rFront(wy);
          const frame = new THREE.Mesh(rbox(winW + 0.024, winH + 0.024, 0.014, 0.006, 2), trimMat);
          frame.position.set(Math.sin(a) * (rr - 0.008), wy, Math.cos(a) * (rr - 0.008));
          frame.rotation.y = a;
          g.add(frame);
          const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), windowMat);
          pane.position.set(Math.sin(a) * (rr - 0.016), wy, Math.cos(a) * (rr - 0.016));
          pane.rotation.y = a + Math.PI;
          g.add(pane);
          const mv = new THREE.Mesh(rbox(0.006, winH, 0.006, 0.002, 1), trimMat);
          mv.position.set(Math.sin(a) * (rr - 0.022), wy, Math.cos(a) * (rr - 0.022));
          mv.rotation.y = a;
          g.add(mv);
          const mh = new THREE.Mesh(rbox(winW, 0.006, 0.006, 0.002, 1), trimMat);
          mh.position.copy(mv.position);
          mh.rotation.y = a;
          g.add(mh);
          if (shutters) {
            for (const side of [-1, 1]) {
              const sa = a + side * ((winW * 0.5 + 0.022) / Math.max(0.1, rr));
              const shutter = new THREE.Mesh(rbox(0.02, winH + 0.018, 0.008, 0.003, 1), shutters);
              shutter.position.set(Math.sin(sa) * (rr - 0.008), wy, Math.cos(sa) * (rr - 0.008));
              shutter.rotation.y = sa + side * 0.2;
              g.add(shutter);
            }
          }
          const sill = new THREE.Mesh(rbox(winW + 0.04, 0.014, 0.03, 0.005, 1), trimMat);
          sill.position.set(Math.sin(a) * (rr - 0.02), wy - winH * 0.5 - 0.016, Math.cos(a) * (rr - 0.02));
          sill.rotation.y = a;
          g.add(sill);
          const sillSnow = new THREE.Mesh(new THREE.SphereGeometry(winW * 0.58, 8, 5), snowPlain);
          sillSnow.scale.set(1.0, 0.3, 0.42);
          sillSnow.position.set(Math.sin(a) * (rr - 0.034), wy - winH * 0.5 - 0.006, Math.cos(a) * (rr - 0.034));
          sillSnow.rotation.y = a;
          g.add(sillSnow);
        }
      }

      // Door with arch, wreath, knob and stone step at the centre of the arc.
      const doorR = rFront(0.1) - 0.012;
      const door = new THREE.Mesh(rbox(0.09, 0.15, 0.016, 0.012, 2), doorWood);
      door.position.set(0, 0.098, doorR);
      g.add(door);
      const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 12, 1, false, 0, Math.PI), doorWood);
      doorArch.rotation.x = Math.PI / 2;
      doorArch.position.set(0, 0.173, doorR);
      g.add(doorArch);
      const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.008, 6, 14), wreathGreen);
      wreath.position.set(0, 0.12, doorR - 0.012);
      g.add(wreath);
      const doorBow = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), berryMat);
      doorBow.position.set(0, 0.1, doorR - 0.016);
      g.add(doorBow);
      const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), brassMat);
      doorKnob.position.set(0.027, 0.09, doorR - 0.014);
      g.add(doorKnob);
      const step = new THREE.Mesh(rbox(0.13, 0.028, 0.06, 0.008, 1), stoneMat);
      step.position.set(0, 0.012, rFront(0.02) - 0.052);
      g.add(step);
      const stepSnow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 5), snowPlain);
      stepSnow.scale.set(1.5, 0.24, 0.6);
      stepSnow.position.set(0.06, 0.034, rFront(0.02) - 0.05);
      g.add(stepSnow);

      // Chimney with cap and snow on the larger curved building.
      let chimneyWorld = null;
      if (withChimney) {
        const ca = 0.12;
        const cr = ridge.r - 0.03;
        const chimney = new THREE.Mesh(rbox(0.07, 0.2, 0.07, 0.014, 2), stoneMat);
        chimney.position.set(Math.sin(ca) * cr, yTop + 0.115, Math.cos(ca) * cr);
        chimney.rotation.y = ca;
        g.add(chimney);
        const cap = new THREE.Mesh(rbox(0.084, 0.022, 0.084, 0.008, 1), roofMat);
        cap.position.copy(chimney.position);
        cap.position.y += 0.105;
        cap.rotation.y = ca;
        g.add(cap);
        const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 6), snowPlain);
        capSnow.scale.set(1.15, 0.45, 1.15);
        capSnow.position.copy(cap.position);
        capSnow.position.y += 0.02;
        g.add(capSnow);
        chimneyWorld = new THREE.Vector3(Math.sin(ca) * cr, yTop + 0.25, Math.cos(ca) * cr);
      }

      // Soft warm halo in front of the lit windows (packed into one glow draw).
      g.updateMatrixWorld(true);
      const haloWorld = g.localToWorld(new THREE.Vector3(0, h * 0.55, rFront(h * 0.55) - 0.22));
      addHalo(haloWorld.x, haloWorld.y, haloWorld.z, 1.0, 0.64, 0.32);
      const peak = g.localToWorld(new THREE.Vector3(0, ridge.y + 0.06, ridge.r));
      const chimneyOut = chimneyWorld ? g.localToWorld(chimneyWorld) : null;
      return { group: g, peak, chimney: chimneyOut };
    }

    const curvedA = addCurvedBuilding({
      angle: 2.30, arc: 0.56, depth: 0.20, h: 0.33, gh: 0.14,
      wallMat: wallOchre, roofMat: roofGreen, shutters: shutRed, cols: 3, chimney: true
    });
    const curvedB = addCurvedBuilding({
      angle: 1.50, arc: 0.50, depth: 0.19, h: 0.29, gh: 0.12,
      wallMat: wallBrick, roofMat: roofDark, shutters: shutGreen, cols: 2
    });

    /* ---------------- Market stalls ---------------- */

    const canopyRed = std(0xffffff, { map: stripeTexture('#b2322c', '#f1e3c8'), roughness: 0.82, envMapIntensity: 0.35 });
    const canopyGreen = std(0xffffff, { map: stripeTexture('#2d684b', '#f1e3c8'), roughness: 0.82, envMapIntensity: 0.35 });
    const goodsMats = [
      std(0xc0392b, { roughness: 0.6 }),
      std(0xe0b04a, { roughness: 0.55, metalness: 0.2 }),
      std(0x2f6b4c, { roughness: 0.65 }),
      std(0xc98a52, { roughness: 0.8 }),
      std(0xf0e2c6, { roughness: 0.8 })
    ];

    function addStall({ x, z, rotY, canopyMat, seed = 1, scale = 1.24 }) {
      const g = new THREE.Group();
      g.position.set(x, groundAt(x, z) - 0.012, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);
      group.add(g);
      const srnd = mulberry32(4200 + seed * 91);

      // Counter, cloth, posts.
      const counter = new THREE.Mesh(rbox(0.21, 0.072, 0.11, 0.012, 2), woodMat);
      counter.position.y = 0.062;
      counter.castShadow = false;
      g.add(counter);
      const cloth = new THREE.Mesh(rbox(0.205, 0.062, 0.01, 0.004, 1), canopyMat);
      cloth.position.set(0, 0.055, 0.057);
      g.add(cloth);
      for (const px of [-0.092, 0.092]) {
        for (const pz of [-0.042, 0.042]) {
          const post = new THREE.Mesh(rbox(0.014, 0.19, 0.014, 0.004, 1), trimMat);
          post.position.set(px, 0.155, pz);
          g.add(post);
        }
      }
      // Pitched striped canopy with snow.
      const angle = 0.52;
      for (const side of [-1, 1]) {
        const canopy = new THREE.Mesh(rbox(0.14, 0.016, 0.15, 0.008, 2), canopyMat);
        canopy.position.set(side * 0.052, 0.262, 0);
        canopy.rotation.z = -side * angle;
        g.add(canopy);
        const snow = new THREE.Mesh(rbox(0.132, 0.026, 0.155, 0.012, 2), snowPlain);
        snow.position.set(side * 0.052, 0.279, 0);
        snow.rotation.z = -side * angle;
        g.add(snow);
      }
      const ridgeSnow = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), snowPlain);
      ridgeSnow.scale.set(1.0, 0.6, 2.9);
      ridgeSnow.position.set(0, 0.322, 0);
      g.add(ridgeSnow);

      // Little hanging warm bulbs under the canopy.
      for (let i = 0; i < 4; i++) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), fairyMat);
        bulb.position.set(-0.066 + i * 0.044, 0.222 - (i % 2) * 0.008, 0.068);
        g.add(bulb);
      }

      // Wares on the counter: boxes, ornaments, gingerbread and mugs.
      for (let i = 0; i < 5; i++) {
        const bx = -0.072 + i * 0.036;
        const kind = Math.floor(srnd() * 4);
        const mat = goodsMats[Math.floor(srnd() * goodsMats.length)];
        if (kind === 0) {
          const box = new THREE.Mesh(rbox(0.028, 0.026, 0.028, 0.004, 1), mat);
          box.position.set(bx, 0.112, 0.016 + srnd() * 0.014);
          box.rotation.y = srnd() * 0.8;
          g.add(box);
          const ribbon = new THREE.Mesh(rbox(0.03, 0.028, 0.006, 0.002, 1), goodsMats[4]);
          ribbon.position.copy(box.position);
          ribbon.rotation.y = box.rotation.y;
          g.add(ribbon);
        } else if (kind === 1) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat);
          orb.position.set(bx, 0.113, 0.03);
          g.add(orb);
          const loop = new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0018, 4, 8), goldMat);
          loop.position.set(bx, 0.13, 0.03);
          g.add(loop);
        } else if (kind === 2) {
          const man = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), goodsMats[3]);
          man.scale.set(0.9, 1.15, 0.55);
          man.position.set(bx, 0.11, 0.04);
          g.add(man);
        } else {
          const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.01, 0.026, 8), goodsMats[4]);
          mug.position.set(bx, 0.112, 0.022);
          g.add(mug);
          const drink = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 8), goodsMats[3]);
          drink.position.set(bx, 0.125, 0.022);
          g.add(drink);
        }
      }
      g.updateMatrixWorld(true);
      const haloWorld = g.localToWorld(new THREE.Vector3(0, 0.18, 0.09));
      addHalo(haloWorld.x, haloWorld.y, haloWorld.z, 1.0, 0.6, 0.28);
      return g;
    }
    addStall({ x: -0.64, z: 0.30, rotY: 0.52, canopyMat: canopyRed, seed: 1, scale: 1.38 });

    if (glowTexture && haloPositions.length) {
      const haloGeo = new THREE.BufferGeometry();
      haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(haloPositions, 3));
      haloGeo.setAttribute('color', new THREE.Float32BufferAttribute(haloColors, 3));
      const haloPoints = new THREE.Points(haloGeo, new THREE.PointsMaterial({
        size: mobile ? 0.62 : 0.7,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      }));
      haloPoints.frustumCulled = false;
      haloPoints.renderOrder = 7;
      group.add(haloPoints);
    }

    /* ---------------- Decorated Christmas tree and small pines ---------------- */

    const TREE = { x: -0.70, z: -0.06, height: 0.92, radius: 0.26 };
    const treeX = TREE.x;
    const treeZ = TREE.z;
    const treeBase = groundAt(treeX, treeZ) - 0.015;
    const tree = createDetailedPine({
      height: TREE.height, radius: TREE.radius, tiers: mobile ? 5 : 6,
      needleMat: boughA, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 4, x: treeX, y: treeBase, z: treeZ
    });
    group.add(tree);

    const ornamentGeo = new THREE.SphereGeometry(0.013, 8, 6);
    const ornamentCols = [new THREE.Color().setRGB(3.2, 0.75, 0.4), new THREE.Color().setRGB(3.2, 2.0, 0.7), new THREE.Color().setRGB(0.65, 1.5, 2.6), new THREE.Color().setRGB(3.2, 0.9, 0.6)];
    const ornamentCount = mobile ? 20 : 30;
    const ornaments = new THREE.InstancedMesh(ornamentGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), ornamentCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < ornamentCount; i++) {
      const t = (i + 0.5) / ornamentCount;
      const ty = treeBase + 0.17 + t * 0.68;
      const rr = 0.235 * (1 - t * 0.8);
      const a = i * 2.399 + 0.4;
      dummy.position.set(treeX + Math.cos(a) * rr, ty, treeZ + Math.sin(a) * rr);
      const s = 0.8 + (i % 3) * 0.16;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      ornaments.setMatrixAt(i, dummy.matrix);
      ornaments.setColorAt(i, ornamentCols[i % ornamentCols.length]);
    }
    ornaments.instanceMatrix.needsUpdate = true;
    if (ornaments.instanceColor) ornaments.instanceColor.needsUpdate = true;
    group.add(ornaments);

    // Glowing star on top of the tree.
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + Math.PI / 2;
      const rr = i % 2 ? 0.014 : 0.034;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) starShape.moveTo(px, py); else starShape.lineTo(px, py);
    }
    starShape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 1, steps: 1 });
    starGeo.translate(0, 0, -0.004);
    const star = new THREE.Mesh(starGeo, glowMat(3.1, 2.3, 1.0));
    star.position.set(treeX, treeBase + TREE.height * 1.06, treeZ);
    group.add(star);
    if (glowTexture) {
      const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffd27a, transparent: true, opacity: 0.34,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      starGlow.position.copy(star.position);
      starGlow.scale.set(0.34, 0.34, 1);
      group.add(starGlow);
    }

    /* ---------------- String lights overhead ---------------- */

    const cableMat = std(0x1d1512, { roughness: 0.9 });
    // Hall tower finial: chimney/roof geometry is authored at local scale 1.45.
    const townHallPeak = new THREE.Vector3(-0.06, groundAt(-0.06, -0.30) - 0.03 + 0.665 * 1.45, -0.30 - 0.02 * 1.45);
    const treeTop = new THREE.Vector3(treeX, treeBase + TREE.height * 0.98, treeZ);
    const Apeak = curvedA.peak;
    const Bpeak = curvedB.peak;
    const stallPeak = new THREE.Vector3(-0.64, groundAt(-0.64, 0.30) + 0.43, 0.30);
    const cables = [
      [townHallPeak, treeTop, 0.055],
      [townHallPeak, Apeak, 0.06],
      [Apeak, Bpeak, 0.045],
      [treeTop, stallPeak, 0.05],
      [Bpeak, new THREE.Vector3(0.47, groundAt(0.48, 0.26) + 0.3, 0.2), 0.04]
    ];
    const bulbPositions = [];
    const bulbColors = [];
    const glowPositions = [];
    const glowColors = [];
    const warm = [3.2, 1.95, 0.82];
    const palette = [
      [warm, 0.62],
      [[3.4, 0.72, 0.36], 0.16],
      [[0.7, 2.3, 1.2], 0.11],
      [[0.7, 1.5, 3.0], 0.11]
    ];
    const pickBulbColor = (r) => {
      let acc = 0;
      for (const [col, w] of palette) {
        acc += w;
        if (r <= acc) return col;
      }
      return warm;
    };
    for (const [a, b, sag] of cables) {
      group.add(tubeAlong([a, cablePoint(a, b, 0.5, sag), b], 0.0032, cableMat, mobile ? 12 : 18, 4));
      const len = a.distanceTo(b);
      const n = Math.max(5, Math.round(len / 0.055));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const p = cablePoint(a, b, t, sag);
        bulbPositions.push(p.x, p.y - 0.014, p.z);
        glowPositions.push(p.x, p.y - 0.014, p.z);
        const c = pickBulbColor(rnd());
        bulbColors.push(c[0], c[1], c[2]);
        glowColors.push(c[0] * 0.5, c[1] * 0.5, c[2] * 0.5);
      }
    }
    const bulbGeo = new THREE.BufferGeometry();
    bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbPositions, 3));
    bulbGeo.setAttribute('color', new THREE.Float32BufferAttribute(bulbColors, 3));
    const bulbMat = new THREE.PointsMaterial({
      size: mobile ? 0.085 : 0.09,
      map: mats?.textures?.snow || null,
      vertexColors: true,
      transparent: true,
      alphaTest: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false
    });
    const bulbs = new THREE.Points(bulbGeo, bulbMat);
    bulbs.frustumCulled = false;
    bulbs.renderOrder = 8;
    group.add(bulbs);

    if (glowTexture) {
      const glowGeo = new THREE.BufferGeometry();
      glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowPositions, 3));
      glowGeo.setAttribute('color', new THREE.Float32BufferAttribute(glowColors, 3));
      const glowMatPts = new THREE.PointsMaterial({
        size: mobile ? 0.34 : 0.38,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        toneMapped: false
      });
      const glowPoints = new THREE.Points(glowGeo, glowMatPts);
      glowPoints.frustumCulled = false;
      glowPoints.renderOrder = 7;
      group.add(glowPoints);
    }

    /* ---------------- Snowmen in coats, scarves and hats ---------------- */

    const snowmanCoats = [std(0x7d2a2c, { roughness: 0.86 }), std(0x28523f, { roughness: 0.86 }), std(0x304b6b, { roughness: 0.86 })];
    const snowmanScarves = [std(0xd9c7a2, { roughness: 0.94 }), std(0xb6322c, { roughness: 0.9 }), std(0xd0a046, { roughness: 0.9 })];
    const coalMat = std(0x18120f, { roughness: 0.6 });
    const carrotMat = std(0xe07a30, { roughness: 0.55 });
    const twigBrown = std(0x4c3322, { roughness: 0.92 });
    const snowmanHatMats = [std(0x2a2320, { roughness: 0.8 }), std(0x6d2228, { roughness: 0.88 }), std(0x2d3b4d, { roughness: 0.84 })];

    function addSnowman({ x, z, rotY, scale = 1, coatIdx = 0, scarfIdx = 0, hatStyle = 'top', seed = 1 }) {
      const g = new THREE.Group();
      g.position.set(x, groundAt(x, z) - 0.004, z);
      g.rotation.y = rotY;
      g.scale.setScalar(scale);
      group.add(g);
      const coat = snowmanCoats[coatIdx];
      const scarf = snowmanScarves[scarfIdx];
      const hatMat = snowmanHatMats[seed % snowmanHatMats.length];

      // Rounded snow body with snow "legs" peeking beneath the coat.
      for (const lx of [-0.032, 0.032]) {
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), snowPlain);
        leg.scale.set(0.86, 0.9, 0.94);
        leg.position.set(lx, 0.042, 0);
        g.add(leg);
      }
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.075, mobile ? 10 : 14, mobile ? 8 : 10), snowPlain);
      belly.scale.set(1.04, 0.95, 0.94);
      belly.position.y = 0.105;
      g.add(belly);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, mobile ? 10 : 14, mobile ? 8 : 10), snowPlain);
      head.position.y = 0.222;
      g.add(head);

      // Coat wrapped around the middle, open at the collar, with sleeves, belt, buttons.
      const coatBody = new THREE.Mesh(new THREE.SphereGeometry(0.079, mobile ? 10 : 14, mobile ? 8 : 10), coat);
      coatBody.scale.set(1.05, 0.94, 0.93);
      coatBody.position.y = 0.168;
      g.add(coatBody);
      const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.086, 0.055, 12, 1, true), coat);
      coatSkirt.position.y = 0.086;
      g.add(coatSkirt);
      // Lapels and buttons.
      for (const s of [-1, 1]) {
        const lapel = new THREE.Mesh(rbox(0.024, 0.055, 0.01, 0.004, 1), coat);
        lapel.position.set(s * 0.02, 0.192, 0.07);
        lapel.rotation.z = s * 0.28;
        lapel.rotation.x = -0.2;
        g.add(lapel);
      }
      for (let i = 0; i < 3; i++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 6, 5), i === 1 ? goldMat : coalMat);
        btn.position.set(0, 0.172 - i * 0.03, 0.077 - i * 0.006);
        g.add(btn);
      }
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.008, 5, 16), trimMat);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.03, 0.92, 1);
      belt.position.y = 0.128;
      g.add(belt);

      // Sleeves and twig hands.
      for (const s of [-1, 1]) {
        const sh = new THREE.Vector3(s * 0.066, 0.198, 0);
        const el = new THREE.Vector3(s * 0.112, 0.168, 0.012);
        const hand = new THREE.Vector3(s * 0.148, 0.198, 0.026);
        g.add(limb(sh, el, 0.025, coat, 7, 0.022));
        g.add(limb(el, hand, 0.02, coat, 7, 0.017));
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), snowPlain);
        cap.position.copy(hand);
        cap.scale.set(0.8, 0.8, 0.8);
        g.add(cap);
        for (let f = 0; f < 3; f++) {
          const tip = hand.clone().add(new THREE.Vector3(s * (0.022 + f * 0.008), 0.008 + f * 0.008, (f - 1) * 0.014));
          g.add(limb(hand, tip, 0.0045, twigBrown, 4, 0.0025));
        }
      }

      // Scarf, tail and fringe.
      const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.017, 6, 18), scarf);
      scarfRing.rotation.x = Math.PI / 2;
      scarfRing.position.y = 0.202;
      g.add(scarfRing);
      const scarfTail = new THREE.Mesh(rbox(0.032, 0.085, 0.018, 0.007, 1), scarf);
      scarfTail.position.set(0.03, 0.15, 0.058);
      scarfTail.rotation.set(-0.12, 0.2, 0.15);
      g.add(scarfTail);

      // Face: coal eyes, carrot nose, smile and rosy cheeks.
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 6, 5), coalMat);
        eye.position.set(s * 0.017, 0.235, 0.044);
        g.add(eye);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), std(0xdf9384, { roughness: 0.85 }));
        cheek.scale.set(1, 0.7, 0.35);
        cheek.position.set(s * 0.027, 0.218, 0.04);
        g.add(cheek);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.05, 8), carrotMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 0.228, 0.066);
      g.add(nose);
      for (let i = 0; i < 4; i++) {
        const a = -0.55 + i * 0.37;
        const coal = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 5, 4), coalMat);
        coal.position.set(Math.sin(a) * 0.024, 0.205 - Math.abs(a) * 0.004, 0.044 - Math.abs(a) * 0.004);
        g.add(coal);
      }

      // Hat.
      if (hatStyle === 'top') {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), hatMat);
        brim.position.y = 0.266;
        g.add(brim);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.037, 0.072, 14), hatMat);
        crown.position.y = 0.304;
        g.add(crown);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.038, 0.016, 14, 1, true), scarf);
        band.position.y = 0.277;
        g.add(band);
        const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 5), snowPlain);
        snowCap.scale.set(1, 0.25, 1);
        snowCap.position.y = 0.34;
        g.add(snowCap);
      } else if (hatStyle === 'beanie') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8, 0, TAU, 0, Math.PI * 0.58), hatMat);
        dome.position.y = 0.25;
        g.add(dome);
        const brim = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.013, 6, 16), scarf);
        brim.rotation.x = Math.PI / 2;
        brim.position.y = 0.252;
        g.add(brim);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), scarf);
        pom.position.y = 0.306;
        g.add(pom);
      } else {
        // Upside-down bucket hat.
        const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.06, 14, 1, true), hatMat);
        bucket.position.y = 0.285;
        g.add(bucket);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.008, 14), hatMat);
        lid.position.y = 0.317;
        g.add(lid);
        const handle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.005, 5, 14, Math.PI), ironMat);
        handle.position.y = 0.26;
        g.add(handle);
        const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 5), snowPlain);
        snowCap.scale.set(1, 0.26, 1);
        snowCap.position.y = 0.324;
        g.add(snowCap);
      }
      return g;
    }

    addSnowman({ x: -0.24, z: 0.68, rotY: 0.10, scale: 1.55, coatIdx: 0, scarfIdx: 0, hatStyle: 'top', seed: 0 });
    addSnowman({ x: 0.36, z: 0.70, rotY: -0.22, scale: 1.1, coatIdx: 2, scarfIdx: 2, hatStyle: 'bucket', seed: 1 });

    /* ---------------- Small band playing in rhythm ---------------- */

    const stageX = 0.48;
    const stageZ = 0.26;
    const stageY = groundAt(stageX, stageZ) - 0.01;
    const stage = new THREE.Group();
    stage.position.set(stageX, stageY, stageZ);
    stage.rotation.y = -0.62;
    stage.scale.setScalar(1.22);
    group.add(stage);
    const platform = new THREE.Mesh(rbox(0.32, 0.036, 0.19, 0.012, 2), woodMat);
    platform.position.y = 0.018;
    stage.add(platform);
    const apron = new THREE.Mesh(rbox(0.31, 0.055, 0.012, 0.006, 1), canopyGreen);
    apron.position.set(0, 0.03, 0.097);
    stage.add(apron);
    const stageTop = 0.036;

    const skinMats = [std(0xe0b08a, { roughness: 0.75 }), std(0xc78f68, { roughness: 0.75 }), std(0xeac3a0, { roughness: 0.75 }), std(0x9a6a4b, { roughness: 0.75 })];
    const musicianCoats = [std(0x5b2c3a, { roughness: 0.85 }), std(0x2e4a3d, { roughness: 0.85 }), std(0x3a4e6b, { roughness: 0.85 }), std(0x7a4a25, { roughness: 0.85 })];
    const musicianHats = [std(0x232020, { roughness: 0.82 }), std(0x813036, { roughness: 0.86 }), std(0x2d4a3c, { roughness: 0.86 }), std(0x3c2c4b, { roughness: 0.86 })];
    const fiddleMat = std(0x9a5a2b, { roughness: 0.45, envMapIntensity: 0.8 });
    const drumMat = std(0x8c2a2a, { roughness: 0.6 });
    const drumSkinMat = std(0xe8dcc0, { roughness: 0.78 });
    const bowMat = std(0xd9c7a2, { roughness: 0.8 });
    const darkTrousers = std(0x2a2622, { roughness: 0.9 });
    const bootMats = std(0x1e1510, { roughness: 0.7 });

    const bandAnims = [];

    function makeMusician({ lx, coatIdx, hatMat, instrument, seed }) {
      const g = new THREE.Group();
      g.position.set(lx, stageTop, 0);
      g.rotation.y = 0.04 * (seed % 2 ? 1 : -1);
      stage.add(g);
      const coat = musicianCoats[coatIdx % musicianCoats.length];
      const skin = skinMats[seed % skinMats.length];
      const rndM = mulberry32(880 + seed * 17);

      // Legs, boots and coat body.
      for (const s of [-1, 1]) {
        const foot = new THREE.Mesh(rbox(0.036, 0.02, 0.055, 0.008, 1), bootMats);
        foot.position.set(s * 0.018, 0.01, 0.008);
        g.add(foot);
        g.add(limb(new THREE.Vector3(s * 0.018, 0.02, 0), new THREE.Vector3(s * 0.016, 0.085, 0), 0.013, darkTrousers, 6, 0.015));
      }
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), coat);
      body.scale.set(0.042, 0.058, 0.03);
      body.position.set(0, 0.118, 0.002);
      g.add(body);
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.052, 0.045, 10, 1, true), coat);
      hem.position.y = 0.086;
      g.add(hem);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.009, 5, 12), seed % 2 ? snowmanScarves[0] : snowmanScarves[1]);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.158;
      g.add(scarf);
      // Head, nose, eyes and hat.
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skin);
      head.position.set(0, 0.186, 0.002);
      g.add(head);
      const noseM = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), skin);
      noseM.position.set(0, 0.184, 0.026);
      g.add(noseM);
      for (const s of [-1, 1]) {
        const eyeM = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 5, 4), coalMat);
        eyeM.position.set(s * 0.009, 0.193, 0.021);
        g.add(eyeM);
      }
      const brimH = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.008, 12), hatMat);
      brimH.position.y = 0.208;
      g.add(brimH);
      const crownH = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.035, 12), hatMat);
      crownH.position.y = 0.228;
      g.add(crownH);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), snowPlain);
      pom.position.y = 0.252;
      g.add(pom);

      if (instrument === 'fiddle') {
        // Fiddle tucked under the chin, left hand on the neck.
        const fiddle = new THREE.Mesh(rbox(0.034, 0.05, 0.015, 0.012, 2), fiddleMat);
        fiddle.position.set(-0.036, 0.132, 0.036);
        fiddle.rotation.set(0.15, 0.25, 0.82);
        g.add(fiddle);
        const neck = new THREE.Mesh(rbox(0.011, 0.06, 0.009, 0.003, 1), fiddleMat);
        neck.position.set(-0.075, 0.156, 0.036);
        neck.rotation.z = 0.82;
        g.add(neck);
        g.add(limb(new THREE.Vector3(-0.04, 0.152, 0), new THREE.Vector3(-0.054, 0.132, 0.028), 0.018, coat, 6, 0.015));
        g.add(limb(new THREE.Vector3(-0.054, 0.132, 0.028), new THREE.Vector3(-0.078, 0.153, 0.035), 0.015, coat, 6, 0.012));
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), snowPlain);
        hand.position.set(-0.08, 0.155, 0.036);
        g.add(hand);
        // Bow arm group: shoulder pivot with sleeve, mitten and bow.
        const bowArm = new THREE.Group();
        bowArm.position.set(0.038, 0.15, 0.004);
        const sleeve = limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.03, -0.028, 0.034), 0.016, coat, 6, 0.014);
        bowArm.add(sleeve);
        const hand2 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), snowPlain);
        hand2.position.set(0.032, -0.028, 0.036);
        bowArm.add(hand2);
        const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.15, 5), bowMat);
        bow.position.set(0.008, -0.006, 0.064);
        bow.rotation.z = 1.05;
        bow.rotation.y = 0.35;
        bowArm.add(bow);
        const bowHair = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.145, 4), snowPlain);
        bowHair.position.set(0.016, -0.008, 0.069);
        bowHair.rotation.z = 1.05;
        bowHair.rotation.y = 0.35;
        bowArm.add(bowHair);
        g.add(bowArm);
        bandAnims.push({ type: 'bow', node: bowArm, baseZ: 0, phase: 0 });
      } else if (instrument === 'accordion') {
        // Accordion: two end blocks and animated bellows between the hands.
        const blockL = new THREE.Mesh(rbox(0.022, 0.046, 0.036, 0.006, 1), std(0x8c2228, { roughness: 0.5 }));
        blockL.position.set(-0.036, 0.128, 0.036);
        g.add(blockL);
        const blockR = new THREE.Mesh(rbox(0.022, 0.046, 0.036, 0.006, 1), std(0x8c2228, { roughness: 0.5 }));
        blockR.position.set(0.036, 0.128, 0.036);
        g.add(blockR);
        const bellows = new THREE.Mesh(rbox(0.04, 0.042, 0.03, 0.003, 1), std(0xe0c48a, { roughness: 0.75 }));
        bellows.position.set(0, 0.128, 0.036);
        g.add(bellows);
        for (const s of [-1, 1]) {
          g.add(limb(new THREE.Vector3(s * 0.04, 0.15, 0), new THREE.Vector3(s * 0.038, 0.128, 0.03), 0.017, coat, 6, 0.014));
          const hand = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), snowPlain);
          hand.position.set(s * 0.038, 0.126, 0.038);
          g.add(hand);
        }
        bandAnims.push({ type: 'bellows', node: bellows, baseScaleX: 1, phase: 0.4 });
      } else if (instrument === 'drum') {
        // Snare drum on a small stand in front, two animated stick arms.
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.06, 6), ironMat);
        stand.position.set(0, 0.045, 0.045);
        g.add(stand);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.034, 14), drumMat);
        drum.position.set(0, 0.086, 0.045);
        drum.rotation.x = 0.28;
        g.add(drum);
        const skin = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.004, 14), drumSkinMat);
        skin.position.set(0, 0.088, 0.05);
        skin.rotation.x = 0.28;
        g.add(skin);
        for (const s of [-1, 1]) {
          const stickArm = new THREE.Group();
          stickArm.position.set(s * 0.044, 0.15, 0.006);
          stickArm.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.02, -0.03, 0.03), 0.016, coat, 6, 0.014));
          const hand = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), snowPlain);
          hand.position.set(s * 0.02, -0.03, 0.032);
          stickArm.add(hand);
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0022, 0.095, 5), bowMat);
          stick.position.set(s * 0.006, -0.004, 0.062);
          stick.rotation.x = 1.15;
          stick.rotation.z = s * 0.35;
          stickArm.add(stick);
          g.add(stickArm);
          bandAnims.push({ type: 'drum', node: stickArm, base: 0, phase: s > 0 ? 0 : Math.PI });
        }
      } else {
        // Horn player: static arms holding a brass trumpet; head nods to the beat.
        for (const s of [-1, 1]) {
          g.add(limb(new THREE.Vector3(s * 0.04, 0.15, 0), new THREE.Vector3(s * 0.028, 0.132, 0.034), 0.016, coat, 6, 0.013));
          const hand = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), snowPlain);
          hand.position.set(s * 0.026, 0.13, 0.038);
          g.add(hand);
        }
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.1, 8), brassMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(0, 0.128, 0.078);
        g.add(tube);
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.04, 10, 1, true), brassMat);
        bell.rotation.x = -Math.PI / 2;
        bell.position.set(0, 0.13, 0.145);
        g.add(bell);
        const nodParts = new THREE.Group();
        const head2 = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), skin);
        head2.position.set(0, 0.186, 0.002);
        nodParts.add(head2);
        const hat2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.026, 12), hatMat);
        hat2.position.set(0, 0.214, 0.0);
        nodParts.add(hat2);
        g.add(nodParts);
        bandAnims.push({ type: 'nod', node: nodParts, baseY: 0.186, phase: 1.1 });
      }
      return g;
    }

    makeMusician({ lx: -0.1, coatIdx: 0, hatMat: musicianHats[0], instrument: 'fiddle', seed: 1 });
    makeMusician({ lx: 0.0, coatIdx: 2, hatMat: musicianHats[2], instrument: 'drum', seed: 3 });
    makeMusician({ lx: 0.1, coatIdx: 3, hatMat: musicianHats[3], instrument: 'horn', seed: 4 });

    /* ---------------- Slow-dancing couples ---------------- */

    const skinA = std(0xe3b793, { roughness: 0.74 });
    const skinB = std(0xc18b66, { roughness: 0.74 });
    const hairDark = std(0x2c1d15, { roughness: 0.86 });
    const hairGrey = std(0xa9a29a, { roughness: 0.9 });
    const hairAuburn = std(0x6b3320, { roughness: 0.86 });
    const gentCoatA = std(0x26384f, { roughness: 0.86 });
    const gentCoatB = std(0x4a2c3a, { roughness: 0.86 });
    const ladyDressA = std(0x8a2630, { roughness: 0.82, envMapIntensity: 0.45 });
    const ladyDressB = std(0x27503f, { roughness: 0.82, envMapIntensity: 0.45 });
    const tightsMat = std(0x2b2420, { roughness: 0.9 });
    const bootF = std(0x1c1410, { roughness: 0.65 });
    const creamFur = std(0xe4d6bc, { roughness: 0.96 });

    function buildGent(coat, skin, hair) {
      const g = new THREE.Group(); // faces +z
      for (const s of [-1, 1]) {
        const boot = new THREE.Mesh(rbox(0.036, 0.024, 0.062, 0.008, 1), bootF);
        boot.position.set(s * 0.018, 0.012, 0.012);
        g.add(boot);
        g.add(limb(new THREE.Vector3(s * 0.018, 0.03, 0), new THREE.Vector3(s * 0.017, 0.1, 0), 0.015, darkTrousers, 7, 0.017));
      }
      const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), coat);
      torso.scale.set(0.05, 0.072, 0.036);
      torso.position.y = 0.145;
      g.add(torso);
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.058, 0.075, 12, 1, true), coat);
      tail.position.y = 0.088;
      g.add(tail);
      const lapelL = new THREE.Mesh(rbox(0.018, 0.06, 0.012, 0.005, 1), std(0x3b2a22, { roughness: 0.8 }));
      lapelL.position.set(0, 0.165, 0.036);
      lapelL.rotation.x = -0.18;
      g.add(lapelL);
      for (let i = 0; i < 2; i++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 5, 4), goldMat);
        btn.position.set(0, 0.13 - i * 0.024, 0.038);
        g.add(btn);
      }
      // Right arm (viewer's left) raised holding her hand; left arm around her back.
      const shA = new THREE.Vector3(-0.043, 0.19, 0.002);
      const elA = new THREE.Vector3(-0.062, 0.168, 0.042);
      const haA = new THREE.Vector3(-0.032, 0.192, 0.078);
      g.add(limb(shA, elA, 0.018, coat, 7, 0.016));
      g.add(limb(elA, haA, 0.016, coat, 7, 0.013));
      const handA = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), skin);
      handA.position.copy(haA);
      g.add(handA);
      const shB = new THREE.Vector3(0.043, 0.19, 0);
      const elB = new THREE.Vector3(0.06, 0.16, 0.036);
      const haB = new THREE.Vector3(0.036, 0.152, 0.065);
      g.add(limb(shB, elB, 0.018, coat, 7, 0.016));
      g.add(limb(elB, haB, 0.016, coat, 7, 0.013));
      const handB = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), skin);
      handB.position.copy(haB);
      g.add(handB);
      // Scarf, neck, head, face and hair + hat.
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.009, 5, 12), creamFur);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.206;
      g.add(scarf);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 9), skin);
      head.position.y = 0.238;
      g.add(head);
      const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8, 0, TAU, 0, Math.PI * 0.55), hair);
      hairMesh.position.y = 0.243;
      hairMesh.rotation.x = -0.15;
      g.add(hairMesh);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), skin);
      nose.position.set(0, 0.236, 0.028);
      g.add(nose);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 5, 4), coalMat);
        eye.position.set(s * 0.01, 0.244, 0.025);
        g.add(eye);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.007, 5, 4), std(0xd88f80, { roughness: 0.8 }));
        cheek.scale.set(1, 0.6, 0.35);
        cheek.position.set(s * 0.017, 0.231, 0.023);
        g.add(cheek);
      }
      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 14), std(0x1f1b19, { roughness: 0.8 }));
      hatBrim.position.y = 0.27;
      g.add(hatBrim);
      const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.052, 14), std(0x1f1b19, { roughness: 0.8 }));
      hatCrown.position.y = 0.297;
      g.add(hatCrown);
      const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.0265, 0.0268, 0.012, 14, 1, true), std(0x7d2628, { roughness: 0.7 }));
      hatBand.position.y = 0.277;
      g.add(hatBand);
      return g;
    }

    function buildLady(dress, skin, hair) {
      const g = new THREE.Group(); // faces +z
      for (const s of [-1, 1]) {
        const boot = new THREE.Mesh(rbox(0.03, 0.026, 0.056, 0.008, 1), bootF);
        boot.position.set(s * 0.016, 0.013, 0.012);
        g.add(boot);
        g.add(limb(new THREE.Vector3(s * 0.016, 0.03, 0), new THREE.Vector3(s * 0.015, 0.075, 0), 0.012, tightsMat, 6, 0.014));
      }
      // Full skirt / coat with soft pleats.
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.085, 0.13, 16, 1, true), dress);
      skirt.position.y = 0.108;
      g.add(skirt);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const pleat = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.1, 2, 4), dress);
        pleat.position.set(Math.cos(a) * 0.064, 0.105, Math.sin(a) * 0.064);
        pleat.rotation.x = -Math.sin(a) * 0.2;
        pleat.rotation.z = Math.cos(a) * 0.2;
        g.add(pleat);
      }
      const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), dress);
      torso.scale.set(0.036, 0.056, 0.027);
      torso.position.y = 0.172;
      g.add(torso);
      const coatHemband = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 5, 16), creamFur);
      coatHemband.rotation.x = Math.PI / 2;
      coatHemband.position.y = 0.148;
      g.add(coatHemband);
      for (let i = 0; i < 3; i++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 5, 4), goldMat);
        btn.position.set(0, 0.188 - i * 0.018, 0.027);
        g.add(btn);
      }
      // Her right arm rests on his shoulder; left arm raised in his hand.
      const shA = new THREE.Vector3(-0.035, 0.205, 0.002);
      const elA = new THREE.Vector3(-0.058, 0.2, 0.024);
      const haA = new THREE.Vector3(-0.066, 0.213, 0.046);
      g.add(limb(shA, elA, 0.016, dress, 7, 0.014));
      g.add(limb(elA, haA, 0.013, dress, 7, 0.011));
      const handA = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), skin);
      handA.position.copy(haA);
      g.add(handA);
      const shB = new THREE.Vector3(0.035, 0.205, 0.004);
      const elB = new THREE.Vector3(0.058, 0.184, 0.036);
      const haB = new THREE.Vector3(0.03, 0.192, 0.07);
      g.add(limb(shB, elB, 0.016, dress, 7, 0.014));
      g.add(limb(elB, haB, 0.013, dress, 7, 0.011));
      const handB = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 5), skin);
      handB.position.copy(haB);
      g.add(handB);
      // Fur collar, neck, head, face, updo hair and a little hat.
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.009, 5, 12), creamFur);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.218;
      g.add(collar);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.027, 12, 9), skin);
      head.position.y = 0.247;
      g.add(head);
      const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), hair);
      hairBack.scale.set(1.04, 1.0, 0.92);
      hairBack.position.set(0, 0.252, -0.006);
      g.add(hairBack);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), hair);
      bun.position.set(0.004, 0.27, -0.026);
      g.add(bun);
      for (const s of [-1, 1]) {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 6, 5), hair);
        curl.position.set(s * 0.023, 0.243, 0.004);
        g.add(curl);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0031, 5, 4), coalMat);
        eye.position.set(s * 0.0095, 0.251, 0.023);
        g.add(eye);
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 5, 4), std(0xdd9584, { roughness: 0.8 }));
        cheek.scale.set(1, 0.6, 0.35);
        cheek.position.set(s * 0.016, 0.239, 0.021);
        g.add(cheek);
      }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 5), skin);
      nose.position.set(0, 0.244, 0.027);
      g.add(nose);
      const lips = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 5, 4), std(0xa3323a, { roughness: 0.5 }));
      lips.scale.set(1.5, 0.55, 0.4);
      lips.position.set(0, 0.235, 0.025);
      g.add(lips);
      // Small festive hat with feather.
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.018, 12), std(0x7d2628, { roughness: 0.7 }));
      hat.position.set(0.012, 0.277, 0.006);
      hat.rotation.z = -0.25;
      g.add(hat);
      const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.026, 2, 4), creamFur);
      feather.position.set(0.03, 0.294, 0.004);
      feather.rotation.z = -0.55;
      g.add(feather);
      return g;
    }

    const couples = [];
    function addCouple({ x, z, rotY, variant = 0, phase = 0, scale = 1.55 }) {
      const couple = new THREE.Group();
      const baseY = Math.max(groundAt(x, z), PLAZA.y) + 0.004;
      couple.position.set(x, baseY, z);
      couple.rotation.y = rotY;
      const gent = buildGent(variant ? gentCoatB : gentCoatA, variant ? skinB : skinA, variant ? hairGrey : hairDark);
      gent.position.set(-0.038, 0, 0);
      gent.rotation.y = Math.PI / 2;
      const lady = buildLady(variant ? ladyDressB : ladyDressA, variant ? skinA : skinB, variant ? hairAuburn : hairDark);
      lady.position.set(0.038, 0, 0);
      lady.rotation.y = -Math.PI / 2;
      couple.add(gent, lady);
      couple.scale.setScalar(scale);
      // Merge each couple internally so its slow turn is only a few draw calls.
      mergeStaticMeshes(couple, { vertexColorSimple: true });
      couple.userData = { baseX: x, baseZ: z, baseY, baseRot: rotY, phase };
      group.add(couple);
      couples.push(couple);
      return couple;
    }
    addCouple({ x: 0.06, z: 0.34, rotY: 0.5, variant: 0, phase: 0, scale: 1.55 });

    /* ---------------- Chimney smoke (soft, looping sprites) ---------------- */

    const smokeSprites = [];
    if (glowTexture) {
      const smokeSources = [
        { x: 0.12, y: 0.36, z: -0.36, phase: 0 },
        ...(curvedA.chimney ? [{ x: curvedA.chimney.x, y: curvedA.chimney.y, z: curvedA.chimney.z, phase: 0.5 }] : [])
      ];
      for (const src of smokeSources) {
        const smoke = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTexture, color: 0xb9c2cf, transparent: true, opacity: 0.12,
          depthWrite: false, blending: THREE.NormalBlending
        }));
        smoke.position.set(src.x, src.y, src.z);
        smoke.scale.set(0.12, 0.12, 1);
        smoke.userData = { baseY: src.y, phase: src.phase };
        group.add(smoke);
        smokeSprites.push(smoke);
      }
    }

    /* ---------------- Animation ---------------- */

    function update(time) {
      // String lights and windows breathe softly.
      const pulse = 0.94 + 0.06 * Math.sin(time * 2.2) + 0.025 * Math.sin(time * 5.1 + 0.7);
      bulbMat.color.setRGB(pulse, pulse, pulse * 0.97);
      const winPulse = 0.95 + 0.045 * Math.sin(time * 2.6 + 0.3) + 0.02 * Math.sin(time * 6.9 + 1.3);
      windowMat.color.setRGB(2.45 * winPulse, 1.42 * winPulse, 0.58 * winPulse);

      // Tree star twinkles.
      const starPulse = 1 + 0.09 * Math.sin(time * 2.4) + 0.04 * Math.sin(time * 5.3 + 1.0);
      star.scale.setScalar(starPulse);
      star.rotation.z = 0.12 * Math.sin(time * 0.9);

      // The band plays in rhythm: about 108 beats a minute.
      const beat = time * 1.8 * Math.PI;
      for (const anim of bandAnims) {
        if (anim.type === 'bow') {
          anim.node.rotation.z = 0.06 + Math.sin(beat * 2.0) * 0.22;
          anim.node.rotation.x = -0.1 + Math.cos(beat * 2.0) * 0.08;
        } else if (anim.type === 'bellows') {
          anim.node.scale.x = 1 + 0.42 * Math.abs(Math.sin(beat * 0.5)) + 0.06 * Math.sin(beat);
        } else if (anim.type === 'drum') {
          anim.node.rotation.x = 0.22 + 0.32 * Math.max(0, Math.sin(beat + anim.phase));
          anim.node.rotation.z = (anim.phase ? -1 : 1) * (0.06 + 0.1 * Math.sin(beat + anim.phase));
        } else if (anim.type === 'nod') {
          anim.node.position.y = anim.baseY + 0.006 * Math.abs(Math.sin(beat * 0.5 + 0.6));
          anim.node.rotation.x = 0.1 * Math.sin(beat * 0.5 + 0.6);
          anim.node.rotation.z = 0.05 * Math.sin(beat * 0.5);
        }
      }

      // Couples sway and turn in a slow waltz around the square.
      for (const couple of couples) {
        const { baseX, baseZ, baseY, baseRot, phase } = couple.userData;
        const waltz = time * 1.15 + phase;
        couple.rotation.y = baseRot + Math.sin(waltz * 0.5) * 0.58;
        couple.rotation.z = Math.sin(waltz) * 0.035;
        couple.position.x = baseX + Math.sin(waltz * 0.5) * 0.024;
        couple.position.z = baseZ + Math.cos(waltz * 0.5) * 0.018;
        couple.position.y = baseY + Math.abs(Math.sin(waltz)) * 0.006;
      }

      // Chimney smoke drifts up and fades.
      for (const smoke of smokeSprites) {
        const p = (time * 0.16 + smoke.userData.phase) % 1;
        smoke.position.y = smoke.userData.baseY + 0.12 + p * 0.22;
        smoke.position.x += Math.sin(time * 0.8 + smoke.userData.phase * 6) * 0.0006;
        smoke.scale.setScalar(0.11 + p * 0.24);
        smoke.material.opacity = 0.14 * Math.sin(Math.PI * p);
      }
    }

    /* ---------------- Merge static meshes ---------------- */

    const dynamic = new Set([...couples, star]);
    for (const anim of bandAnims) dynamic.add(anim.node);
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
