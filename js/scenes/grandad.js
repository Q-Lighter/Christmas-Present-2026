import * as THREE from 'three';
import { snowPillowGeometry } from '../utils/geometry.js';
import { TAU, mulberry32 } from '../utils/math.js';
import { addMound, createMiniPine, glowMat, rbox, snowMat, std } from './common.js';
import { mergeStaticMeshes } from '../utils/merge.js';

const UP = new THREE.Vector3(0, 1, 0);

function limb(a, b, radius, material, radialSegments = 8, radiusB = radius) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusB, radius, length, radialSegments, 1, false),
    material
  );
  mesh.position.copy(a).addScaledVector(direction, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  return mesh;
}

function makeIceTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rnd = mulberry32(7319);
  const cx = size / 2;
  const cy = size / 2;

  const base = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.52);
  base.addColorStop(0, '#a6d6ee');
  base.addColorStop(0.4, '#6fb0d6');
  base.addColorStop(0.76, '#4a89b5');
  base.addColorStop(0.93, '#5c99c4');
  base.addColorStop(1, '#c6e4f2');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Faint skate marks.
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const r = size * (0.1 + rnd() * 0.22);
    const a0 = rnd() * TAU;
    const a1 = a0 + 0.7 + rnd() * 1.1;
    ctx.strokeStyle = `rgba(28, 78, 118, ${0.24 + rnd() * 0.16})`;
    ctx.lineWidth = 1.2 + rnd();
    ctx.beginPath();
    ctx.arc(cx + (rnd() - 0.5) * 50, cy + (rnd() - 0.5) * 40, r, a0, a1);
    ctx.stroke();
  }

  // Fine frost cracks.
  for (let i = 0; i < 9; i++) {
    let x = cx + (rnd() - 0.5) * 110;
    let y = cy + (rnd() - 0.5) * 90;
    let angle = rnd() * TAU;
    ctx.strokeStyle = `rgba(224, 244, 255, ${0.42 + rnd() * 0.34})`;
    ctx.lineWidth = 0.9 + rnd() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      angle += (rnd() - 0.5) * 0.85;
      x += Math.cos(angle) * (9 + rnd() * 15);
      y += Math.sin(angle) * (9 + rnd() * 15);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Snowy white edge.
  const edge = ctx.createRadialGradient(cx, cy, size * 0.33, cx, cy, size * 0.52);
  edge.addColorStop(0, 'rgba(240, 249, 255, 0)');
  edge.addColorStop(0.65, 'rgba(222, 242, 255, 0.24)');
  edge.addColorStop(1, 'rgba(230, 246, 255, 0.9)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Globe One — Grandad.
 * A frozen fishery lake inside the snowglobe: a snug wooden ice-fishing
 * hole, a bundled fisherman teasing his rod, and a fish that leaps and
 * splashes back down through the ice.
 */
export default {
  id: 'grandad',
  label: 'Grandad',
  placeholder: false,

  create({ mats } = {}) {
    const group = new THREE.Group();
    const glowTexture = mats?.textures?.glow || null;

    const FLOOR = -0.42;
    const ICE = -0.412;
    const HOLE_X = -0.055;
    const HOLE_Z = 0.185;
    const HOLE_Y = ICE + 0.007;

    /* ---------------- Snowy ground and frozen lake ---------------- */

    const snow = snowMat();
    addMound(group, snow, { w: 0.93, h: 0.28, d: 0.83, y: -0.56 });

    const iceTexture = makeIceTexture();
    const iceMaterial = new THREE.MeshPhysicalMaterial({
      map: iceTexture,
      color: 0x8dc1e4,
      roughness: 0.18,
      metalness: 0,
      emissive: new THREE.Color(0x0b2a44),
      emissiveIntensity: 0.42,
      clearcoat: 0.9,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.75
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48), iceMaterial);
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(1.11, 0.68, 1);
    lake.position.set(0.02, ICE, 0.03);
    group.add(lake);

    // Snow bank around the lake edge hides the join with the soft ground.
    const bank = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.032, 8, 48), snow);
    bank.rotation.x = Math.PI / 2;
    bank.scale.set(1.11, 0.68, 1);
    bank.position.set(0.02, FLOOR - 0.012, 0.03);
    group.add(bank);

    /* ---------------- Round ice-fishing hole ---------------- */

    const holeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.008, 0.038, 0.082) });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.096, 32), holeMat);
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(HOLE_X, HOLE_Y + 0.002, HOLE_Z);
    group.add(hole);
    // A soft blue inner glow at the water's edge so the round opening reads.
    const holeWaterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.07, 0.092, 32),
      new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.06, 0.2, 0.32), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })
    );
    holeWaterRing.rotation.x = -Math.PI / 2;
    holeWaterRing.position.set(HOLE_X, HOLE_Y + 0.003, HOLE_Z);
    group.add(holeWaterRing);

    const holeIceMat = std(0xe6f2fb, { roughness: 0.24, envMapIntensity: 0.95 });
    const holeRim = new THREE.Mesh(new THREE.TorusGeometry(0.099, 0.013, 8, 34), holeIceMat);
    holeRim.rotation.x = Math.PI / 2;
    holeRim.position.set(HOLE_X, HOLE_Y + 0.005, HOLE_Z);
    group.add(holeRim);

    // A warm little float bobbing in the hole.
    const bobberMat = glowMat(2.25, 0.55, 0.18);
    const bobber = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), bobberMat);
    bobber.position.set(HOLE_X + 0.018, ICE + 0.018, HOLE_Z + 0.016);
    group.add(bobber);
    const bobberCap = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), snowMat({ color: 0xfff8ee }));
    bobberCap.position.set(0, 0.01, 0);
    bobber.add(bobberCap);

    let bobberHalo = null;
    if (glowTexture) {
      bobberHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.18,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      bobberHalo.position.set(bobber.position.x, bobber.position.y, bobber.position.z);
      bobberHalo.scale.set(0.17, 0.17, 1);
      group.add(bobberHalo);
    }

    // Gentle rings around the float.
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xdcefff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide
    });
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.031, 22), rippleMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(HOLE_X + 0.018, ICE + 0.005, HOLE_Z + 0.016);
    group.add(ripple);

    /* ---------------- Bundled fisherman on a crate ---------------- */

    const coat = std(0x2f4a3b, { roughness: 0.88, envMapIntensity: 0.5 });
    const coatDark = std(0x22362b, { roughness: 0.9, envMapIntensity: 0.45 });
    const trousers = std(0x3a3630, { roughness: 0.92 });
    const scarfRed = std(0xb7322c, { roughness: 0.82, emissive: 0x3a0c08, emissiveIntensity: 0.32 });
    const knitCream = std(0xd8c7a4, { roughness: 0.96 });
    const beanieBurgundy = std(0x6e1f25, { roughness: 0.92, emissive: 0x1e0506, emissiveIntensity: 0.2 });
    const skin = std(0xd8a17a, { roughness: 0.74 });
    const leatherBoot = std(0x2b1c13, { roughness: 0.7 });
    const mitten = std(0x8c3a2e, { roughness: 0.86 });
    const crateWood = std(0x6b4426, { roughness: 0.72, envMapIntensity: 0.55 });
    const rodWood = std(0x3a2516, { roughness: 0.52, envMapIntensity: 0.65 });

    // Wooden fishing crate.
    const crate = new THREE.Mesh(rbox(0.17, 0.115, 0.16, 0.02, 3), crateWood);
    crate.position.set(-0.47, FLOOR + 0.058, -0.005);
    crate.rotation.y = 0.08;
    group.add(crate);
    const crateSlat = new THREE.Mesh(rbox(0.175, 0.018, 0.165, 0.006, 2), std(0x3f2817, { roughness: 0.8 }));
    crateSlat.position.set(-0.47, FLOOR + 0.066, -0.005);
    crateSlat.rotation.y = 0.08;
    group.add(crateSlat);

    // Torso and padded parka.
    const torso = new THREE.Mesh(snowPillowGeometry(0.23, 0.3, 0.2, 2), coat);
    torso.position.set(-0.43, -0.185, 0.012);
    torso.rotation.z = -0.17;
    torso.rotation.x = 0.05;
    group.add(torso);
    const parkaHem = new THREE.Mesh(snowPillowGeometry(0.24, 0.12, 0.21, 2), coatDark);
    parkaHem.position.set(-0.452, -0.285, 0.012);
    parkaHem.rotation.z = -0.08;
    group.add(parkaHem);

    // Head, nose, beanie and pompom.
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.063, 18, 14), skin);
    head.position.set(-0.39, -0.036, 0.045);
    group.add(head);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), skin);
    nose.position.set(-0.334, -0.036, 0.062);
    group.add(nose);
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.071, 18, 12), beanieBurgundy);
    beanie.scale.set(1.03, 0.8, 1.03);
    beanie.position.set(-0.39, -0.012, 0.045);
    group.add(beanie);
    const beanieBrim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.017, 8, 26), knitCream);
    beanieBrim.rotation.x = Math.PI / 2;
    beanieBrim.position.set(-0.39, -0.041, 0.045);
    group.add(beanieBrim);
    const pompom = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), knitCream);
    pompom.position.set(-0.39, 0.046, 0.045);
    group.add(pompom);

    // Red scarf with a short tail.
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.022, 8, 26), scarfRed);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(-0.4, -0.094, 0.042);
    group.add(scarf);
    const scarfTail = new THREE.Mesh(rbox(0.046, 0.13, 0.026, 0.012, 2), scarfRed);
    scarfTail.position.set(-0.438, -0.155, 0.112);
    scarfTail.rotation.set(-0.15, 0.2, 0.18);
    group.add(scarfTail);

    // Arms holding the rod; mittens sit around the rod grip.
    const shoulderL = new THREE.Vector3(-0.425, -0.148, 0.095);
    const elbowL = new THREE.Vector3(-0.34, -0.205, 0.14);
    const handL = new THREE.Vector3(-0.253, -0.225, 0.142);
    group.add(limb(shoulderL, elbowL, 0.037, coat));
    group.add(limb(elbowL, handL, 0.032, coat));
    const shoulderR = new THREE.Vector3(-0.425, -0.15, -0.018);
    const handR = new THREE.Vector3(-0.263, -0.235, 0.108);
    group.add(limb(shoulderR, handR, 0.036, coatDark));
    const mittL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), mitten);
    mittL.position.copy(handL);
    group.add(mittL);
    const mittR = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), mitten);
    mittR.position.copy(handR);
    group.add(mittR);

    // Seated legs and boots pointing toward the hole.
    const hipA = new THREE.Vector3(-0.445, -0.288, 0.075);
    const kneeA = new THREE.Vector3(-0.335, -0.345, 0.105);
    const footA = new THREE.Vector3(-0.248, -0.392, 0.142);
    const hipB = new THREE.Vector3(-0.445, -0.288, 0.0);
    const kneeB = new THREE.Vector3(-0.36, -0.345, 0.0);
    const footB = new THREE.Vector3(-0.275, -0.392, 0.03);
    group.add(limb(hipA, kneeA, 0.043, trousers));
    group.add(limb(kneeA, footA, 0.037, trousers));
    group.add(limb(hipB, kneeB, 0.043, trousers));
    group.add(limb(kneeB, footB, 0.037, trousers));
    const bootA = new THREE.Mesh(rbox(0.092, 0.056, 0.068, 0.02, 2), leatherBoot);
    bootA.position.set(-0.238, -0.39, 0.146);
    bootA.rotation.y = -0.1;
    group.add(bootA);
    const bootB = new THREE.Mesh(rbox(0.088, 0.054, 0.064, 0.02, 2), leatherBoot);
    bootB.position.set(-0.266, -0.39, 0.026);
    group.add(bootB);

    // Fishing rod, reel and line.
    const rodGroup = new THREE.Group();
    rodGroup.position.copy(handL);
    const ROD_BASE_Z = -0.5;
    const ROD_BASE_X = 0.09;
    rodGroup.rotation.set(ROD_BASE_X, 0, ROD_BASE_Z);
    group.add(rodGroup);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0085, 0.4, 8), rodWood);
    rod.position.y = 0.2;
    rodGroup.add(rod);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.075, 10), std(0x5b3720, { roughness: 0.8 }));
    grip.position.y = 0.035;
    rodGroup.add(grip);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 14), std(0xb98e4d, { metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 }));
    reel.rotation.z = Math.PI / 2;
    reel.position.set(0.016, 0.095, 0.01);
    rodGroup.add(reel);

    const lineTop = new THREE.Vector3(HOLE_X + 0.012, ICE + 0.03, HOLE_Z + 0.01);
    const lineStart = new THREE.Vector3(0, 0.4, 0).applyEuler(rodGroup.rotation).add(rodGroup.position);
    const lineBaseLength = Math.max(0.05, lineStart.distanceTo(lineTop));
    const line = limb(lineStart, lineTop, 0.0021, new THREE.MeshBasicMaterial({
      color: 0xdceaf5, transparent: true, opacity: 0.55, depthWrite: false
    }), 5);
    group.add(line);
    const rodTipNow = new THREE.Vector3();
    const lineDirection = new THREE.Vector3();

    /* ---------------- Warm lantern on the ice ---------------- */

    const lantern = new THREE.Group();
    lantern.position.set(0.145, ICE, -0.005);
    const brass = std(0xc99b55, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.2 });
    const lanternFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.016, 18), brass);
    lanternFoot.position.y = 0.008;
    lantern.add(lanternFoot);
    const lanternOrbMat = glowMat(2.5, 1.3, 0.48);
    const lanternOrb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 14), lanternOrbMat);
    lanternOrb.position.y = 0.072;
    lantern.add(lanternOrb);
    const lanternCage = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 6, 24), brass);
    lanternCage.rotation.x = Math.PI / 2;
    lanternCage.position.y = 0.072;
    lantern.add(lanternCage);
    const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.036, 16), brass);
    lanternCap.position.y = 0.122;
    lantern.add(lanternCap);
    const lanternHandle = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 6, 18, Math.PI), brass);
    lanternHandle.position.y = 0.145;
    lantern.add(lanternHandle);
    group.add(lantern);

    let lanternHalo = null;
    if (glowTexture) {
      lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      lanternHalo.position.set(0.145, ICE + 0.08, -0.005);
      lanternHalo.scale.set(0.3, 0.3, 1);
      group.add(lanternHalo);
    }

    /* ---------------- Little ice-fishing shanty (warm window) ---------------- */

    const shanty = new THREE.Group();
    shanty.position.set(0.36, FLOOR, -0.29);
    shanty.scale.setScalar(1.18);
    const plankMat = std(0x6b4326, { roughness: 0.78, envMapIntensity: 0.5 });
    const plankDark = std(0x4a2c19, { roughness: 0.85 });
    const shantyWalls = new THREE.Mesh(rbox(0.22, 0.17, 0.16, 0.018, 3), plankMat);
    shantyWalls.position.y = 0.085;
    shanty.add(shantyWalls);

    // Front gable.
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.11, 0);
    gableShape.lineTo(0.11, 0);
    gableShape.lineTo(0, 0.085);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.08);
    const gable = new THREE.Mesh(gableGeo, plankDark);
    gable.position.y = 0.17;
    shanty.add(gable);

    // Snow-covered roof slabs.
    for (const side of [-1, 1]) {
      const slab = new THREE.Mesh(rbox(0.155, 0.02, 0.2, 0.01, 2), plankDark);
      slab.position.set(side * 0.062, 0.213, 0);
      slab.rotation.z = -side * 0.66;
      shanty.add(slab);
      const roofSnow = new THREE.Mesh(snowPillowGeometry(0.145, 0.034, 0.2, 2), snow);
      roofSnow.position.set(side * 0.064, 0.23, 0);
      roofSnow.rotation.z = -side * 0.66;
      shanty.add(roofSnow);
    }
    const ridgeSnow = new THREE.Mesh(snowPillowGeometry(0.07, 0.04, 0.205, 2), snow);
    ridgeSnow.position.set(0, 0.272, 0);
    shanty.add(ridgeSnow);

    // Stove pipe with snow cap.
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.13, 10), std(0x2d2520, { metalness: 0.6, roughness: 0.6 }));
    pipe.position.set(0.065, 0.3, -0.02);
    shanty.add(pipe);
    const pipeSnow = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), snow);
    pipeSnow.scale.y = 0.5;
    pipeSnow.position.set(0.065, 0.365, -0.02);
    shanty.add(pipeSnow);

    // Front wall boards, door and a glowing four-pane window.
    for (const y of [0.035, 0.095, 0.15]) {
      const strip = new THREE.Mesh(rbox(0.22, 0.007, 0.006, 0.002, 1), plankDark);
      strip.position.set(0, y, 0.082);
      shanty.add(strip);
    }
    const shantyDoor = new THREE.Mesh(rbox(0.055, 0.13, 0.012, 0.008, 2), plankDark);
    shantyDoor.position.set(0.07, 0.067, 0.083);
    shanty.add(shantyDoor);
    const windowFrame = new THREE.Mesh(rbox(0.078, 0.072, 0.012, 0.006, 2), plankDark);
    windowFrame.position.set(-0.04, 0.112, 0.082);
    shanty.add(windowFrame);
    const shantyWindowMat = glowMat(2.05, 1.16, 0.43);
    const shantyWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.052), shantyWindowMat);
    shantyWindow.position.set(-0.04, 0.112, 0.0895);
    shanty.add(shantyWindow);
    const muntinV = new THREE.Mesh(rbox(0.007, 0.056, 0.005, 0.002, 1), plankDark);
    muntinV.position.set(-0.04, 0.112, 0.092);
    shanty.add(muntinV);
    const muntinH = new THREE.Mesh(rbox(0.062, 0.007, 0.005, 0.002, 1), plankDark);
    muntinH.position.set(-0.04, 0.112, 0.092);
    shanty.add(muntinH);
    group.add(shanty);

    let shantyHalo = null;
    if (glowTexture) {
      shantyHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture, color: 0xffb066, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      shantyHalo.position.set(0.313, FLOOR + 0.132, -0.18);
      shantyHalo.scale.set(0.38, 0.38, 1);
      group.add(shantyHalo);
    }

    /* ---------------- Pines behind and beside ---------------- */

    const pines = [
      [-0.43, -0.18, 0.78, 0x1c4337],
      [-0.18, -0.36, 0.62, 0x183a30],
      [0.46, -0.13, 0.72, 0x1d4639],
      [0.49, -0.32, 0.46, 0x1a3d33]
    ];
    for (const [px, pz, height, color] of pines) {
      const pine = createMiniPine(height, color);
      pine.position.set(px, FLOOR - 0.012, pz);
      pine.scale.setScalar(1.05);
      group.add(pine);
    }

    /* ---------------- Swaying reeds beside the lake ---------------- */

    const reeds = [];
    const reedStemMat = std(0x75623a, { roughness: 0.88 });
    const reedHeadMat = std(0x5b3620, { roughness: 0.95 });
    const reedRnd = mulberry32(8821);

    function addReedCluster(baseX, baseZ, count, baseHeight) {
      for (let i = 0; i < count; i++) {
        const reed = new THREE.Group();
        const h = baseHeight * (0.72 + reedRnd() * 0.55);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, h, 6), reedStemMat);
        stem.position.y = h / 2;
        reed.add(stem);
        const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.062, 4, 8), reedHeadMat);
        head.position.y = h + 0.018;
        reed.add(head);
        const blade = new THREE.Mesh(rbox(0.009, h * 0.55, 0.003, 0.001, 1), reedStemMat);
        blade.position.set(0.018, h * 0.42, 0);
        blade.rotation.z = -0.28;
        reed.add(blade);
        reed.position.set(
          baseX + (reedRnd() - 0.5) * 0.07,
          FLOOR - 0.008,
          baseZ + (reedRnd() - 0.5) * 0.055
        );
        reed.userData.phase = reedRnd() * TAU;
        reed.userData.amp = 0.055 + reedRnd() * 0.045;
        group.add(reed);
        reeds.push(reed);
      }
    }
    addReedCluster(-0.33, -0.125, 5, 0.32);
    addReedCluster(0.33, 0.055, 4, 0.3);

    /* ---------------- Low frosty shrubs at the front ---------------- */

    const frostMat = std(0x86aea9, {
      roughness: 0.94, envMapIntensity: 0.5, emissive: 0x243a3c, emissiveIntensity: 0.32
    });
    const frostSnow = snowMat({ color: 0xf1f7ff });
    const shrubRnd = mulberry32(3307);
    const shrubGeo = new THREE.IcosahedronGeometry(1, 1);

    function addShrubCluster(baseX, baseZ, scale, blobs) {
      const cluster = new THREE.Group();
      for (let i = 0; i < blobs; i++) {
        const r = (0.042 + shrubRnd() * 0.035) * scale;
        const blob = new THREE.Mesh(shrubGeo, frostMat);
        blob.position.set(
          (shrubRnd() - 0.5) * 0.12 * scale,
          r * 0.52,
          (shrubRnd() - 0.5) * 0.07 * scale
        );
        blob.scale.set(r * 1.2, r * 0.8, r);
        blob.rotation.y = shrubRnd() * TAU;
        cluster.add(blob);
        const cap = new THREE.Mesh(shrubGeo, frostSnow);
        cap.position.copy(blob.position).add(new THREE.Vector3(0.005, r * 0.48, 0.01));
        cap.scale.set(r * 0.75, r * 0.34, r * 0.62);
        cluster.add(cap);
      }
      cluster.position.set(baseX, FLOOR - 0.005, baseZ);
      group.add(cluster);
    }
    addShrubCluster(-0.385, 0.335, 1.16, 5);
    addShrubCluster(0.385, 0.315, 1.22, 5);
    addShrubCluster(0.02, 0.42, 0.84, 3);

    /* ---------------- Fish that leaps from the hole ---------------- */

    const fish = new THREE.Group();
    const fishBodyMat = std(0xe28a3e, {
      roughness: 0.32, metalness: 0.35, emissive: 0x4a220a, emissiveIntensity: 0.45, envMapIntensity: 1.0
    });
    const fishBellyMat = std(0xf2d5a2, { roughness: 0.46, metalness: 0.1 });
    const fishFinMat = std(0xc9733a, { roughness: 0.4, metalness: 0.2 });
    const fishBody = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), fishBodyMat);
    fishBody.scale.set(0.073, 0.033, 0.025);
    fish.add(fishBody);
    const fishBelly = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), fishBellyMat);
    fishBelly.scale.set(0.058, 0.02, 0.021);
    fishBelly.position.set(0.006, -0.013, 0.006);
    fish.add(fishBelly);
    const fishTail = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.062, 4, 1), fishFinMat);
    fishTail.rotation.z = Math.PI / 2;
    fishTail.scale.z = 0.24;
    fishTail.position.x = -0.092;
    fish.add(fishTail);
    const fishDorsal = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.032, 4, 1), fishFinMat);
    fishDorsal.scale.z = 0.3;
    fishDorsal.position.set(-0.006, 0.033, 0);
    fish.add(fishDorsal);
    const fishEye = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), new THREE.MeshBasicMaterial({ color: 0x160d08 }));
    fishEye.position.set(0.05, 0.012, 0.021);
    fish.add(fishEye);
    fish.visible = false;
    group.add(fish);

    // Splash ring and droplets on the ice.
    const splashRingMat = new THREE.MeshBasicMaterial({
      color: 0xe4f3ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
    });
    const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.062, 0.08, 26), splashRingMat);
    splashRing.rotation.x = -Math.PI / 2;
    splashRing.position.set(HOLE_X, ICE + 0.012, HOLE_Z);
    splashRing.visible = false;
    group.add(splashRing);

    const dropMat = new THREE.MeshBasicMaterial({ color: 0xe8f5ff, transparent: true, opacity: 0.9 });
    const dropGeo = new THREE.SphereGeometry(0.0075, 8, 6);
    const drops = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * TAU + 0.35;
      const radial = 0.55 + (i % 3) * 0.26;
      const drop = new THREE.Mesh(dropGeo, dropMat);
      drop.visible = false;
      drop.userData = {
        angle,
        radial,
        vy: 1.15 + (i % 4) * 0.13
      };
      group.add(drop);
      drops.push(drop);
    }

    /* ---------------- Animation ---------------- */

    const JUMP_PERIOD = 7.0;
    const JUMP_START = 1.4;
    const JUMP_DUR = 1.1;

    function update(time) {
      // Grandad gives the rod a small, occasional lift and wiggle.
      const rodCycle = (time + 0.7) % 5.2;
      let tease = 0;
      if (rodCycle > 2.9 && rodCycle < 4.5) {
        const u = (rodCycle - 2.9) / 1.6;
        tease = Math.sin(u * Math.PI * 2.0) * Math.sin(u * Math.PI);
      }
      rodGroup.rotation.z = ROD_BASE_Z + 0.22 * tease;
      rodGroup.rotation.x = ROD_BASE_X + 0.06 * tease;

      // Keep the fishing line joined to the moving rod tip.
      rodGroup.updateMatrix();
      rodTipNow.set(0, 0.4, 0).applyMatrix4(rodGroup.matrix);
      line.position.copy(lineTop).add(rodTipNow).multiplyScalar(0.5);
      lineDirection.subVectors(rodTipNow, lineTop);
      const lineLength = Math.max(0.05, lineDirection.length());
      line.quaternion.setFromUnitVectors(UP, lineDirection.normalize());
      line.scale.set(1, lineLength / lineBaseLength, 1);

      // Reeds sway very gently behind the lake.
      for (const reed of reeds) {
        const phase = reed.userData.phase;
        const amp = reed.userData.amp;
        reed.rotation.z = Math.sin(time * 1.25 + phase) * amp + Math.sin(time * 2.1 + phase * 1.7) * amp * 0.25;
        reed.rotation.x = Math.sin(time * 0.85 + phase * 1.4) * amp * 0.55;
      }

      // Fish cycle: wait, leap out of the hole, flop back down.
      const cycle = (time + 2.6) % JUMP_PERIOD;
      const jp = (cycle - JUMP_START) / JUMP_DUR;
      if (jp > 0 && jp < 1) {
        const arc = Math.sin(Math.PI * jp);
        const pop = Math.min(1, jp * 6, (1 - jp) * 6);
        fish.visible = true;
        fish.position.set(
          HOLE_X + 0.022 * jp,
          ICE + 0.012 + arc * 0.34,
          HOLE_Z + 0.032 * arc
        );
        fish.rotation.set(
          0.24 * Math.sin(jp * 8.0),
          0.55 * arc,
          0.7 + jp * 4.8
        );
        fish.scale.setScalar(1.04 * Math.max(0.1, pop));
      } else {
        fish.visible = false;
      }

      // Splash when the fish drops back through the hole.
      const sq = (cycle - (JUMP_START + JUMP_DUR)) / 0.55;
      if (sq >= 0 && sq <= 1) {
        splashRing.visible = true;
        const ringScale = 1 + sq * 2.1;
        splashRing.scale.setScalar(ringScale);
        splashRingMat.opacity = 0.85 * Math.pow(1 - sq, 2);
        for (const drop of drops) {
          const { angle, radial, vy } = drop.userData;
          drop.visible = sq < 0.96;
          drop.position.set(
            HOLE_X + Math.cos(angle) * radial * sq * 0.1,
            ICE + 0.014 + (vy * sq - 2.0 * sq * sq) * 0.42,
            HOLE_Z + Math.sin(angle) * radial * sq * 0.085
          );
          const scale = 1 - sq * 0.45;
          drop.scale.setScalar(scale);
        }
      } else {
        splashRing.visible = false;
        for (const drop of drops) drop.visible = false;
      }

      // Bobbing float and soft ripple.
      bobber.position.y = ICE + 0.018 + 0.0055 * Math.sin(time * 2.3);
      bobberCap.position.y = 0.01;
      if (bobberHalo) {
        bobberHalo.position.y = bobber.position.y;
        bobberHalo.material.opacity = 0.15 + 0.05 * Math.sin(time * 2.3);
      }
      const ripplePulse = 0.5 + 0.5 * Math.sin(time * 2.0 - 0.6);
      ripple.scale.setScalar(0.9 + ripplePulse * 0.45);
      rippleMat.opacity = (0.1 + 0.13 * (1 - ripplePulse)) * (sq >= 0 && sq <= 1 ? 0.2 : 1);

      // Warm lantern and shanty window gently flicker.
      const lf = 0.92 + 0.06 * Math.sin(time * 7.3) + 0.035 * Math.sin(time * 13.1 + 1.2);
      lanternOrbMat.color.setRGB(2.5 * lf, 1.3 * lf, 0.48 * lf);
      if (lanternHalo) lanternHalo.material.opacity = 0.18 * lf;
      const wf = 0.93 + 0.05 * Math.sin(time * 2.1 + 0.4) + 0.025 * Math.sin(time * 6.4 + 1.1);
      shantyWindowMat.color.setRGB(2.05 * wf, 1.16 * wf, 0.43 * wf);
      if (shantyHalo) shantyHalo.material.opacity = 0.14 * wf;
    }

    // Merge all static leaf meshes that share a material to cut draw calls.
    // Animated pieces stay separate so their motion is untouched.
    const dynamic = new Set([
      rodGroup, line, fish, splashRing, bobber, ripple,
      lanternOrb, shantyWindow, bobberHalo, lanternHalo, shantyHalo,
      ...drops, ...reeds
    ].filter(Boolean));
    mergeStaticMeshes(group, {
      skip: (mesh) => {
        let node = mesh;
        while (node && node !== group) {
          if (dynamic.has(node)) return true;
          node = node.parent;
        }
        return false;
      }
    });

    // Put everything in a clean pose before the first visible frame.
    update(0);

    return { group, update };
  }
};
