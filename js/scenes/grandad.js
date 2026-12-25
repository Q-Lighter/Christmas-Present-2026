import * as THREE from 'three';
import { TAU, mulberry32 } from '../utils/math.js';
import { mergeStaticMeshes } from '../utils/merge.js';
import {
  rbox, std, glowMat, snowMat, limb, makeCanvas, canvasTexture,
  createBoughTexture, createReedTexture, createTwigTexture,
  createKnitSet, createPaintedWoodSet, createRoofTileSet, createIceTexture,
  createSnowBasin, createDetailedPine, createReedCluster, createFrostShrub, resetMaterialCache
} from './kit.js';

const UP = new THREE.Vector3(0, 1, 0);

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

function makeFishTexture(mobile) {
  const W = mobile ? 96 : 144;
  const H = mobile ? 64 : 96;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  // Back (top) to belly (bottom).
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#5f5a28');
  g.addColorStop(0.26, '#b9762b');
  g.addColorStop(0.55, '#e59a45');
  g.addColorStop(0.8, '#f4d29b');
  g.addColorStop(1, '#fbf0d8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Scales.
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 14; col++) {
      const x = col * (W / 13) + (row % 2 ? W / 26 : 0);
      const y = row * (H / 9);
      ctx.strokeStyle = `rgba(70, 36, 12, ${0.16 + ((row + col) % 3) * 0.05})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, H * 0.065, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  // Dark speckles on the back and a pink side stripe.
  const rnd = mulberry32(3301);
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(52, 30, 10, ${0.2 + rnd() * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(rnd() * W, rnd() * H * 0.34, 1.4 + rnd() * 2, 1 + rnd(), 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(225, 96, 74, 0.34)';
  ctx.fillRect(0, H * 0.48, W, H * 0.10);
  return canvasTexture(canvas, { srgb: true, wrap: THREE.RepeatWrapping, anisotropy: 4 });
}

/**
 * Globe One — Grandad.
 * A frozen fishery lake in a globe that is filled edge to edge with snow:
 * a detailed fisherman on a wooden stool, layered snow-laden pines, alpha
 * reeds and frosty shrubs, a cracked ice lake with a clear flow-map hole,
 * and a scaled fish that leaps and splashes back through it.
 */
export default {
  id: 'grandad',
  label: 'Grandad',
  placeholder: false,

  create({ mats, mobile = false } = {}) {
    resetMaterialCache();
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;
    const rnd = mulberry32(7319);

    const TOP = -0.5;
    const ICE_Y = -0.459;
    const LAKE = { x: 0.12, z: -0.02, rx: 0.72, rz: 0.52 };
    const HOLE = { x: -0.10, z: 0.30, r: 0.165 };

    /* ---------------- Materials and procedural textures ---------------- */

    const boughA = boughMaterial(createBoughTexture(mobile, 0));
    const boughB = boughMaterial(createBoughTexture(mobile, 1));
    const barkMat = std(0x4a3122, {
      roughness: 0.96,
      bumpMap: createKnitSet('#4a3122', '#2f1f15', mobile).bumpMap,
      bumpScale: 0.02,
      envMapIntensity: 0.3
    });
    barkMat.bumpMap.repeat.set(2, 5);
    const coreMat = std(0x153326, { roughness: 0.95, envMapIntensity: 0.3 });
    const snowKnit = createKnitSet('#f1f5ff', '#d5e2f4', mobile);
    const snowGroundMat = snowMat({
      vertexColors: true,
      bumpMap: snowKnit.bumpMap,
      normalMap: snowKnit.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      bumpScale: 0.016,
      roughness: 0.88
    });
    snowGroundMat.bumpMap.repeat.set(6, 6);
    snowGroundMat.normalMap.repeat.set(6, 6);
    const snowPlainMat = snowMat({ roughness: 0.84 });
    const darkWood = std(0x3a2417, { roughness: 0.86 });
    const iceRimMat = std(0xe8f3fb, { roughness: 0.26, envMapIntensity: 0.7 });

    /* ---------------- Snow basin filling the bottom of the globe ---------------- */

    const footprints = [
      { x: -0.60, z: 0.08, r: 0.36, s: 0.5 },   // stool and fisherman
      { x: 0.66, z: -0.31, r: 0.34, s: 0.42 },  // shanty
      { x: 0.26, z: 0.16, r: 0.09, s: 0.32 },   // lantern
      { x: -0.70, z: -0.32, r: 0.27, s: 0.36 }, // pines
      { x: -0.38, z: -0.62, r: 0.27, s: 0.36 },
      { x: 0.22, z: -0.72, r: 0.26, s: 0.34 },
      { x: -0.10, z: -0.82, r: 0.21, s: 0.32 },
      { x: -0.80, z: 0.10, r: 0.23, s: 0.34 },
      { x: 0.80, z: -0.22, r: 0.23, s: 0.32 },
      { x: -0.50, z: 0.62, r: 0.13, s: 0.26 },  // shrubs
      { x: 0.44, z: 0.64, r: 0.13, s: 0.26 },
      { x: 0.02, z: 0.74, r: 0.11, s: 0.24 },
      { x: -0.86, z: 0.28, r: 0.11, s: 0.24 }
    ];
    // Contact shadow ring along the lake shore.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      footprints.push({ x: LAKE.x + Math.cos(a) * LAKE.rx * 1.03, z: LAKE.z + Math.sin(a) * LAKE.rz * 1.03, r: 0.065, s: 0.32 });
    }

    const basin = createSnowBasin({
      radius: 1.16,
      topY: TOP,
      amp: 0.024,
      seed: 11,
      footprints,
      mobile,
      material: snowGroundMat
    });
    group.add(basin.mesh);
    const groundAt = basin.heightAt;

    /* ---------------- Cracked ice lake with baked reflection ---------------- */

    const iceTexture = createIceTexture(mobile, 31);
    const iceMaterial = mobile
      ? new THREE.MeshStandardMaterial({
          map: iceTexture,
          color: 0xb6d8ee,
          roughness: 0.3,
          metalness: 0.04,
          emissive: new THREE.Color(0x0c2c49),
          emissiveIntensity: 0.4,
          envMapIntensity: 0.35
        })
      : new THREE.MeshPhysicalMaterial({
          map: iceTexture,
          color: 0xb6d8ee,
          roughness: 0.2,
          metalness: 0.04,
          emissive: new THREE.Color(0x0c2c49),
          emissiveIntensity: 0.4,
          clearcoat: 0.85,
          clearcoatRoughness: 0.14,
          envMapIntensity: 0.65
        });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(1, mobile ? 40 : 64), iceMaterial);
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(LAKE.rx, LAKE.rz, 1);
    lake.position.set(LAKE.x, ICE_Y, LAKE.z);
    lake.receiveShadow = false;
    group.add(lake);

    // Thin snow shoreline hugging the ice (part of the snow basin, not a disc).
    const shoreGeo = new THREE.TorusGeometry(1, 0.02, mobile ? 6 : 8, mobile ? 44 : 64);
    const shore = new THREE.Mesh(shoreGeo, snowPlainMat);
    shore.rotation.x = Math.PI / 2;
    shore.scale.set(LAKE.rx, LAKE.rz, 1);
    shore.position.set(LAKE.x, ICE_Y - 0.004, LAKE.z);
    group.add(shore);

    /* ---------------- Flow-map style water in the ice hole ---------------- */

    const waterMat = new THREE.ShaderMaterial({
      name: 'IceHoleWater',
      uniforms: {
        uTime: { value: 0 }
      },
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          // Two flowing ripple layers drift in different directions.
          vec2 f1 = vec2(vUv.x * 8.0 + uTime * 0.42, vUv.y * 10.0 - uTime * 0.31);
          vec2 f2 = vec2(vUv.x * 13.0 - uTime * 0.27, vUv.y * 7.0 + uTime * 0.36);
          float flow = sin(f1.x + sin(f1.y * 1.3)) * 0.5 + 0.5;
          float flow2 = sin(f2.y + cos(f2.x * 1.1)) * 0.5 + 0.5;
          float rings = 0.5 + 0.5 * sin(r * 15.0 - uTime * 2.1 + sin(ang * 3.0 + uTime * 0.5) * 0.7);
          vec3 col = mix(vec3(0.005, 0.024, 0.05), vec3(0.02, 0.085, 0.14), flow * 0.5 + flow2 * 0.2);
          col += vec3(0.19, 0.31, 0.42) * smoothstep(0.74, 0.99, r) * 0.42;
          col += vec3(0.32, 0.24, 0.13) * (1.0 - smoothstep(0.0, 0.78, r)) * 0.14;
          col += vec3(0.5, 0.66, 0.8) * smoothstep(0.7, 1.0, rings) * 0.075 * (1.0 - smoothstep(0.4, 1.0, r));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const holeWater = new THREE.Mesh(new THREE.CircleGeometry(HOLE.r, mobile ? 28 : 40), waterMat);
    holeWater.rotation.x = -Math.PI / 2;
    holeWater.position.set(HOLE.x, ICE_Y + 0.002, HOLE.z);
    group.add(holeWater);

    // Clear, thick ice lip around the opening.
    const holeRim = new THREE.Mesh(
      new THREE.RingGeometry(HOLE.r * 0.97, HOLE.r * 1.22, mobile ? 30 : 44),
      std(0xe9f4fc, { roughness: 0.22, envMapIntensity: 0.9 })
    );
    holeRim.rotation.x = -Math.PI / 2;
    holeRim.position.set(HOLE.x, ICE_Y + 0.004, HOLE.z);
    group.add(holeRim);
    const holeLip = new THREE.Mesh(
      new THREE.TorusGeometry(HOLE.r * 1.22, 0.018, mobile ? 6 : 8, mobile ? 26 : 40),
      snowPlainMat
    );
    holeLip.rotation.x = Math.PI / 2;
    holeLip.scale.set(1, 0.82, 1);
    holeLip.position.set(HOLE.x, ICE_Y + 0.006, HOLE.z);
    group.add(holeLip);

    /* ---------------- Bobber, glow and ripple ---------------- */

    const bobber = new THREE.Group();
    bobber.position.set(HOLE.x + 0.02, ICE_Y + 0.022, HOLE.z + 0.018);
    const bobTop = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 10), glowMat(2.3, 0.54, 0.18));
    bobTop.scale.y = 0.85;
    bobber.add(bobTop);
    const bobBottom = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), snowMat({ color: 0xfff8ee }));
    bobBottom.position.y = -0.009;
    bobBottom.scale.y = 0.8;
    bobber.add(bobBottom);
    const bobStick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.036, 6), std(0x2a1a10));
    bobStick.position.y = 0.024;
    bobber.add(bobStick);
    group.add(bobber);

    let bobberHalo = null;
    if (glowTexture) {
      bobberHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      bobberHalo.position.copy(bobber.position);
      bobberHalo.scale.set(0.17, 0.17, 1);
      group.add(bobberHalo);
    }

    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xdcefff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide
    });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.036, 0.045, 24), rippleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(bobber.position.x, ICE_Y + 0.005, bobber.position.z);
    group.add(ripple);

    /* ---------------- Fisherman on a wooden stool ---------------- */

    const sx = -0.60;
    const sz = 0.08;
    const G = groundAt(sx, sz);
    const fisher = new THREE.Group();
    fisher.position.set(sx, G, sz);
    fisher.rotation.y = -0.415; // forward (+x) aims straight at the hole
    // Reference scale: the seated fisherman reads about one adult height.
    fisher.scale.setScalar(1.05);
    group.add(fisher);

    const knitBeanie = createKnitSet('#6e1f25', '#a84545', mobile);
    const knitScarf = createKnitSet('#d7c5a2', '#f2e6cc', mobile);
    const knitMitt = createKnitSet('#7b2a24', '#ad4a3d', mobile);
    const coatBump = createKnitSet('#2f4a3b', '#243a2e', mobile).bumpMap;
    coatBump.repeat.set(4, 4);

    const coat = std(0x2f4a3b, { roughness: 0.9, bumpMap: coatBump, bumpScale: 0.02, envMapIntensity: 0.45 });
    const coatDark = std(0x22362b, { roughness: 0.92, envMapIntensity: 0.4 });
    const trousers = std(0x39352e, { roughness: 0.94 });
    const leatherBoot = std(0x2a1a11, { roughness: 0.62, envMapIntensity: 0.7 });
    const soleMat = std(0x140d09, { roughness: 0.86 });
    const furCream = std(0xdccbaa, { roughness: 0.97 });
    const scarfRed = std(0xb7322c, { roughness: 0.85, bumpMap: knitScarf.bumpMap, bumpScale: 0.022, emissive: 0x3a0c08, emissiveIntensity: 0.3 });
    const beanieMat = std(0x84262c, { roughness: 0.93, map: knitBeanie.map, bumpMap: knitBeanie.bumpMap, bumpScale: 0.03, emissive: 0x260708, emissiveIntensity: 0.22 });
    const creamKnit = std(0xd8c7a4, { roughness: 0.96, map: knitScarf.map, bumpMap: knitScarf.bumpMap, bumpScale: 0.028 });
    const mittMat = std(0x8c3a2e, { roughness: 0.92, map: knitMitt.map, bumpMap: knitMitt.bumpMap, bumpScale: 0.026 });
    const skinMat = std(0xdaa27b, { roughness: 0.72 });
    const noseMat = std(0xd68c6f, { roughness: 0.7 });
    const cheekMat = std(0xd98877, { roughness: 0.8 });
    const beardMat = std(0xe4e2dc, { roughness: 0.95 });
    const eyeWhiteMat = std(0xf6f3ea, { roughness: 0.35 });
    const eyeDarkMat = std(0x1b130d, { roughness: 0.3 });
    const brassMat = std(0xc99b55, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.2 });
    const stoolWood = createPaintedWoodSet({ w: 96, h: 96, base: '#7a4d2a', dark: '#3d2414', planks: 4, horizontal: false, seed: 4 });
    const stoolMat = std(0xffffff, { map: stoolWood.map, roughness: 0.8, envMapIntensity: 0.45 });
    const rodWood = std(0x4a2c17, { roughness: 0.5, envMapIntensity: 0.65 });
    const corkMat = std(0x9a6f42, { roughness: 0.88 });

    // Stool: round seat, three splayed legs, ring brace.
    const stool = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.082, 0.026, 20), stoolMat);
    seat.position.set(0, 0.114, 0);
    seat.castShadow = true;
    stool.add(seat);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      const top = new THREE.Vector3(Math.cos(a) * 0.05, 0.104, Math.sin(a) * 0.05);
      const foot = new THREE.Vector3(Math.cos(a) * 0.082, 0.004, Math.sin(a) * 0.082);
      stool.add(limb(top, foot, 0.011, stoolMat, 7, 0.009));
    }
    stool.add(new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.007, 6, 20), darkWood).rotateX(Math.PI / 2));
    fisher.add(stool);

    // Seated legs: thighs, knees, trouser cuffs and detailed boots.
    for (const side of [-1, 1]) {
      const z = side * 0.036;
      const hip = new THREE.Vector3(0.012, 0.148, z);
      const knee = new THREE.Vector3(0.132, 0.155, z * 1.18);
      const ankle = new THREE.Vector3(0.165, 0.034, z * 1.16);
      fisher.add(limb(hip, knee, 0.041, trousers, 9, 0.037));
      fisher.add(limb(knee, ankle, 0.034, trousers, 9, 0.029));
      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), trousers);
      kneeCap.position.copy(knee);
      kneeCap.scale.set(0.9, 0.9, 0.9);
      fisher.add(kneeCap);
      // Trouser cuff.
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.039, 0.036, 10), coatDark);
      cuff.rotation.z = Math.PI / 2;
      cuff.position.set(0.157, 0.046, z * 1.16);
      fisher.add(cuff);
      // Boot: upper, toe box, rounded toe cap, sole and tread, lace bars.
      const boot = new THREE.Group();
      boot.position.set(0.175, 0.035, side * 0.044);
      const upper = new THREE.Mesh(rbox(0.07, 0.078, 0.066, 0.02, 3), leatherBoot);
      upper.position.set(-0.01, 0.002, 0);
      boot.add(upper);
      const foot = new THREE.Mesh(rbox(0.105, 0.052, 0.068, 0.02, 3), leatherBoot);
      foot.position.set(0.038, -0.018, 0);
      boot.add(foot);
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), leatherBoot);
      toe.scale.set(1.0, 0.72, 1.0);
      toe.position.set(0.083, -0.017, 0);
      boot.add(toe);
      const sole = new THREE.Mesh(rbox(0.155, 0.018, 0.074, 0.007, 2), soleMat);
      sole.position.set(0.03, -0.047, 0);
      boot.add(sole);
      const heel = new THREE.Mesh(rbox(0.05, 0.016, 0.072, 0.005, 1), soleMat);
      heel.position.set(-0.022, -0.06, 0);
      boot.add(heel);
      for (let l = 0; l < 3; l++) {
        const lace = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.045, 5), std(0xd9c7a2, { roughness: 0.8 }));
        lace.rotation.x = Math.PI / 2;
        lace.rotation.z = (l % 2 ? 1 : -1) * 0.4;
        lace.position.set(0.002 + l * 0.02, 0.02, 0);
        boot.add(lace);
      }
      fisher.add(boot);
    }

    // Parka torso: padded body, flared hem, belt, buttons, pockets and fold ridges.
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 12 : 18, mobile ? 9 : 14), coat);
    torso.scale.set(0.118, 0.155, 0.138);
    torso.position.set(0.025, 0.285, 0);
    torso.rotation.z = -0.14;
    torso.castShadow = false;
    fisher.add(torso);

    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.145, 0.115, mobile ? 12 : 18, 2, true), coatDark);
    hem.scale.z = 1.12;
    hem.position.set(0.005, 0.175, 0);
    hem.rotation.z = -0.05;
    hem.castShadow = false;
    fisher.add(hem);

    // Coat folds: soft ridges on the back, sides and front placket.
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      const fold = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.115 + (i % 2) * 0.03, 2, 5), coatDark);
      fold.position.set(0.005 + Math.cos(a) * 0.135, 0.175 + (i % 2) * 0.012, Math.sin(a) * 0.152);
      fold.rotation.z = 0.08 * Math.sin(a * 2);
      fold.rotation.x = Math.cos(a) * 0.18;
      fisher.add(fold);
    }
    // Diagonal shoulder fold and a soft chest seam.
    const chestFold = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.13, 2, 5), coatDark);
    chestFold.position.set(0.138, 0.275, 0.06);
    chestFold.rotation.set(0.25, 0.25, -0.52);
    fisher.add(chestFold);
    const backFold = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.14, 2, 5), coatDark);
    backFold.position.set(-0.095, 0.29, 0.03);
    backFold.rotation.set(0.2, -0.2, 0.42);
    fisher.add(backFold);

    // Belt with brass buckle.
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.136, 0.03, mobile ? 14 : 20, 1, true), std(0x2a1b12, { roughness: 0.7 }));
    belt.scale.z = 1.12;
    belt.position.set(0.008, 0.212, 0);
    belt.rotation.z = -0.08;
    fisher.add(belt);
    const buckle = new THREE.Mesh(rbox(0.02, 0.032, 0.042, 0.006, 2), brassMat);
    buckle.position.set(0.139, 0.212, 0.006);
    buckle.rotation.z = -0.08;
    fisher.add(buckle);

    // Button placket and pockets.
    for (let i = 0; i < 4; i++) {
      const button = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), brassMat);
      button.scale.z = 0.45;
      button.position.set(0.127 - i * 0.006, 0.245 + i * 0.04, 0.045 - i * 0.004);
      fisher.add(button);
    }
    for (const z of [-0.075, 0.075]) {
      const pocket = new THREE.Mesh(rbox(0.06, 0.05, 0.018, 0.008, 2), coatDark);
      pocket.position.set(0.09, 0.2, z);
      pocket.rotation.y = z < 0 ? -0.55 : 0.55;
      fisher.add(pocket);
      const flap = new THREE.Mesh(rbox(0.064, 0.018, 0.02, 0.006, 2), coat);
      flap.position.set(0.097, 0.225, z);
      flap.rotation.y = z < 0 ? -0.55 : 0.55;
      fisher.add(flap);
    }

    // Fur collar around the neck.
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.026, 8, mobile ? 16 : 24), furCream);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.rotation.y = -0.1;
    collarRing.scale.set(1.12, 0.96, 0.95);
    collarRing.position.set(0.035, 0.408, 0);
    fisher.add(collarRing);

    // Arms: near arm grips the rod, far arm steadies the reel.
    const shoulderN = new THREE.Vector3(0.02, 0.385, 0.105);
    const elbowN = new THREE.Vector3(0.125, 0.3, 0.135);
    const handN = new THREE.Vector3(0.228, 0.335, 0.096);
    const shoulderF = new THREE.Vector3(0.02, 0.385, -0.098);
    const elbowF = new THREE.Vector3(0.115, 0.29, -0.115);
    const handF = new THREE.Vector3(0.2, 0.292, -0.02);

    for (const [sh, el, ha, zSide] of [[shoulderN, elbowN, handN, 1], [shoulderF, elbowF, handF, -1]]) {
      fisher.add(limb(sh, el, 0.047, coat, 9, 0.042));
      fisher.add(limb(el, ha, 0.04, coatDark, 9, 0.034));
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), coat);
      shoulderCap.position.copy(sh);
      fisher.add(shoulderCap);
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), coatDark);
      elbowCap.position.copy(el);
      fisher.add(elbowCap);
      // Sleeve wrinkle rings and fur cuff.
      for (const t of [0.34, 0.56]) {
        const p = new THREE.Vector3().lerpVectors(el, ha, t);
        const dir = new THREE.Vector3().subVectors(ha, el);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 5, 12), coat);
        ring.position.copy(p);
        ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
        fisher.add(ring);
      }
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.011, 6, 14), furCream);
      cuff.position.copy(ha).lerp(el, 0.08);
      cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3().subVectors(ha, el).normalize());
      fisher.add(cuff);
      // Mitten with thumb.
      const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), mittMat);
      mitten.scale.set(1.05, 0.92, 0.92);
      mitten.position.copy(ha).add(new THREE.Vector3(0.006, 0.002, 0));
      fisher.add(mitten);
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.022, 2, 5), mittMat);
      thumb.position.copy(ha).add(new THREE.Vector3(0.012, 0.02, zSide * 0.022));
      thumb.rotation.z = -0.6;
      thumb.rotation.x = zSide * 0.5;
      fisher.add(thumb);
    }

    // Head, face, beard, knitted beanie and scarf.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.066, mobile ? 14 : 20, mobile ? 11 : 16), skinMat);
    head.scale.set(1.0, 1.06, 0.94);
    head.position.set(0.055, 0.472, 0);
    fisher.add(head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.06, 10), skinMat);
    neck.position.set(0.04, 0.415, 0);
    fisher.add(neck);
    // Ears.
    for (const z of [-0.061, 0.061]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), skinMat);
      ear.scale.set(0.65, 1.0, 0.5);
      ear.position.set(0.045, 0.474, z);
      fisher.add(ear);
    }
    // Eyes, irises, brows.
    for (const z of [-0.025, 0.025]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), eyeWhiteMat);
      eye.scale.set(0.55, 1.0, 0.85);
      eye.position.set(0.108, 0.487, z);
      fisher.add(eye);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 8, 6), eyeDarkMat);
      iris.scale.set(0.55, 1.0, 1.0);
      iris.position.set(0.115, 0.486, z);
      fisher.add(iris);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.024, 2, 4), beardMat);
      brow.rotation.x = Math.PI / 2;
      brow.rotation.z = z > 0 ? 0.18 : -0.18;
      brow.position.set(0.109, 0.507, z);
      fisher.add(brow);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), cheekMat);
      cheek.scale.set(0.5, 0.85, 1.0);
      cheek.position.set(0.102, 0.463, z * 1.4);
      fisher.add(cheek);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 10, 8), noseMat);
    nose.scale.set(1.12, 0.92, 0.9);
    nose.position.set(0.122, 0.474, 0);
    fisher.add(nose);

    // Full grey beard, moustache and sideburns built from soft tufts.
    const beardMain = new THREE.Mesh(new THREE.SphereGeometry(0.056, mobile ? 10 : 14, mobile ? 8 : 12), beardMat);
    beardMain.scale.set(0.72, 1.02, 1.0);
    beardMain.position.set(0.098, 0.43, 0);
    fisher.add(beardMain);
    for (const z of [-0.04, 0.04]) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), beardMat);
      tuft.scale.set(0.75, 1.15, 0.8);
      tuft.position.set(0.094, 0.454, z);
      fisher.add(tuft);
      const sideburn = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.036, 2, 5), beardMat);
      sideburn.position.set(0.074, 0.485, z * 1.55);
      sideburn.rotation.x = z > 0 ? 0.25 : -0.25;
      fisher.add(sideburn);
    }
    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.065, 8), beardMat);
    chin.position.set(0.102, 0.393, 0);
    chin.rotation.z = Math.PI + 0.12;
    fisher.add(chin);
    for (const z of [-0.018, 0.018]) {
      const tash = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.03, 2, 5), beardMat);
      tash.rotation.x = Math.PI / 2;
      tash.rotation.z = z > 0 ? -0.35 : 0.35;
      tash.position.set(0.123, 0.452, z * 1.2);
      fisher.add(tash);
    }

    // Knitted beanie: tucked dome, ribbed roll brim and a fluffy pom-pom.
    const beanieDome = new THREE.Mesh(new THREE.SphereGeometry(0.073, mobile ? 12 : 18, mobile ? 8 : 12, 0, TAU, 0, Math.PI * 0.58), beanieMat);
    beanieDome.scale.set(1.02, 1.02, 1.0);
    beanieDome.position.set(0.05, 0.512, 0);
    beanieDome.rotation.z = 0.08;
    fisher.add(beanieDome);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.019, 8, mobile ? 16 : 24), creamKnit);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0.052, 0.512, 0);
    fisher.add(brim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), creamKnit);
    pom.position.set(0.045, 0.592, 0);
    fisher.add(pom);

    // Red scarf wrap plus two knitted tails with fringe.
    const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.026, 8, mobile ? 16 : 24), scarfRed);
    scarfWrap.rotation.x = Math.PI / 2;
    scarfWrap.rotation.z = 0.2;
    scarfWrap.position.set(0.038, 0.405, 0);
    scarfWrap.scale.set(1.05, 0.95, 1.0);
    fisher.add(scarfWrap);
    for (const [tz, len, rot] of [[0.062, 0.15, 0.2], [-0.055, 0.115, -0.16]]) {
      const tail = new THREE.Mesh(rbox(0.06, len, 0.026, 0.012, 2), scarfRed);
      tail.position.set(0.115, 0.335 - len * 0.2, tz);
      tail.rotation.set(rot * 0.5, rot * 0.3, -0.16);
      fisher.add(tail);
      for (let f = 0; f < 4; f++) {
        const fringe = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.032, 5), creamKnit);
        fringe.position.set(0.126 - len * 0.11, 0.335 - len * 0.92, tz - 0.021 + f * 0.014);
        fringe.rotation.z = -0.16;
        fisher.add(fringe);
      }
    }

    // Fishing rod: cork grip, tapered blank, guides, reel, crank and line.
    const rodAnchor = handN.clone().add(new THREE.Vector3(0.004, 0.0, -0.006));
    const holeLocal = new THREE.Vector3(HOLE.x, ICE_Y, HOLE.z);
    fisher.updateMatrixWorld(true);
    fisher.worldToLocal(holeLocal);

    const rodGroup = new THREE.Group();
    rodGroup.position.copy(rodAnchor);
    const ROD_BASE_Z = -0.58;
    const ROD_BASE_X = 0.07;
    rodGroup.rotation.set(ROD_BASE_X, 0, ROD_BASE_Z);
    fisher.add(rodGroup);

    const rodBlank = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0078, 0.52, 8), rodWood);
    rodBlank.position.y = 0.26;
    rodGroup.add(rodBlank);
    for (let i = 0; i < 4; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.0065 - i * 0.001, 0.0014, 4, 10), brassMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = 0.15 + i * 0.08;
      rodGroup.add(wrap);
    }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.085, 10), corkMat);
    grip.position.y = 0.044;
    rodGroup.add(grip);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 14), std(0xb98e4d, { metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 }));
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.018, 0.102, 0.012);
    rodGroup.add(reel);
    const spool = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12), std(0xd9d2bd, { roughness: 0.5 }));
    spool.rotation.z = Math.PI / 2;
    spool.position.set(0.018, 0.102, 0.012);
    rodGroup.add(spool);
    const crank = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 5, 10, Math.PI), brassMat);
    crank.rotation.y = Math.PI / 2;
    crank.position.set(0.038, 0.101, 0.012);
    rodGroup.add(crank);

    const ROD_TIP_LENGTH = 0.52;
    const lineStart = new THREE.Vector3(0, ROD_TIP_LENGTH, 0).applyEuler(rodGroup.rotation).add(rodGroup.position);
    const lineTop = holeLocal.clone().add(new THREE.Vector3(0.012, 0.052, 0.015));
    const lineBaseLength = Math.max(0.05, lineStart.distanceTo(lineTop));
    const line = limb(lineStart, lineTop, 0.0022, new THREE.MeshBasicMaterial({
      color: 0xdceaf5, transparent: true, opacity: 0.6, depthWrite: false
    }), 5);
    fisher.add(line);
    const rodTipNow = new THREE.Vector3();
    const lineDir = new THREE.Vector3();

    /* ---------------- Detailed lantern on the ice ---------------- */

    const lantern = new THREE.Group();
    lantern.position.set(0.26, ICE_Y, 0.16);
    const lf = 0.05;
    const lanternFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.018, mobile ? 14 : 20), brassMat);
    lanternFoot.position.y = 0.009;
    lantern.add(lanternFoot);
    for (const a of [Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.1, 6), brassMat);
      post.position.set(Math.cos(a) * 0.036, 0.068, Math.sin(a) * 0.036);
      lantern.add(post);
    }
    const lanternOrbMat = glowMat(2.5, 1.3, 0.48);
    const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), lanternOrbMat);
    lanternOrb.position.y = 0.072;
    lantern.add(lanternOrb);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.0055, 6, 20), brassMat);
    cage.rotation.x = Math.PI / 2;
    cage.position.y = 0.072;
    lantern.add(cage);
    const cageV = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.004, 5, 16), brassMat);
    cageV.rotation.y = Math.PI / 2;
    cageV.position.y = 0.072;
    lantern.add(cageV);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.034, mobile ? 12 : 18), brassMat);
    lanternCap.position.y = 0.134;
    lantern.add(lanternCap);
    const lanternRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 16, Math.PI), brassMat);
    lanternRing.position.y = 0.16;
    lantern.add(lanternRing);
    const lanternSnow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 6), snowPlainMat);
    lanternSnow.scale.set(1, 0.32, 1);
    lanternSnow.position.y = 0.153;
    lantern.add(lanternSnow);
    lantern.scale.setScalar(1.7);
    group.add(lantern);

    let lanternHalo = null;
    if (glowTexture) {
      lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      lanternHalo.position.set(lantern.position.x, lantern.position.y + 0.135, lantern.position.z);
      lanternHalo.scale.set(0.52, 0.52, 1);
      group.add(lanternHalo);
      // Subtle warm volumetric cone rising from the lantern.
      const shaft = new THREE.Mesh(
        new THREE.ConeGeometry(0.17, 0.36, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffa85c, transparent: true, opacity: 0.026,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false
        })
      );
      shaft.position.set(lantern.position.x, lantern.position.y + 0.33, lantern.position.z);
      group.add(shaft);
    }

    /* ---------------- Ice-fishing shanty with warm window ---------------- */

    const shanty = new THREE.Group();
    const shantyX = 0.66;
    const shantyZ = -0.31;
    shanty.position.set(shantyX, Math.max(groundAt(shantyX, shantyZ), ICE_Y - 0.004), shantyZ);
    shanty.rotation.y = -0.42;
    shanty.scale.setScalar(1.88);
    const plankSet = createPaintedWoodSet({ w: 128, h: 128, base: '#7a5030', dark: '#3d2616', planks: 6, horizontal: true, seed: 9 });
    const plankMat = std(0xffffff, {
      map: plankSet.map, bumpMap: plankSet.bumpMap, normalMap: plankSet.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7), bumpScale: 0.012,
      roughness: 0.8, envMapIntensity: 0.45
    });
    const plankDark = std(0x3f2918, {
      roughness: 0.86, bumpMap: plankSet.bumpMap, bumpScale: 0.008
    });
    const shingleSet = createRoofTileSet({ w: 128, h: 128, base: '#5b4034', dark: '#291c17', rows: 5, cols: 5, seed: 12 });
    const shingleMat = std(0xffffff, {
      map: shingleSet.map, bumpMap: shingleSet.bumpMap, normalMap: shingleSet.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9), bumpScale: 0.012,
      roughness: 0.84, envMapIntensity: 0.4
    });
    const shantyW = 0.25;
    const shantyH = 0.19;
    const shantyD = 0.19;
    const walls = new THREE.Mesh(rbox(shantyW, shantyH, shantyD, 0.014, 2), plankMat);
    walls.position.y = shantyH * 0.5 + 0.016;
    shanty.add(walls);
    // Skids under the hut.
    for (const z of [-0.065, 0.065]) {
      const skid = new THREE.Mesh(rbox(0.29, 0.022, 0.025, 0.008, 1), plankDark);
      skid.position.set(0, 0.011, z);
      shanty.add(skid);
    }
    // Front gable triangle.
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-shantyW * 0.5, 0);
    gableShape.lineTo(shantyW * 0.5, 0);
    gableShape.lineTo(0, 0.1);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: shantyD, bevelEnabled: false });
    gableGeo.translate(0, 0, -shantyD * 0.5);
    const gable = new THREE.Mesh(gableGeo, plankDark);
    gable.position.y = shantyH + 0.014;
    shanty.add(gable);
    // Shingled roof slabs with settled snow along the ridge, leaving the lower
    // courses of roof tiles visible.
    const gutterMat = std(0x3a2a1e, { metalness: 0.5, roughness: 0.5, envMapIntensity: 0.7 });
    for (const side of [-1, 1]) {
      const slab = new THREE.Mesh(rbox(0.18, 0.024, 0.225, 0.01, 2), shingleMat);
      slab.position.set(side * 0.074, 0.257, 0);
      slab.rotation.z = -side * 0.68;
      shanty.add(slab);
      // Timber barge board under the ridge tiles.
      const board = new THREE.Mesh(rbox(0.018, 0.02, 0.232, 0.005, 1), plankDark);
      board.position.set(side * 0.006, 0.316, 0);
      shanty.add(board);
      // Snow settled on the upper half, close to the ridge.
      const roofSnow = new THREE.Mesh(rbox(0.104, 0.034, 0.228, 0.016, 2), snowPlainMat);
      roofSnow.position.set(side * 0.047, 0.287, 0);
      roofSnow.rotation.z = -side * 0.68;
      shanty.add(roofSnow);
      const roofSnowB = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 7), snowPlainMat);
      roofSnowB.scale.set(1.0, 0.4, 1.5);
      roofSnowB.position.set(side * 0.094, 0.254, 0.036);
      roofSnowB.rotation.z = -side * 0.68;
      shanty.add(roofSnowB);
      // Gutter along each eave, with a downpipe at the back corner.
      const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.232, 8), gutterMat);
      gutter.rotation.x = Math.PI / 2;
      gutter.position.set(side * 0.142, 0.198, 0);
      shanty.add(gutter);
      const downpipe = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.19, 7), gutterMat);
      downpipe.position.set(side * 0.142, 0.105, -0.108);
      shanty.add(downpipe);
    }
    const ridgeSnow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), snowPlainMat);
    ridgeSnow.scale.set(1.35, 0.55, 2.2);
    ridgeSnow.position.set(0, 0.32, 0);
    shanty.add(ridgeSnow);
    // Stove pipe with cap and snow.
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.14, 8), std(0x2d2520, { metalness: 0.6, roughness: 0.6 }));
    pipe.position.set(0.072, 0.365, -0.03);
    shanty.add(pipe);
    const pipeCap = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.022, 10), std(0x2d2520, { metalness: 0.6, roughness: 0.6 }));
    pipeCap.position.set(0.072, 0.44, -0.03);
    shanty.add(pipeCap);
    // Stove-pipe collar where it passes through the roof.
    const pipeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.016, 10), std(0x2d2520, { metalness: 0.6, roughness: 0.6 }));
    pipeCollar.position.set(0.072, 0.312, -0.03);
    shanty.add(pipeCollar);
    // Corner beams.
    for (const cx of [-shantyW * 0.5, shantyW * 0.5]) {
      for (const cz of [-shantyD * 0.5, shantyD * 0.5]) {
        const beam = new THREE.Mesh(rbox(0.022, shantyH + 0.02, 0.022, 0.005, 1), plankDark);
        beam.position.set(cx, shantyH * 0.5 + 0.016, cz);
        shanty.add(beam);
      }
    }
    // Front wall boards.
    for (const y of [0.05, 0.1, 0.155]) {
      const strip = new THREE.Mesh(rbox(shantyW * 0.99, 0.006, 0.007, 0.002, 1), plankDark);
      strip.position.set(0, y, shantyD * 0.5 + 0.002);
      shanty.add(strip);
    }
    // Door with hinges, knob and a little wreath.
    const door = new THREE.Mesh(rbox(0.064, 0.14, 0.014, 0.007, 2), plankDark);
    door.position.set(0.075, 0.086, shantyD * 0.5 + 0.008);
    shanty.add(door);
    for (const hy of [0.055, 0.12]) {
      const hinge = new THREE.Mesh(rbox(0.016, 0.009, 0.005, 0.002, 1), std(0x1c1713, { metalness: 0.6, roughness: 0.6 }));
      hinge.position.set(0.046, hy, shantyD * 0.5 + 0.017);
      shanty.add(hinge);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), brassMat);
    knob.position.set(0.098, 0.09, shantyD * 0.5 + 0.019);
    shanty.add(knob);
    const tinyWreath = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.007, 6, 14), std(0x1c4a32, { roughness: 0.9 }));
    tinyWreath.position.set(0.075, 0.118, shantyD * 0.5 + 0.018);
    shanty.add(tinyWreath);
    // Warm four-pane window.
    const windowFrame = new THREE.Mesh(rbox(0.09, 0.086, 0.016, 0.006, 2), plankDark);
    windowFrame.position.set(-0.045, 0.125, shantyD * 0.5 + 0.006);
    shanty.add(windowFrame);
    const shantyWindowMat = glowMat(2.05, 1.16, 0.43);
    const shantyWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.062), shantyWindowMat);
    shantyWindow.position.set(-0.045, 0.125, shantyD * 0.5 + 0.0145);
    shanty.add(shantyWindow);
    for (const dx of [-0.011, 0.011]) {
      const muntin = new THREE.Mesh(rbox(0.0055, 0.064, 0.006, 0.002, 1), plankDark);
      muntin.position.set(-0.045 + dx, 0.125, shantyD * 0.5 + 0.018);
      shanty.add(muntin);
    }
    const muntinH = new THREE.Mesh(rbox(0.068, 0.0055, 0.006, 0.002, 1), plankDark);
    muntinH.position.set(-0.045, 0.125, shantyD * 0.5 + 0.018);
    shanty.add(muntinH);
    // Window sill with a little snow, and a timber lintel above the frame.
    const winSill = new THREE.Mesh(rbox(0.096, 0.012, 0.026, 0.004, 1), plankDark);
    winSill.position.set(-0.045, 0.076, shantyD * 0.5 + 0.014);
    shanty.add(winSill);
    const winSillSnow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 5), snowPlainMat);
    winSillSnow.scale.set(1.4, 0.34, 0.5);
    winSillSnow.position.set(-0.045, 0.086, shantyD * 0.5 + 0.026);
    shanty.add(winSillSnow);
    // Door jambs, lintel and worn threshold.
    for (const dx of [-0.042, 0.042]) {
      const jamb = new THREE.Mesh(rbox(0.014, 0.16, 0.018, 0.004, 1), plankDark);
      jamb.position.set(0.075 + dx, 0.092, shantyD * 0.5 + 0.012);
      shanty.add(jamb);
    }
    const doorLintel = new THREE.Mesh(rbox(0.102, 0.016, 0.022, 0.004, 1), plankDark);
    doorLintel.position.set(0.075, 0.172, shantyD * 0.5 + 0.012);
    shanty.add(doorLintel);
    const threshold = new THREE.Mesh(rbox(0.09, 0.012, 0.03, 0.004, 1), plankDark);
    threshold.position.set(0.075, 0.02, shantyD * 0.5 + 0.016);
    shanty.add(threshold);
    // Snow drift piled on the roof edge and against the wall.
    const wallDrift = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 6), snowPlainMat);
    wallDrift.scale.set(1.3, 0.35, 0.45);
    wallDrift.position.set(-0.02, 0.022, shantyD * 0.5 + 0.02);
    shanty.add(wallDrift);
    // Icicles under the front eave.
    const icicleMat = std(0xdceefb, { roughness: 0.14, transparent: true, opacity: 0.8, envMapIntensity: 1.0 });
    for (let i = 0; i < 5; i++) {
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.03 + (i % 2) * 0.014, 5), icicleMat);
      ic.position.set(-0.095 + i * 0.048, 0.198, shantyD * 0.5 + 0.012);
      ic.rotation.x = Math.PI;
      shanty.add(ic);
    }
    group.add(shanty);

    let shantyHalo = null;
    if (glowTexture) {
      const winLocal = new THREE.Vector3(-0.045, 0.125, shantyD * 0.5 + 0.06);
      shanty.updateMatrixWorld(true);
      const winRoot = shanty.localToWorld(winLocal.clone());
      shantyHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      shantyHalo.position.copy(winRoot);
      shantyHalo.scale.set(0.72, 0.72, 1);
      group.add(shantyHalo);
    }

    /* ---------------- Layered snow-laden pines ---------------- */

    const pines = [
      [-0.70, -0.32, 1.24, 0.29, 0],
      [-0.38, -0.62, 1.22, 0.28, 1],
      [0.22, -0.72, 1.16, 0.27, 0],
      [-0.10, -0.82, 0.95, 0.21, 1],
      [-0.80, 0.10, 1.00, 0.23, 1],
      [0.80, -0.22, 0.98, 0.22, 0]
    ];
    pines.forEach(([px, pz, height, radius, variant], index) => {
      const pine = createDetailedPine({
        height,
        radius,
        tiers: mobile ? 5 : 6,
        needleMat: variant ? boughB : boughA,
        barkMat,
        coreMat,
        snowMaterial: snowPlainMat,
        mobile,
        variant: index + 1,
        x: px,
        y: groundAt(px, pz) - 0.015,
        z: pz,
        lean: (index % 2 ? -1 : 1) * 0.025
      });
      group.add(pine);
    });

    /* ---------------- Alpha-masked reeds (sway) ---------------- */

    const reedMat = new THREE.MeshStandardMaterial({
      map: createReedTexture(mobile),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0,
      envMapIntensity: 0.35
    });
    const reedRnd = mulberry32(8821);
    const reeds = [];
    function addReedCluster(px, pz, width, height, count) {
      for (let i = 0; i < count; i++) {
        const reed = createReedCluster({ material: reedMat, width, height: height * (0.8 + reedRnd() * 0.4) });
        const ox = px + (reedRnd() - 0.5) * 0.12;
        const oz = pz + (reedRnd() - 0.5) * 0.08;
        reed.position.set(ox, groundAt(ox, oz) - 0.012, oz);
        reed.rotation.y = reedRnd() * TAU;
        reed.userData.phase = reedRnd() * TAU;
        reed.userData.amp = 0.1 + reedRnd() * 0.07;
        group.add(reed);
        reeds.push(reed);
      }
    }
    addReedCluster(-0.44, 0.64, 0.32, 0.54, 3);
    addReedCluster(0.62, 0.47, 0.3, 0.5, 2);
    addReedCluster(-0.82, 0.36, 0.28, 0.46, 2);

    /* ---------------- Frosty twig shrubs at the front ---------------- */

    const twigMat = new THREE.MeshStandardMaterial({
      map: createTwigTexture(mobile, 3),
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0,
      envMapIntensity: 0.35
    });
    const berryMat = std(0x9c2428, { roughness: 0.5, envMapIntensity: 0.7 });
    for (const [px, pz, w, h, seed] of [
      [-0.50, 0.62, 0.34, 0.22, 1],
      [0.44, 0.64, 0.32, 0.2, 2],
      [0.02, 0.74, 0.28, 0.18, 3],
      [-0.86, 0.28, 0.26, 0.17, 4]
    ]) {
      const shrub = createFrostShrub({
        twigMat, snowMaterial: snowPlainMat, berryMat, width: w, height: h, seed
      });
      shrub.position.set(px, groundAt(px, pz) - 0.008, pz);
      shrub.rotation.y = seed * 0.7;
      group.add(shrub);
    }

    /* ---------------- Scaled fish for the leap ---------------- */

    const fish = new THREE.Group();
    const fishMap = makeFishTexture(mobile);
    const fishBodyMat = std(0xffffff, {
      map: fishMap,
      roughness: 0.32,
      metalness: 0.22,
      emissive: 0x8a4414,
      emissiveIntensity: 0.72,
      envMapIntensity: 0.95
    });
    const fishFinMat = std(0xf08a36, {
      roughness: 0.4,
      metalness: 0.15,
      emissive: 0x6a300e,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide
    });
    const fishBody = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 12 : 18, mobile ? 9 : 14), fishBodyMat);
    fishBody.scale.set(0.084, 0.038, 0.026);
    fish.add(fishBody);
    // Gill plate.
    for (const z of [-0.021, 0.021]) {
      const gill = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0022, 5, 14, Math.PI * 0.85), fishFinMat);
      gill.position.set(0.043, 0.002, z);
      gill.rotation.z = 1.9;
      gill.rotation.y = z > 0 ? 0 : Math.PI;
      fish.add(gill);
    }
    // Tail fin: two-lobed, thin extruded shape.
    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.quadraticCurveTo(-0.03, 0.018, -0.078, 0.056);
    tailShape.quadraticCurveTo(-0.058, 0.018, -0.052, 0);
    tailShape.quadraticCurveTo(-0.058, -0.018, -0.078, -0.056);
    tailShape.quadraticCurveTo(-0.03, -0.018, 0, 0);
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, steps: 1 });
    tailGeo.translate(0, 0, -0.0035);
    const tail = new THREE.Mesh(tailGeo, fishFinMat);
    tail.position.set(-0.072, 0, 0);
    fish.add(tail);
    // Dorsal fin.
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0.03, 0);
    dorsalShape.quadraticCurveTo(0.0, 0.04, -0.035, 0.008);
    dorsalShape.quadraticCurveTo(-0.01, 0.004, 0.03, 0);
    const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.004, bevelEnabled: false });
    dorsalGeo.translate(0, 0, -0.002);
    const dorsal = new THREE.Mesh(dorsalGeo, fishFinMat);
    dorsal.position.set(0.002, 0.028, 0);
    fish.add(dorsal);
    // Small pectoral fins on both flanks.
    for (const z of [-0.023, 0.023]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 4), fishFinMat);
      fin.rotation.z = 1.95;
      fin.rotation.x = z > 0 ? 0.4 : -0.4;
      fin.scale.z = 0.22;
      fin.position.set(0.024, -0.014, z);
      fish.add(fin);
    }
    // Eyes with gold ring and dark pupil.
    for (const z of [-0.0215, 0.0215]) {
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), std(0xe8c35d, { roughness: 0.35, metalness: 0.4 }));
      ring.scale.x = 0.55;
      ring.position.set(0.058, 0.012, z);
      fish.add(ring);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 8, 6), new THREE.MeshBasicMaterial({ color: 0x120b07 }));
      pupil.scale.x = 0.6;
      pupil.position.set(0.063, 0.012, z);
      fish.add(pupil);
    }
    // Mouth.
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.0026, 5, 10, Math.PI), std(0x5b2c15));
    mouth.rotation.y = Math.PI / 2;
    mouth.rotation.x = Math.PI;
    mouth.position.set(0.082, -0.004, 0);
    fish.add(mouth);
    fish.visible = false;
    group.add(fish);
    // Small warm halo so the silver fish reads at phone size.
    let fishGlow = null;
    if (glowTexture) {
      fishGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffd9a0, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      fishGlow.scale.set(0.36, 0.22, 1);
      fishGlow.position.set(0.02, 0.01, 0);
      fish.add(fishGlow);
    }

    // Splash ring, crown, glow and droplets.
    const splashRingMat = new THREE.MeshBasicMaterial({
      color: 0xe4f3ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
    });
    const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, mobile ? 22 : 32), splashRingMat);
    splashRing.rotation.x = -Math.PI / 2;
    splashRing.position.set(HOLE.x, ICE_Y + 0.016, HOLE.z);
    splashRing.visible = false;
    group.add(splashRing);

    const splashCrownMat = new THREE.MeshBasicMaterial({
      color: 0xe8f5ff, transparent: true, opacity: 0, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    const splashCrown = new THREE.Mesh(
      new THREE.ConeGeometry(0.115, 0.30, mobile ? 12 : 18, 1, true),
      splashCrownMat
    );
    splashCrown.position.set(HOLE.x, ICE_Y + 0.1, HOLE.z);
    splashCrown.visible = false;
    group.add(splashCrown);

    let splashGlow = null;
    if (glowTexture) {
      splashGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xdff2ff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      splashGlow.position.set(HOLE.x, ICE_Y + 0.08, HOLE.z);
      splashGlow.scale.set(0.4, 0.3, 1);
      splashGlow.visible = false;
      group.add(splashGlow);
    }

    const DROP_COUNT = mobile ? 12 : 18;
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xf2faff, transparent: true, opacity: 1.0, depthWrite: false, toneMapped: false
    });
    const dropGeo = new THREE.SphereGeometry(0.0135, 7, 5);
    const drops = [];
    for (let i = 0; i < DROP_COUNT; i++) {
      const angle = (i / DROP_COUNT) * TAU + 0.35;
      const radial = 0.45 + (i % 4) * 0.2;
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.visible = false;
      drop.userData = { angle, radial, vy: 1.15 + (i % 4) * 0.16 };
      group.add(drop);
      drops.push(drop);
    }

    /* ---------------- Animation ---------------- */

    const JUMP_PERIOD = 5.6;
    const JUMP_START = 1.25;
    const JUMP_DUR = 1.2;
    const SPLASH_DUR = 0.76;

    // Shared splash effect: a ring on the water, a rising crown, a soft glow
    // and a fan of droplets. One splash plays at a time.
    let splashActive = false;
    function showSplash(p, strength) {
      if (p < 0 || p > 1) return;
      splashActive = true;
      const grow = 1 - Math.pow(1 - p, 2.2);
      const fade = Math.pow(1 - p, 1.6);
      splashRing.visible = true;
      splashRing.scale.setScalar((0.62 + grow * 1.5) * (0.9 + 0.1 * strength));
      splashRingMat.opacity = 1.0 * fade * strength;
      splashCrown.visible = true;
      const crownH = 0.42 + 0.55 * Math.sin(Math.min(1, p * 1.15) * Math.PI) * strength;
      splashCrown.scale.set(0.54 + grow * 0.66, crownH, 0.54 + grow * 0.66);
      splashCrown.position.y = ICE_Y + 0.06 + crownH * 0.08;
      splashCrownMat.opacity = 0.66 * fade * strength;
      if (splashGlow) {
        splashGlow.visible = true;
        splashGlow.material.opacity = 0.78 * fade * strength;
        splashGlow.scale.set((0.32 + grow * 0.24) * strength, (0.26 + grow * 0.18) * strength, 1);
      }
      for (const drop of drops) {
        const { angle, radial, vy } = drop.userData;
        drop.visible = p < 0.96;
        drop.position.set(
          HOLE.x + Math.cos(angle) * radial * grow * 0.22 * strength,
          ICE_Y + 0.014 + (vy * p - 1.85 * p * p) * 0.84 * strength,
          HOLE.z + Math.sin(angle) * radial * grow * 0.19 * strength
        );
        drop.scale.setScalar((1.25 - p * 0.45) * strength);
      }
    }
    function hideSplash() {
      splashActive = false;
      splashRing.visible = false;
      splashCrown.visible = false;
      if (splashGlow) splashGlow.visible = false;
      for (const drop of drops) drop.visible = false;
    }

    let rodTease = 0;

    function update(time) {
      waterMat.uniforms.uTime.value = time;

      // Grandad teases the rod now and then: three quick lifts of the tip,
      // with the float and water answering each one.
      const rodCycle = (time + 0.7) % 5.0;
      let tease = 0;
      if (rodCycle > 2.6 && rodCycle < 4.4) {
        const u = (rodCycle - 2.6) / 1.8;
        tease = Math.sin(u * Math.PI * 3.0) * Math.sin(u * Math.PI);
      }
      rodTease = Math.max(0, tease);
      rodGroup.rotation.z = ROD_BASE_Z + 0.27 * tease;
      rodGroup.rotation.x = ROD_BASE_X + 0.075 * tease;
      rodTipNow.set(0, ROD_TIP_LENGTH, 0).applyEuler(rodGroup.rotation).add(rodGroup.position);
      line.position.copy(lineTop).add(rodTipNow).multiplyScalar(0.5);
      lineDir.subVectors(rodTipNow, lineTop);
      const lineLength = Math.max(0.05, lineDir.length());
      line.quaternion.setFromUnitVectors(UP, lineDir.normalize());
      line.scale.set(1, lineLength / lineBaseLength, 1);

      // Reeds lean and sway, with a slow gust passing through them.
      for (const reed of reeds) {
        const phase = reed.userData.phase;
        const amp = reed.userData.amp;
        const gust = 0.72 + 0.28 * Math.sin(time * 0.42 + phase * 0.35);
        reed.rotation.z = (Math.sin(time * 1.35 + phase) * amp + Math.sin(time * 2.3 + phase * 1.7) * amp * 0.3) * gust;
        reed.rotation.x = Math.sin(time * 0.95 + phase * 1.4) * amp * 0.6 * gust;
      }

      // Fish cycle: wait, leap out of the hole, flop and splash back in.
      const cycle = (time + 2.6) % JUMP_PERIOD;
      const jp = (cycle - JUMP_START) / JUMP_DUR;
      const leaping = jp > 0 && jp < 1;
      if (leaping) {
        const arc = Math.sin(Math.PI * jp);
        const pop = Math.min(1, jp * 6, (1 - jp) * 6);
        fish.visible = true;
        fish.position.set(
          HOLE.x + 0.05 * jp,
          ICE_Y + 0.012 + arc * 0.34,
          HOLE.z + 0.065 * arc
        );
        fish.rotation.set(
          0.24 * Math.sin(jp * 8.0),
          0.52 * arc - 0.25,
          0.62 + jp * 4.9
        );
        fish.scale.setScalar(1.15 * Math.max(0.1, pop));
        if (fishGlow) fishGlow.material.opacity = 0.26 + 0.2 * arc;
      } else {
        fish.visible = false;
      }

      // Splash on the way out (small) and on the way back in (full).
      const exitP = cycle / (SPLASH_DUR * 0.62);
      const entryP = (cycle - (JUMP_START + JUMP_DUR - 0.04)) / SPLASH_DUR;
      hideSplash();
      if (exitP >= 0 && exitP <= 1 && cycle < JUMP_START + 0.2) {
        showSplash(exitP, 0.85);
      } else if (entryP >= 0 && entryP <= 1) {
        showSplash(entryP, 1.0);
      }
      const sq = splashActive ? 1 : -1;

      // Bobbing float, halo and ripple; the float dips as the rod teases.
      bobber.position.y = ICE_Y + 0.022 + 0.0055 * Math.sin(time * 2.3) - 0.018 * rodTease;
      bobTop.rotation.y = time * 0.8;
      if (bobberHalo) {
        bobberHalo.position.y = bobber.position.y;
        bobberHalo.material.opacity = 0.15 + 0.05 * Math.sin(time * 2.3) + 0.08 * rodTease;
      }
      const ripplePulse = (0.5 + 0.5 * Math.sin(time * 2.0 - 0.6)) + 0.55 * rodTease;
      ripple.scale.setScalar(0.9 + Math.min(1.3, ripplePulse) * 0.5);
      rippleMat.opacity = (0.1 + 0.13 * (1 - Math.min(1, ripplePulse)) + 0.16 * rodTease) * (sq > 0 ? 0.2 : 1);

      // Warm lantern and shanty window flicker.
      const lflick = 0.92 + 0.06 * Math.sin(time * 7.3) + 0.035 * Math.sin(time * 13.1 + 1.2);
      lanternOrbMat.color.setRGB(2.5 * lflick, 1.3 * lflick, 0.48 * lflick);
      if (lanternHalo) lanternHalo.material.opacity = 0.18 * lflick;
      const wflick = 0.93 + 0.05 * Math.sin(time * 2.1 + 0.4) + 0.025 * Math.sin(time * 6.4 + 1.1);
      shantyWindowMat.color.setRGB(2.05 * wflick, 1.16 * wflick, 0.43 * wflick);
      if (shantyHalo) shantyHalo.material.opacity = 0.14 * wflick;
    }

    // Merge every static mesh that shares a material into one draw call.
    // Moving parts stay separate so their animation is untouched.
    const dynamic = new Set([
      rodGroup, line, fish, splashRing, splashCrown, splashGlow, bobber, ripple,
      lanternOrb, shantyWindow, lantern, shanty, ...drops, ...reeds
    ].filter(Boolean));
    // Lantern and shanty are groups with static pieces; only their glowing
    // parts and halos need to stay separate, so merge their static siblings.
    dynamic.delete(lantern);
    dynamic.delete(shanty);
    mergeStaticMeshes(group, {
      vertexColorSimple: true,
      skip: (mesh) => {
        let node = mesh;
        while (node && node !== group) {
          if (dynamic.has(node)) return true;
          if (node === shantyWindow || node === lanternOrb) return true;
          node = node.parent;
        }
        return false;
      }
    });

    update(0);

    return { group, update };
  }
};
