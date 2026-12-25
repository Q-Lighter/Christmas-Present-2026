import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createKnitSet, createPaintedWoodSet, createMasonrySet,
  createRoofTileSet, createCobbleTexture, createSnowBasin, createDetailedPine,
  cablePoint, tubeAlong, resetMaterialCache, REF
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
 * band playing in rhythm on one side, dressed snowmen and slow-dancing snowman couples.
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
    // Smooth white snow surface for the basin; the soil shows below it.
    const snowGroundMat = snowMat({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.42 });
    const boughA = boughMaterial(createBoughTexture(mobile, 0));
    const boughB = boughMaterial(createBoughTexture(mobile, 1));
    const barkMat = std(0x4a3122, { roughness: 0.95, envMapIntensity: 0.3 });
    const coreMat = std(0x163627, { roughness: 0.95, envMapIntensity: 0.3 });
    const woodBump = createPaintedWoodSet({ w: 96, h: 96, base: '#6a4326', dark: '#3a2414', planks: 4, horizontal: true, seed: 12 });
    const woodMat = std(0xffffff, {
      map: woodBump.map, bumpMap: woodBump.bumpMap, normalMap: woodBump.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.82, envMapIntensity: 0.4
    });
    const trimMat = std(0x3d2818, { roughness: 0.72, envMapIntensity: 0.45 });
    // Wall sets carry colour, bump and normal maps so stones and bricks read as
    // raised blocks with recessed mortar.
    const stoneSet = createMasonrySet({ w: 128, h: 128, base: '#8b8277', mortar: '#5e574f', kind: 'stone', seed: 5, bumpStrength: 3.4 });
    const stoneMat = std(0xffffff, {
      map: stoneSet.map, bumpMap: stoneSet.bumpMap, normalMap: stoneSet.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.92, envMapIntensity: 0.32
    });
    const creamSet = createMasonrySet({ w: 128, h: 128, base: '#e2cda9', kind: 'plaster', seed: 2 });
    const wallCream = std(0xffffff, {
      map: creamSet.map, normalMap: creamSet.normalMap, normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.9, envMapIntensity: 0.35
    });
    const ochreSet = createMasonrySet({ w: 128, h: 128, base: '#d5ad7e', kind: 'plaster', seed: 6 });
    const wallOchre = std(0xffffff, {
      map: ochreSet.map, normalMap: ochreSet.normalMap, normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.9, envMapIntensity: 0.35
    });
    const brickSet = createMasonrySet({ w: 128, h: 128, base: '#a85c47', mortar: '#c9b39c', kind: 'brick', seed: 9, bumpStrength: 3.4 });
    const wallBrick = std(0xffffff, {
      map: brickSet.map, bumpMap: brickSet.bumpMap, normalMap: brickSet.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.9, envMapIntensity: 0.35
    });
    const blueSet = createMasonrySet({ w: 128, h: 128, base: '#9db3c0', kind: 'plaster', seed: 13 });
    const wallBlue = std(0xffffff, {
      map: blueSet.map, normalMap: blueSet.normalMap, normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.9, envMapIntensity: 0.35
    });
    // Tiled roofs with relief; the snow has slipped on the lower courses.
    const tileDark = createRoofTileSet({ base: '#5a3a36', dark: '#2a1a18', seed: 5 });
    const tileGreen = createRoofTileSet({ base: '#3c5a49', dark: '#1c2d24', seed: 9 });
    const roofDark = std(0xffffff, {
      map: tileDark.map, bumpMap: tileDark.bumpMap, normalMap: tileDark.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.8, envMapIntensity: 0.38
    });
    const roofGreen = std(0xffffff, {
      map: tileGreen.map, bumpMap: tileGreen.bumpMap, normalMap: tileGreen.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85), roughness: 0.8, envMapIntensity: 0.38
    });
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
      { x: 0.0, z: 0.44, r: 0.15, s: 0.34 },     // dancing snowman couple (front)
      { x: -0.17, z: 0.17, r: 0.14, s: 0.32 },   // dancing snowman couple (square)
      { x: 0.62, z: 0.48, r: 0.21, s: 0.4 }      // band stage (front right)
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
        // Settled snow lies on the upper half of the roof, so the lower tile
        // courses stay visible.
        const snow = new THREE.Mesh(rbox(slopeLen * 0.54, 0.034, d + 0.062, 0.014, 2), snowPlain);
        snow.position.set(side * (w * 0.13 + 0.006), topY + gh * 0.74 + 0.036, 0);
        snow.rotation.z = -side * angle;
        g.add(snow);
        const snowLump = new THREE.Mesh(new THREE.SphereGeometry(w * 0.16, 10, 6), snowPlain);
        snowLump.scale.set(1.25, 0.34, 1.5);
        snowLump.position.set(side * w * 0.3, topY + gh * 0.28 + 0.03, d * 0.22);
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
      // Clay chimney pot.
      const potMat = std(0x8a4a36, { roughness: 0.85 });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.052, 10), potMat);
      pot.position.set(w * 0.25, topY + gh * 0.55 + 0.128, -d * 0.14);
      g.add(pot);
      // Gutter along the front eave with a downpipe at the left corner.
      const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, w + 0.03, 8), ironMat);
      gutter.rotation.z = Math.PI / 2;
      gutter.position.set(0, topY + 0.006, d * 0.5 + 0.024);
      g.add(gutter);
      const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, h - 0.01, 7), ironMat);
      downpipe.position.set(-w * 0.485, topY - h * 0.5 + 0.02, d * 0.5 + 0.022);
      g.add(downpipe);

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
        flip,
        uvU: arc * 2.7,
        uvV: 1.0
      });
      const mixPt = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, y: a.y + (b.y - a.y) * t });
      g.add(new THREE.Mesh(slope(eaveF, ridge, true), roofMat));
      g.add(new THREE.Mesh(slope(eaveB, ridge, false), roofMat));
      // Snow settles on the upper part of the roof; the lower tile courses show.
      const snowFrom = mixPt(eaveF, ridge, 0.46);
      g.add(new THREE.Mesh(slope({ r: snowFrom.r - 0.005, y: snowFrom.y + 0.026 }, { r: ridge.r, y: ridge.y + 0.034 }, true), snowPlain));
      g.add(new THREE.Mesh(slope({ r: eaveB.r + 0.005, y: eaveB.y + 0.028 }, { r: ridge.r, y: ridge.y + 0.034 }, false), snowPlain));
      // Soft snow patches on the exposed front tiles.
      for (const [u, tt] of [[0.22, 0.24], [0.55, 0.3], [0.82, 0.2]]) {
        const a = -halfArc + u * halfArc * 2;
        const sp = mixPt(eaveF, ridge, tt);
        const lump = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), snowPlain);
        lump.scale.set(1.3, 0.34, 0.7);
        lump.position.set(Math.sin(a) * (sp.r - 0.012), sp.y + 0.034, Math.cos(a) * (sp.r - 0.012));
        lump.rotation.y = a;
        g.add(lump);
      }
      // Gutter along the front eave with a downpipe at the left end.
      const gutterPts = [];
      for (let i = 0; i <= 10; i++) {
        const a = -halfArc + (i / 10) * halfArc * 2;
        gutterPts.push(new THREE.Vector3(Math.sin(a) * (eaveF.r + 0.016), eaveF.y + 0.006, Math.cos(a) * (eaveF.r + 0.016)));
      }
      g.add(tubeAlong(gutterPts, 0.011, ironMat, mobile ? 10 : 16, 5));
      const gpA = -halfArc + 0.025;
      const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, h - 0.04, 7), ironMat);
      downpipe.position.set(Math.sin(gpA) * (rFront(0.02) - 0.01), h * 0.5, Math.cos(gpA) * (rFront(0.02) - 0.01));
      g.add(downpipe);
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
        // Clay chimney pot with its own snow cap.
        const potMat = std(0x8a4a36, { roughness: 0.85 });
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 0.06, 10), potMat);
        pot.position.copy(chimney.position);
        pot.position.y += 0.15;
        g.add(pot);
        const potSnow = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), snowPlain);
        potSnow.scale.set(1.15, 0.45, 1.15);
        potSnow.position.copy(pot.position);
        potSnow.position.y += 0.032;
        g.add(potSnow);
        chimneyWorld = new THREE.Vector3(Math.sin(ca) * cr, yTop + 0.28, Math.cos(ca) * cr);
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

    // Two smaller pines fill the front corners of the square without hiding
    // the town hall, the couple or the band.
    group.add(createDetailedPine({
      height: 0.42, radius: 0.16, tiers: mobile ? 3 : 4,
      needleMat: boughB, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 8, x: -0.58, y: groundAt(-0.58, 0.60) - 0.014, z: 0.60
    }));
    group.add(createDetailedPine({
      height: 0.36, radius: 0.14, tiers: mobile ? 3 : 4,
      needleMat: boughA, barkMat, coreMat, snowMaterial: snowPlain,
      mobile, variant: 12, x: 0.34, y: groundAt(0.34, 0.76) - 0.014, z: 0.76
    }));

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
      [Bpeak, new THREE.Vector3(0.62, groundAt(0.62, 0.48) + 0.4, 0.44), 0.045]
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
      size: mobile ? 0.11 : 0.115,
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
        size: mobile ? 0.42 : 0.46,
        map: glowTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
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

    /* ---------------- Jointed formal snow people ---------------- */

    // Slim, human-shaped snow people in formal wear. Every figure has real
    // mesh segments with shoulder, elbow, hip, knee, neck and waist joints so
    // the band can play and the couples can dance with natural motion.
    const snowmanCoats = [std(0x7d2a2c, { roughness: 0.86 }), std(0x28523f, { roughness: 0.86 }), std(0x304b6b, { roughness: 0.86 })];
    const snowmanScarves = [std(0xd9c7a2, { roughness: 0.94 }), std(0xb6322c, { roughness: 0.9 }), std(0xd0a046, { roughness: 0.9 })];
    const coalMat = std(0x18120f, { roughness: 0.6 });
    const carrotMat = std(0xe07a30, { roughness: 0.55 });
    const snowmanHatMats = [std(0x2a2320, { roughness: 0.8 }), std(0x6d2228, { roughness: 0.88 }), std(0x2d3b4d, { roughness: 0.84 })];
    const trouserMat = std(0x1b1d24, { roughness: 0.88 });
    const shirtMat = std(0xf4f1e8, { roughness: 0.8 });
    const hairMats = [std(0x2c1b12, { roughness: 0.92 }), std(0x4a3020, { roughness: 0.92 }), std(0x7a6a5a, { roughness: 0.92 }), std(0x1a1410, { roughness: 0.92 })];
    const gownMats = [std(0x5b1f2e, { roughness: 0.82 }), std(0x23385a, { roughness: 0.82 }), std(0x2f4a34, { roughness: 0.82 })];
    const ribbonMat = std(0x8c1f26, { roughness: 0.8 });
    const bootMats = std(0x1e1510, { roughness: 0.7 });

    function createPersonRig({
      skin = snowPlain,
      coat = snowmanCoats[0],
      trousers = trouserMat,
      shirt = shirtMat,
      hair = null,
      hatMat = snowmanHatMats[0],
      hatStyle = 'top',
      formal = 'tux',
      gown = null,
      seed = 1,
      snowFace = true,
      scarf = null
    } = {}) {
      const root = new THREE.Group();
      const hips = new THREE.Group();
      hips.position.y = 0.52;
      root.add(hips);

      // Pelvis block.
      const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), formal === 'gown' ? (gown || coat) : trousers);
      pelvis.scale.set(1.0, 0.72, 0.72);
      hips.add(pelvis);

      // Legs: hip pivot, thigh segment, knee pivot, shin segment and shoe.
      const makeLeg = (side) => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.05, 0, 0);
        hips.add(leg);
        const legMat = formal === 'gown' ? snowPlain : trousers;
        leg.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.24, 0), 0.044, legMat, 8, 0.036));
        const knee = new THREE.Group();
        knee.position.set(0, -0.24, 0);
        leg.add(knee);
        knee.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.23, 0), 0.036, legMat, 8, 0.028));
        const shoe = new THREE.Mesh(rbox(0.064, 0.04, 0.115, 0.016, 2), bootMats);
        shoe.position.set(0, -0.245, 0.024);
        knee.add(shoe);
        return { leg, knee };
      };
      const legL = makeLeg(-1);
      const legR = makeLeg(1);

      // Torso group pivots at the waist.
      const torso = new THREE.Group();
      torso.position.set(0, 0.015, 0);
      hips.add(torso);

      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.096, 0.31, 14, 2), coat);
      jacket.position.y = 0.17;
      jacket.scale.z = 0.62;
      torso.add(jacket);
      const shoulderCaps = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8), coat);
      shoulderCaps.scale.set(1.04, 0.42, 0.62);
      shoulderCaps.position.y = 0.305;
      torso.add(shoulderCaps);

      if (formal === 'tux' || formal === 'band') {
        // Formal jacket: shirt front, lapels, bow tie, buttons, tails.
        const shirtFront = new THREE.Mesh(rbox(0.07, 0.2, 0.012, 0.004, 1), formal === 'band' ? shirt : shirt);
        shirtFront.position.set(0, 0.225, 0.068);
        torso.add(shirtFront);
        for (const s of [-1, 1]) {
          const lapel = new THREE.Mesh(rbox(0.034, 0.15, 0.014, 0.004, 1), coat);
          lapel.position.set(s * 0.036, 0.25, 0.073);
          lapel.rotation.z = s * 0.24;
          torso.add(lapel);
        }
        const accent = scarf || ribbonMat;
        const bowL = new THREE.Mesh(rbox(0.03, 0.026, 0.016, 0.007, 1), accent);
        bowL.position.set(-0.022, 0.315, 0.07); bowL.rotation.z = 0.25; torso.add(bowL);
        const bowR = new THREE.Mesh(rbox(0.03, 0.026, 0.016, 0.007, 1), accent);
        bowR.position.set(0.022, 0.315, 0.07); bowR.rotation.z = -0.25; torso.add(bowR);
        const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 5), accent);
        bowKnot.position.set(0, 0.315, 0.074); torso.add(bowKnot);
        for (let i = 0; i < 3; i++) {
          const btn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 5), goldMat);
          btn.position.set(0, 0.17 - i * 0.042, 0.072 - i * 0.004);
          torso.add(btn);
        }
        if (formal === 'tux') {
          for (const s of [-1, 1]) {
            const tail = new THREE.Mesh(rbox(0.075, 0.16, 0.02, 0.008, 1), coat);
            tail.position.set(s * 0.045, 0.025, -0.062);
            tail.rotation.x = 0.16;
            torso.add(tail);
          }
        }
        if (scarf) {
          const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.019, 6, 16), scarf);
          wrap.rotation.x = Math.PI / 2;
          wrap.position.y = 0.335;
          torso.add(wrap);
        }
      } else {
        // Formal evening gown: fitted bodice, full floor-length skirt, sash.
        const dressMat = gown || coat;
        const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.084, 0.2, 14), dressMat);
        bodice.position.y = 0.225;
        bodice.scale.z = 0.62;
        torso.add(bodice);
        const neckline = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 6, 16), snowPlain);
        neckline.rotation.x = Math.PI / 2;
        neckline.position.y = 0.322;
        torso.add(neckline);
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.25, 0.5, 20, 2, false), dressMat);
        skirt.position.y = -0.005;
        skirt.scale.z = 0.74;
        torso.add(skirt);
        const hem = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.018, 6, 22), dressMat);
        hem.rotation.x = Math.PI / 2;
        hem.position.y = -0.25;
        hem.scale.z = 0.74;
        torso.add(hem);
        const sash = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 16), goldMat);
        sash.rotation.x = Math.PI / 2;
        sash.position.y = 0.135;
        sash.scale.z = 0.66;
        torso.add(sash);
        // Long evening gloves.
      }

      // Arms: shoulder pivot, upper arm, elbow pivot, forearm, hand.
      const makeArm = (side) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.125, 0.30, 0);
        torso.add(arm);
        arm.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.155, 0), 0.036, coat, 8, 0.030));
        const elbow = new THREE.Group();
        elbow.position.set(0, -0.155, 0);
        arm.add(elbow);
        elbow.add(limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.145, 0), 0.030, coat, 8, 0.025));
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.031, 8, 6), formal === 'gown' ? snowPlain : (snowFace ? snowPlain : skin));
        hand.position.set(0, -0.16, 0);
        hand.scale.set(0.92, 1.05, 0.82);
        elbow.add(hand);
        return { arm, elbow };
      };
      const armL = makeArm(-1);
      const armR = makeArm(1);

      // Neck and head group (nods, tilts, looks).
      const head = new THREE.Group();
      head.position.set(0, 0.35, 0);
      torso.add(head);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.055, 10), snowFace ? snowPlain : skin);
      neck.position.y = 0.012;
      head.add(neck);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), snowFace ? snowPlain : skin);
      skull.position.y = 0.094;
      skull.scale.set(0.9, 1.06, 0.94);
      head.add(skull);

      if (snowFace) {
        for (const s of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), coalMat);
          eye.position.set(s * 0.026, 0.112, 0.064);
          head.add(eye);
          const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), std(0xdf9384, { roughness: 0.85 }));
          cheek.scale.set(1, 0.7, 0.35);
          cheek.position.set(s * 0.042, 0.08, 0.056);
          head.add(cheek);
        }
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.062, 8), carrotMat);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.093, 0.098);
        head.add(nose);
        for (let i = 0; i < 4; i++) {
          const a = -0.55 + i * 0.37;
          const coal = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 4), coalMat);
          coal.position.set(Math.sin(a) * 0.03, 0.058 - Math.abs(a) * 0.005, 0.064 - Math.abs(a) * 0.006);
          head.add(coal);
        }
      } else {
        for (const s of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 5), coalMat);
          eye.position.set(s * 0.026, 0.104, 0.064);
          head.add(eye);
          if (hair) {
            const brow = new THREE.Mesh(rbox(0.028, 0.006, 0.008, 0.002, 1), hair);
            brow.position.set(s * 0.026, 0.122, 0.064);
            brow.rotation.z = s * -0.12;
            head.add(brow);
          }
        }
        const noseH = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 6), skin);
        noseH.position.set(0, 0.092, 0.076);
        noseH.scale.set(0.8, 1, 1);
        head.add(noseH);
        if (hair) {
          const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.083, 12, 8, 0, TAU, 0, Math.PI * 0.58), hair);
          hairCap.position.y = 0.1;
          hairCap.rotation.x = -0.25;
          head.add(hairCap);
        }
      }

      // Headwear.
      if (hatStyle === 'top') {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.016, 18), hatMat);
        brim.position.y = 0.16;
        head.add(brim);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.115, 16), hatMat);
        crown.position.y = 0.224;
        head.add(crown);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.067, 0.067, 0.024, 16, 1, true), scarf || ribbonMat);
        band.position.y = 0.18;
        head.add(band);
        const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 5), snowPlain);
        capSnow.scale.set(1, 0.22, 1);
        capSnow.position.y = 0.284;
        head.add(capSnow);
      } else if (hatStyle === 'beanie') {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, TAU, 0, Math.PI * 0.58), hatMat);
        dome.position.y = 0.112;
        head.add(dome);
        const brimB = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.019, 6, 18), scarf || hatMat);
        brimB.rotation.x = Math.PI / 2;
        brimB.position.y = 0.114;
        head.add(brimB);
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), scarf || snowPlain);
        pom.position.y = 0.192;
        head.add(pom);
      } else if (hatStyle === 'lady') {
        // Small tilted formal hat with a feather and snow dusting.
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.018, 16), hatMat);
        disc.position.set(0.03, 0.178, 0);
        disc.rotation.z = -0.32;
        head.add(disc);
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.115, 6), snowPlain);
        feather.position.set(0.082, 0.24, 0);
        feather.rotation.z = -0.45;
        head.add(feather);
      } else if (hatStyle === 'hairUp') {
        if (hair) {
          const bun = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), hair);
          bun.position.set(0, 0.162, -0.055);
          head.add(bun);
          const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6, 0, Math.PI), hair);
          fringe.position.set(0, 0.132, 0.035);
          fringe.rotation.x = -0.5;
          head.add(fringe);
        }
      }

      // Collapse the many tiny fixed pieces on the head and each elbow into
      // one merged mesh per material, cutting draw calls on phones while
      // keeping every joint free to move.
      mergeStaticMeshes(head, { vertexColorSimple: true });
      mergeStaticMeshes(armL.elbow, { vertexColorSimple: true });
      mergeStaticMeshes(armR.elbow, { vertexColorSimple: true });

      return {
        group: root,
        joints: {
          hips, torso, head,
          armL: armL.arm, armLElbow: armL.elbow,
          armR: armR.arm, armRElbow: armR.elbow,
          legL: legL.leg, legLKnee: legL.knee,
          legR: legR.leg, legRKnee: legR.knee
        }
      };
    }

    // Unit rig height is about 1.09 units; normalise it to the shared human
    // reference so every figure sits at REF.human (0.40 globe units).
    const PERSON_UNIT = (REF.human * 1.06) / 1.09;

    function addSnowPerson({ x, z, rotY, scale = 1, ...opts }) {
      const rig = createPersonRig({ snowFace: true, ...opts });
      rig.group.scale.setScalar(PERSON_UNIT * scale);
      rig.group.position.set(x, groundAt(x, z) - 0.004, z);
      rig.group.rotation.y = rotY;
      group.add(rig.group);
      return rig;
    }

    // One tall formal snowman guards the left front of the square.
    addSnowPerson({
      x: -0.24, z: 0.68, rotY: 0.28, scale: 1.04,
      coat: snowmanCoats[2], hatMat: snowmanHatMats[0], hatStyle: 'top',
      formal: 'tux', seed: 5, scarf: snowmanScarves[0]
    });

    /* ---------------- Small jointed band (front right) ---------------- */

    const stageX = 0.62;
    const stageZ = 0.48;
    const stageY = groundAt(stageX, stageZ) - 0.01;
    const stage = new THREE.Group();
    stage.position.set(stageX, stageY, stageZ);
    stage.rotation.y = -0.38;
    stage.scale.setScalar(1.46);
    group.add(stage);
    const platform = new THREE.Mesh(rbox(0.36, 0.04, 0.22, 0.012, 2), woodMat);
    platform.position.y = 0.02;
    stage.add(platform);
    const apron = new THREE.Mesh(rbox(0.35, 0.06, 0.012, 0.006, 1), canopyGreen);
    apron.position.set(0, 0.03, 0.112);
    stage.add(apron);
    const stageSnow = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.036, 6, 20), snowPlain);
    stageSnow.rotation.x = Math.PI / 2;
    stageSnow.scale.set(1.05, 0.42, 0.64);
    stageSnow.position.set(0, 0.004, 0);
    stage.add(stageSnow);
    const stageTop = 0.04;

    const skinMats = [std(0xe0b08a, { roughness: 0.75 }), std(0xc78f68, { roughness: 0.75 }), std(0xeac3a0, { roughness: 0.75 }), std(0x9a6a4b, { roughness: 0.75 })];
    const musicianCoats = [std(0x5b2c3a, { roughness: 0.85 }), std(0x2e4a3d, { roughness: 0.85 }), std(0x3a4e6b, { roughness: 0.85 }), std(0x7a4a25, { roughness: 0.85 })];
    const musicianHats = [std(0x232020, { roughness: 0.82 }), std(0x813036, { roughness: 0.86 }), std(0x2d4a3c, { roughness: 0.86 }), std(0x3c2c4b, { roughness: 0.86 })];
    const fiddleMat = std(0x9a5a2b, { roughness: 0.45, envMapIntensity: 0.8 });
    const drumMat = std(0x8c2a2a, { roughness: 0.6 });
    const drumSkinMat = std(0xe8dcc0, { roughness: 0.78 });
    const bowMat = std(0xd9c7a2, { roughness: 0.8 });

    const bandAnims = [];
    const bandRigs = [];
    // Person height inside stage space (stage itself is scaled 1.46).
    const BAND_UNIT = (PERSON_UNIT * 0.92) / 1.46;

    function makeMusician({ lx, coatIdx, hatMat, instrument, seed }) {
      const rig = createPersonRig({
        coat: musicianCoats[coatIdx % musicianCoats.length],
        hatMat,
        hatStyle: instrument === 'fiddle' || instrument === 'accordion' ? 'lady' : 'top',
        formal: 'band',
        skin: skinMats[seed % skinMats.length],
        hair: hairMats[seed % hairMats.length],
        snowFace: false,
        seed
      });
      const g = rig.group;
      g.position.set(lx, stageTop, 0);
      g.rotation.y = 0.06 * (seed % 2 ? 1 : -1);
      g.scale.setScalar(BAND_UNIT);
      stage.add(g);
      bandRigs.push(g);
      const J = rig.joints;

      if (instrument === 'fiddle') {
        // Fiddle tucked under the chin, held by the raised left hand.
        const fiddle = new THREE.Mesh(rbox(0.07, 0.1, 0.03, 0.02, 2), fiddleMat);
        fiddle.position.set(-0.045, 0.3, 0.085);
        fiddle.rotation.set(0.12, 0.3, 0.9);
        g.add(fiddle);
        const neckF = new THREE.Mesh(rbox(0.022, 0.13, 0.018, 0.006, 1), fiddleMat);
        neckF.position.set(-0.105, 0.33, 0.085);
        neckF.rotation.z = 0.9;
        g.add(neckF);
        J.armL.rotation.set(-1.22, 0, -0.48);
        J.armLElbow.rotation.set(-1.25, 0, 0.35);
        // Bow held in the right hand, angled across the strings.
        const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.27, 5), bowMat);
        bow.position.set(0, -0.23, 0.06);
        bow.rotation.x = 1.1;
        bow.rotation.z = 0.25;
        J.armRElbow.add(bow);
        const bowHair = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.26, 4), snowPlain);
        bowHair.position.set(0, -0.225, 0.046);
        bowHair.rotation.x = 1.1;
        bowHair.rotation.z = 0.25;
        J.armRElbow.add(bowHair);
        bandAnims.push({ type: 'fiddle', rig, phase: 0 });
      } else if (instrument === 'accordion') {
        // Accordion held in front; the bellows pump with both arms.
        const acc = new THREE.Group();
        acc.position.set(0, 0.2, 0.1);
        g.add(acc);
        const blockL = new THREE.Mesh(rbox(0.038, 0.085, 0.06, 0.01, 1), std(0x8c2228, { roughness: 0.5 }));
        blockL.position.x = -0.045;
        acc.add(blockL);
        const blockR = new THREE.Mesh(rbox(0.038, 0.085, 0.06, 0.01, 1), std(0x8c2228, { roughness: 0.5 }));
        blockR.position.x = 0.045;
        acc.add(blockR);
        const bellows = new THREE.Mesh(rbox(0.07, 0.075, 0.052, 0.004, 1), std(0xe0c48a, { roughness: 0.75 }));
        acc.add(bellows);
        bandAnims.push({ type: 'accordion', rig, bellows, phase: 0.4 });
      } else if (instrument === 'drum') {
        // Snare drum on a stand in front; sticks in both hands.
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.13, 6), ironMat);
        stand.position.set(0, 0.1, 0.11);
        g.add(stand);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.052, 16), drumMat);
        drum.position.set(0, 0.185, 0.11);
        drum.rotation.x = 0.32;
        g.add(drum);
        const skin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.006, 16), drumSkinMat);
        skin.position.set(0, 0.189, 0.118);
        skin.rotation.x = 0.32;
        g.add(skin);
        for (const s of [-1, 1]) {
          const elbow = s < 0 ? J.armLElbow : J.armRElbow;
          const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0035, 0.17, 5), bowMat);
          stick.position.set(0, -0.19, 0.09);
          stick.rotation.x = 1.25;
          stick.rotation.z = s * 0.3;
          elbow.add(stick);
        }
        bandAnims.push({ type: 'drum', rig, phase: 0 });
      } else {
        // Horn player: trumpet at the lips, both hands raised.
        const trumpet = new THREE.Group();
        trumpet.position.set(0, 0.1, 0.085);
        trumpet.rotation.x = -0.12;
        g.add(trumpet);
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.17, 8), brassMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.z = 0.05;
        trumpet.add(tube);
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.065, 12, 1, true), brassMat);
        bell.rotation.x = -Math.PI / 2;
        bell.position.z = 0.16;
        trumpet.add(bell);
        bandAnims.push({ type: 'horn', rig, phase: 1.1 });
      }
      return rig;
    }

    makeMusician({ lx: -0.115, coatIdx: 0, hatMat: musicianHats[0], instrument: 'fiddle', seed: 1 });
    makeMusician({ lx: 0.0, coatIdx: 2, hatMat: musicianHats[2], instrument: 'drum', seed: 3 });
    makeMusician({ lx: 0.115, coatIdx: 3, hatMat: musicianHats[3], instrument: 'horn', seed: 4 });

    /* ---------------- Jointed formal snow couples waltzing ---------------- */

    const couples = [];
    function addCouple({ x, z, rotY, phase = 0, scale = 0.95, variant = 0 }) {
      const couple = new THREE.Group();
      const baseY = Math.max(groundAt(x, z), PLAZA.y) + 0.004;
      couple.position.set(x, baseY, z);
      couple.rotation.y = rotY;

      const unit = PERSON_UNIT * scale;
      const gent = createPersonRig({
        snowFace: true,
        coat: snowmanCoats[variant ? 2 : 0],
        hatMat: snowmanHatMats[variant ? 2 : 0],
        hatStyle: 'top',
        formal: 'tux',
        seed: 2 + variant * 3,
        scarf: snowmanScarves[variant ? 1 : 0]
      });
      gent.group.scale.setScalar(unit);
      gent.group.position.set(-0.105, 0, 0.02);
      gent.group.rotation.y = 0.75;

      const lady = createPersonRig({
        snowFace: true,
        coat: snowmanCoats[variant ? 0 : 1],
        gown: gownMats[variant ? 0 : 1],
        hatMat: snowmanHatMats[variant ? 1 : 2],
        hatStyle: 'lady',
        formal: 'gown',
        seed: 3 + variant * 3,
        scarf: snowmanScarves[variant ? 2 : 1]
      });
      lady.group.scale.setScalar(unit * 0.96);
      lady.group.position.set(0.105, 0, -0.02);
      lady.group.rotation.y = -0.75;

      // Classic waltz hold: his right hand at her back, his left holding her
      // right hand out to the side, her left hand resting on his shoulder.
      const g = gent.joints;
      const l = lady.joints;
      g.armR.rotation.set(-0.25, 0, 1.0);
      g.armRElbow.rotation.set(-0.55, 0, -0.35);
      g.armL.rotation.set(-0.85, 0, -0.36);
      g.armLElbow.rotation.set(-0.45, 0, 0.2);
      l.armL.rotation.set(-1.0, 0, 0.42);
      l.armLElbow.rotation.set(-1.15, 0, -0.4);
      l.armR.rotation.set(-0.78, 0, 0.52);
      l.armRElbow.rotation.set(-0.4, 0, -0.15);

      couple.add(gent.group, lady.group);
      couple.userData = { baseX: x, baseZ: z, baseY, baseRot: rotY, phase, gent, lady };
      group.add(couple);
      couples.push(couple);
      return couple;
    }
    addCouple({ x: 0.0, z: 0.44, rotY: 0.38, phase: 0, scale: 0.95, variant: 0 });
    addCouple({ x: -0.17, z: 0.17, rotY: -0.4, phase: 2.1, scale: 0.9, variant: 1 });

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

      // The band plays in rhythm (about 108 beats a minute) with jointed
      // arms, elbows, knees and heads instead of sliding whole figures.
      const beat = time * 1.8 * Math.PI;
      for (const anim of bandAnims) {
        const J = anim.rig.joints;
        const sway = Math.sin(beat * 0.5 + anim.phase);
        J.hips.position.y = 0.52 + 0.009 * Math.abs(Math.sin(beat + anim.phase));
        J.hips.rotation.z = sway * 0.045;
        J.torso.rotation.y = sway * 0.1;
        J.torso.rotation.x = 0.02 + 0.03 * Math.abs(Math.sin(beat * 0.5 + anim.phase));
        J.legL.rotation.x = -0.06 * Math.max(0, Math.sin(beat + anim.phase));
        J.legR.rotation.x = 0.05 * Math.max(0, Math.sin(beat + anim.phase + 0.5));
        J.legLKnee.rotation.x = 0.16 * Math.max(0, Math.sin(beat + anim.phase));
        J.legRKnee.rotation.x = 0.13 * Math.max(0, Math.sin(beat + anim.phase + 0.5));

        if (anim.type === 'fiddle') {
          // Long, clear bow strokes at double time; chin and head keep time.
          const stroke = Math.sin(beat * 2.0);
          J.armR.rotation.x = -0.42 + 0.2 * stroke;
          J.armR.rotation.z = 0.42 + 0.42 * stroke;
          J.armRElbow.rotation.x = -1.05 + 0.45 * stroke;
          J.armRElbow.rotation.z = 0.28 * stroke;
          J.head.rotation.z = 0.2 + 0.05 * Math.sin(beat * 0.5);
          J.head.rotation.x = 0.08 + 0.035 * Math.sin(beat * 2.0);
        } else if (anim.type === 'accordion') {
          // Both arms squeeze the bellows in and out; head dips with the tune.
          const pump = 0.5 + 0.5 * Math.sin(beat * 1.5 + 0.4);
          J.armL.rotation.set(-0.95 - 0.14 * pump, 0, -0.3 + 0.06 * pump);
          J.armR.rotation.set(-0.95 - 0.14 * (1 - pump), 0, 0.3 - 0.06 * (1 - pump));
          J.armLElbow.rotation.x = -1.0 - 0.1 * pump;
          J.armRElbow.rotation.x = -1.0 - 0.1 * (1 - pump);
          J.head.rotation.x = 0.14 + 0.1 * Math.sin(beat * 0.5 + 0.4);
          J.head.rotation.z = 0.1 * Math.sin(beat * 0.5);
          anim.bellows.scale.x = 0.72 + 1.0 * pump;
        } else if (anim.type === 'drum') {
          // Alternating stick hits; shoulders and elbows drive the motion.
          const hitL = Math.max(0, Math.sin(beat * 2.0));
          const hitR = Math.max(0, Math.sin(beat * 2.0 + Math.PI));
          J.armL.rotation.set(-0.55 - 0.4 * hitL, 0, -0.24);
          J.armR.rotation.set(-0.55 - 0.4 * hitR, 0, 0.24);
          J.armLElbow.rotation.set(-0.95 - 0.5 * hitL, 0, 0.12);
          J.armRElbow.rotation.set(-0.95 - 0.5 * hitR, 0, -0.12);
          J.head.rotation.x = 0.1 * Math.sin(beat * 2.0);
          J.head.rotation.z = 0.06 * Math.sin(beat * 0.5);
        } else if (anim.type === 'horn') {
          // Arms hold the trumpet to the lips; knees bounce and head nods.
          const pulse = 0.5 + 0.5 * Math.sin(beat);
          J.armL.rotation.set(-1.12, 0, -0.52);
          J.armR.rotation.set(-1.12, 0, 0.52);
          J.armLElbow.rotation.x = -1.38;
          J.armRElbow.rotation.x = -1.38;
          J.head.rotation.x = -0.16 + 0.17 * Math.sin(beat + 0.6);
          J.head.rotation.z = 0.08 * Math.sin(beat * 0.5);
          J.hips.rotation.z = sway * 0.08;
          J.torso.rotation.x = -0.03 - 0.06 * pulse;
        }
      }

      // Snow couples waltz with jointed steps, swaying torsos and dipping heads.
      for (const couple of couples) {
        const { baseX, baseZ, baseY, baseRot, phase, gent, lady } = couple.userData;
        const waltz = time * 1.15 + phase;
        couple.rotation.y = baseRot + Math.sin(waltz * 0.5) * 0.62;
        couple.rotation.z = Math.sin(waltz) * 0.032;
        couple.position.x = baseX + Math.sin(waltz * 0.5) * 0.03;
        couple.position.z = baseZ + Math.cos(waltz * 0.5) * 0.022;
        couple.position.y = baseY + Math.abs(Math.sin(waltz)) * 0.006;

        const g = gent.joints;
        const l = lady.joints;
        const step = Math.sin(waltz);
        const stepL = Math.sin(waltz + 1.2);
        const lift = Math.abs(Math.sin(waltz * 0.5));
        g.hips.position.y = 0.52 + 0.012 * lift;
        l.hips.position.y = 0.52 + 0.01 * Math.abs(Math.sin(waltz * 0.5 + 0.5));
        g.hips.rotation.z = step * 0.06;
        l.hips.rotation.z = -step * 0.05;
        g.torso.rotation.y = Math.sin(waltz) * 0.12;
        l.torso.rotation.y = -Math.sin(waltz + 0.4) * 0.09;
        g.torso.rotation.x = 0.03 + 0.05 * lift;
        l.torso.rotation.x = -0.02 - 0.04 * lift;
        g.head.rotation.z = 0.1 + 0.05 * Math.sin(waltz * 0.5);
        g.head.rotation.y = 0.16 + 0.06 * step;
        l.head.rotation.z = -0.08 - 0.06 * Math.sin(waltz * 0.5 + 0.4);
        l.head.rotation.y = -0.16 - 0.06 * step;
        // Stepping legs with bent knees.
        g.legL.rotation.x = -0.24 * Math.max(0, step);
        g.legR.rotation.x = 0.2 * Math.max(0, -step);
        g.legLKnee.rotation.x = 0.34 * Math.max(0, step);
        g.legRKnee.rotation.x = 0.28 * Math.max(0, -step);
        l.legL.rotation.x = -0.16 * Math.max(0, stepL);
        l.legR.rotation.x = 0.14 * Math.max(0, -stepL);
        l.legLKnee.rotation.x = 0.22 * Math.max(0, stepL);
        l.legRKnee.rotation.x = 0.18 * Math.max(0, -stepL);
        // Arms breathe gently around the dance hold.
        g.armL.rotation.z = -0.36 + 0.04 * Math.sin(waltz);
        l.armR.rotation.z = 0.52 + 0.05 * Math.sin(waltz + 0.7);
        g.armRElbow.rotation.x = -0.55 + 0.06 * step;
      }

      // Chimney smoke drifts up and fades.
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

    const dynamic = new Set([...couples, star, ...bandRigs]);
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
