import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, easeOutBack, easeOutCubic } from './utils/math.js';

const W = 0.62;
const H = 0.9;

function makeSealStampTexture(fontFamily) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Stamped inner rings.
  ctx.strokeStyle = 'rgba(66, 8, 11, 0.62)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 101, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(66, 8, 11, 0.46)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 89, 0, Math.PI * 2);
  ctx.stroke();

  const family = fontFamily || '"Cinzel", "Cormorant Garamond", Georgia, serif';
  let fontSize = 148;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${fontSize}px ${family}`;
  ctx.fillStyle = 'rgba(255, 160, 128, 0.34)';
  ctx.fillText('J', size / 2 + 1.5, size / 2 - 6 + 3.5);
  ctx.fillStyle = 'rgba(54, 5, 8, 0.94)';
  ctx.fillText('J', size / 2, size / 2 - 6);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * The sealed letter that appears beside the globe.
 * A 3D envelope with a burgundy satin ribbon and a red wax seal stamped "J".
 */
export function createLetter({ mats, quality = {} }) {
  const group = new THREE.Group();
  group.visible = false;
  // Build in a centred content group, then lay the envelope flat on the
  // table to the right of the globe, seal face up.
  const content = new THREE.Group();
  content.position.set(0, -H * 0.5, 0);
  group.add(content);

  const basePosition = new THREE.Vector3(0.93, 0.026, 1.70);
  const baseRotation = new THREE.Euler(-Math.PI / 2, -0.60, 0, 'YXZ');
  group.position.copy(basePosition);
  group.rotation.copy(baseRotation);

  /* ---------- Aged envelope body ---------- */

  const envelopeMat = new THREE.MeshPhysicalMaterial({
    map: mats.textures.envelopeMap,
    bumpMap: mats.textures.envelopeBump,
    bumpScale: 0.007,
    color: 0xfff5e6,
    roughness: 0.9,
    metalness: 0,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xfff3dc),
    sheenRoughness: 0.75,
    clearcoat: 0.02,
    envMapIntensity: 0.4
  });

  const body = new THREE.Mesh(
    new RoundedBoxGeometry(W, H, 0.045, 4, 0.026),
    envelopeMat
  );
  body.position.set(0, H / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  content.add(body);

  /* ---------- Folded flap with a hairline gold edge ---------- */

  const flapShape = new THREE.Shape();
  flapShape.moveTo(-W / 2 + 0.004, H - 0.004);
  flapShape.lineTo(W / 2 - 0.004, H - 0.004);
  flapShape.quadraticCurveTo(W * 0.3, H * 0.76, 0.024, H * 0.488);
  flapShape.quadraticCurveTo(0, H * 0.455, -0.024, H * 0.488);
  flapShape.quadraticCurveTo(-W * 0.3, H * 0.76, -W / 2 + 0.004, H - 0.004);

  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.011,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 14,
    steps: 1
  });
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0xead5af,
    roughness: 0.9,
    metalness: 0,
    bumpMap: mats.textures.envelopeBump,
    bumpScale: 0.005,
    envMapIntensity: 0.35
  });
  const flap = new THREE.Mesh(flapGeo, flapMat);
  flap.position.set(0, 0, 0.023);
  flap.castShadow = true;
  content.add(flap);

  const goldPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-W / 2 + 0.026, H - 0.026, 0.044),
    new THREE.Vector3(-W * 0.25, H * 0.712, 0.045),
    new THREE.Vector3(0, H * 0.466, 0.046),
    new THREE.Vector3(W * 0.25, H * 0.712, 0.045),
    new THREE.Vector3(W / 2 - 0.026, H - 0.026, 0.044)
  ]);
  const goldEdge = new THREE.Mesh(
    new THREE.TubeGeometry(goldPath, 44, 0.0042, 6, false),
    mats.brass
  );
  content.add(goldEdge);

  /* ---------- Red wax seal, stamped "J" ---------- */

  const sealGeo = new THREE.SphereGeometry(0.106, 40, 26);
  const sp = sealGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i);
    const y = sp.getY(i);
    const z = sp.getZ(i);
    const a = Math.atan2(y, x);
    const wobble = 1 + 0.055 * Math.sin(a * 7 + 0.5) + 0.022 * Math.sin(a * 13 + 1.2);
    sp.setX(i, x * wobble);
    sp.setY(i, y * wobble);
    sp.setZ(i, z * 0.36 + 0.004 * Math.sin(a * 5));
  }
  sealGeo.computeVertexNormals();

  const waxMat = new THREE.MeshPhysicalMaterial({
    color: 0x8d1419,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xff806a),
    sheenRoughness: 0.35,
    emissive: new THREE.Color(0x290405),
    emissiveIntensity: 0.3,
    envMapIntensity: 1.2
  });
  const seal = new THREE.Mesh(sealGeo, waxMat);
  seal.position.set(0, H * 0.485, 0.06);
  seal.castShadow = true;
  content.add(seal);

  const rimMat = waxMat.clone();
  rimMat.color.setHex(0x771015);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.011, 10, 44), rimMat);
  rim.position.set(0, H * 0.485, 0.094);
  content.add(rim);

  const stampMap = makeSealStampTexture();
  stampMap.anisotropy = Math.min(8, quality.anisotropy || 4);
  const stampMat = new THREE.MeshBasicMaterial({
    map: stampMap,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), stampMat);
  stamp.position.set(0, H * 0.485, 0.101);
  stamp.renderOrder = 8;
  content.add(stamp);

  // A small warm glint that draws the eye to the seal.
  const sealGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mats.textures.glow,
    color: 0xffb16b,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  }));
  sealGlow.position.set(0, H * 0.485, 0.11);
  sealGlow.scale.set(0.5, 0.5, 1);
  sealGlow.renderOrder = 7;
  content.add(sealGlow);

  let visibleReveal = 0;

  function setReveal(p) {
    visibleReveal = clamp(p);
    if (visibleReveal <= 0.001) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const ease = easeOutCubic(visibleReveal);
    const pop = 0.1 + 0.9 * easeOutBack(visibleReveal, 1.25);

    // Settles down flat onto the table with a small turn into place.
    group.position.copy(basePosition);
    group.position.y += (1 - ease) * 0.26;
    group.rotation.set(
      baseRotation.x + (1 - ease) * 0.72,
      baseRotation.y - (1 - ease) * 0.38,
      baseRotation.z,
      'YXZ'
    );
    group.scale.setScalar(Math.max(0.02, pop));
  }

  function showInstant() {
    setReveal(1);
  }

  function hide() {
    visibleReveal = 0;
    group.visible = false;
  }

  const anchor = new THREE.Vector3();
  const right = new THREE.Vector3();
  const top = new THREE.Vector3();

  function getHotspotCenterWorld() {
    group.updateWorldMatrix(true, false);
    return group.localToWorld(anchor.set(0, 0, 0.03)).clone();
  }

  function getHotspotRightWorld() {
    group.updateWorldMatrix(true, false);
    return group.localToWorld(right.set(W * 0.5, 0, 0.03)).clone();
  }

  function getHotspotTopWorld() {
    group.updateWorldMatrix(true, false);
    return group.localToWorld(top.set(0, H * 0.48, 0.03)).clone();
  }

  function update(time) {
    if (!group.visible) return;
    const pulse = 0.23 + 0.1 * Math.sin(time * 2.15) + 0.035 * Math.sin(time * 5.2 + 0.8);
    sealGlow.material.opacity = pulse * Math.min(1, visibleReveal * 1.4);
  }

  return {
    group,
    setReveal,
    showInstant,
    hide,
    update,
    getHotspotCenterWorld,
    getHotspotRightWorld,
    getHotspotTopWorld,
    get reveal() { return visibleReveal; }
  };
}
