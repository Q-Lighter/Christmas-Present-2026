import * as THREE from 'three';
import {
  canvasTexture,
  createBrushedCanvases,
  createDawnCanvas,
  createFlameTexture,
  createGlowTexture,
  createNoiseBumpCanvas,
  createParchmentCanvas,
  createContactShadowTexture,
  createSnowTexture,
  createWoodSet,
  heightToNormalCanvas
} from './textures.js';

export function createMaterials(renderer, quality = {}) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tf = quality.mobile ? 0.72 : 1;
  const W = (v) => Math.max(128, Math.round(v * tf));

  /* ---------- Wood sets ---------- */

  const tableWood = createWoodSet({
    w: W(1024), h: W(512), seed: 11,
    palette: ['#2d150b', '#552c16', '#794321'],
    grain: 34, bend: 2.7, contrast: 0.9, roughBase: 96, roughSpread: 92, streakFreq: 68,
    knots: [
      { x: 0.23, y: 0.4, r: 0.048, rings: 40 },
      { x: 0.71, y: 0.67, r: 0.036, rings: 34 },
      { x: 0.9, y: 0.22, r: 0.028, rings: 28 }
    ],
    repeat: [2.15, 1],
    normalStrength: 2.4
  }, anisotropy);

  const logWood = createWoodSet({
    w: W(512), h: W(384), seed: 27,
    palette: ['#170d09', '#312016', '#4c3323'],
    grain: 15, vertical: true, bend: 2.3, contrast: 0.86, roughBase: 198, roughSpread: 44, streakFreq: 44,
    knots: [
      { x: 0.32, y: 0.58, r: 0.05, rings: 24 },
      { x: 0.74, y: 0.28, r: 0.038, rings: 20 }
    ],
    repeat: [1, 2]
  }, anisotropy);

  const beamWood = createWoodSet({
    w: W(512), h: W(256), seed: 41,
    palette: ['#1b0f0a', '#382216', '#563620'],
    grain: 22, bend: 2.6, contrast: 0.88, roughBase: 112, roughSpread: 72, streakFreq: 48,
    repeat: [2, 1]
  }, anisotropy);

  // Polished plinth wood: grain runs around the base (horizontal rings), not
  // up and down the profile, so it reads as turned solid wood.
  const plinthWood = createWoodSet({
    w: W(512), h: W(512), seed: 53,
    palette: ['#2c140a', '#5e3016', '#905026'],
    grain: 15, vertical: false, bend: 2.2, contrast: 0.9, roughBase: 64, roughSpread: 62, streakFreq: 70,
    knots: [{ x: 0.34, y: 0.42, r: 0.026, rings: 22 }],
    repeat: [2, 1],
    normalStrength: 2.0
  }, anisotropy);

  const floorWood = createWoodSet({
    w: W(512), h: W(512), seed: 67,
    palette: ['#120b08', '#2a1c14', '#402c1d'],
    grain: 15, bend: 3.3, contrast: 0.94, roughBase: 152, roughSpread: 78, streakFreq: 40,
    repeat: [4, 4]
  }, anisotropy);

  /* ---------- Metal / noise textures ---------- */

  const brassCanvases = createBrushedCanvases(W(256), 7);
  const brassRepeat = [2, 1];
  const brassRough = canvasTexture(brassCanvases.roughness, { srgb: false, repeat: brassRepeat, anisotropy });
  const brassBump = canvasTexture(brassCanvases.bump, { srgb: false, repeat: brassRepeat, anisotropy });
  const brassNormal = canvasTexture(
    heightToNormalCanvas(brassCanvases.bump, 1.8),
    { srgb: false, repeat: brassRepeat, anisotropy }
  );

  const noiseCanvas = createNoiseBumpCanvas(128, 17);
  const noiseBump = canvasTexture(noiseCanvas, { srgb: false, repeat: [2, 2], anisotropy });

  /* ---------- Materials ---------- */

  const table = new THREE.MeshPhysicalMaterial({
    map: tableWood.map,
    roughnessMap: tableWood.roughnessMap,
    bumpMap: tableWood.bumpMap,
    normalMap: tableWood.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    bumpScale: 0.034,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.38,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.72
  });

  const log = new THREE.MeshStandardMaterial({
    map: logWood.map,
    roughnessMap: logWood.roughnessMap,
    bumpMap: logWood.bumpMap,
    bumpScale: 0.075,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.32
  });

  const beam = new THREE.MeshPhysicalMaterial({
    map: beamWood.map,
    roughnessMap: beamWood.roughnessMap,
    bumpMap: beamWood.bumpMap,
    bumpScale: 0.045,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.62,
    envMapIntensity: 0.4
  });

  const plinth = new THREE.MeshPhysicalMaterial({
    map: plinthWood.map,
    roughnessMap: plinthWood.roughnessMap,
    bumpMap: plinthWood.bumpMap,
    normalMap: plinthWood.normalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    bumpScale: 0.026,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.74,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.0
  });

  const floor = new THREE.MeshStandardMaterial({
    map: floorWood.map,
    roughnessMap: floorWood.roughnessMap,
    bumpMap: floorWood.bumpMap,
    bumpScale: 0.04,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.24
  });

  // Polished brass rings and fittings: warm gold with a soft brushed sheen.
  const brass = new THREE.MeshStandardMaterial({
    color: 0xc79a52,
    metalness: 1,
    roughness: 0.46,
    roughnessMap: brassRough,
    bumpMap: brassBump,
    normalMap: brassNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    bumpScale: 0.014,
    envMapIntensity: 2.35
  });

  // Aged brass for the nameplate: a little brighter so the lettering stays clear.
  const antiqueBrass = new THREE.MeshStandardMaterial({
    color: 0xb08a55,
    metalness: 0.96,
    roughness: 0.94,
    roughnessMap: brassRough,
    bumpMap: brassBump,
    normalMap: brassNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    bumpScale: 0.015,
    envMapIntensity: 2.05
  });

  const iron = new THREE.MeshStandardMaterial({
    color: 0x1c1714,
    metalness: 0.72,
    roughness: 0.56,
    envMapIntensity: 0.7
  });

  const plaster = new THREE.MeshStandardMaterial({
    color: 0x8a775f,
    roughness: 1,
    metalness: 0,
    bumpMap: noiseBump,
    bumpScale: 0.05,
    envMapIntensity: 0.2
  });

  const stoneColors = [0x544e48, 0x605952, 0x49433e, 0x6b6259];
  const stones = stoneColors.map((color) => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.94,
    metalness: 0,
    bumpMap: noiseBump,
    bumpScale: 0.065,
    envMapIntensity: 0.34
  }));

  const soot = new THREE.MeshStandardMaterial({
    color: 0x070504,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.05
  });

  const pine = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.2
  });

  const pineCore = new THREE.MeshStandardMaterial({
    color: 0x13251a,
    roughness: 0.92,
    metalness: 0,
    envMapIntensity: 0.22
  });

  const bark = new THREE.MeshStandardMaterial({
    color: 0x352317,
    roughness: 0.95,
    metalness: 0,
    bumpMap: noiseBump,
    bumpScale: 0.08,
    envMapIntensity: 0.22
  });

  const curtain = new THREE.MeshStandardMaterial({
    color: 0x2b3828,
    roughness: 0.94,
    metalness: 0,
    bumpMap: noiseBump,
    bumpScale: 0.03,
    envMapIntensity: 0.24,
    side: THREE.DoubleSide
  });

  const velvetRed = new THREE.MeshPhysicalMaterial({
    color: 0x7d1921,
    roughness: 0.84,
    metalness: 0,
    sheen: 1,
    sheenColor: new THREE.Color(0xff8d78),
    sheenRoughness: 0.5,
    bumpMap: noiseBump,
    bumpScale: 0.02,
    envMapIntensity: 0.35
  });

  const velvetCream = new THREE.MeshPhysicalMaterial({
    color: 0xe2cfaf,
    roughness: 0.88,
    metalness: 0,
    sheen: 0.8,
    sheenColor: new THREE.Color(0xfff0d8),
    sheenRoughness: 0.55,
    bumpMap: noiseBump,
    bumpScale: 0.02,
    envMapIntensity: 0.32
  });

  const velvetGreen = new THREE.MeshPhysicalMaterial({
    color: 0x1b3327,
    roughness: 0.86,
    metalness: 0,
    sheen: 1,
    sheenColor: new THREE.Color(0x7da68b),
    sheenRoughness: 0.5,
    envMapIntensity: 0.35
  });

  const satinWine = new THREE.MeshPhysicalMaterial({
    color: 0x74131b,
    roughness: 0.43,
    metalness: 0,
    sheen: 1,
    sheenColor: new THREE.Color(0xff9f8e),
    sheenRoughness: 0.3,
    clearcoat: 0.22,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.7
  });

  const berryRed = new THREE.MeshPhysicalMaterial({
    color: 0xa5151e,
    roughness: 0.27,
    metalness: 0,
    clearcoat: 0.72,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.85
  });

  const gold = new THREE.MeshStandardMaterial({
    color: 0xd2a553,
    metalness: 1,
    roughness: 0.22,
    envMapIntensity: 1.5
  });

  const pinecone = new THREE.MeshStandardMaterial({
    color: 0x4b2e19,
    roughness: 0.92,
    metalness: 0,
    bumpMap: noiseBump,
    bumpScale: 0.06,
    envMapIntensity: 0.3
  });

  const snow = new THREE.MeshStandardMaterial({
    color: 0xe9efff,
    roughness: 0.86,
    metalness: 0,
    emissive: new THREE.Color(0x26324a),
    emissiveIntensity: 0.28,
    envMapIntensity: 0.55
  });

  /* ---------- Image textures ---------- */

  const parchmentCanvas = createParchmentCanvas(W(640), W(880), 3, true);
  const parchmentMap = canvasTexture(parchmentCanvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
  const parchmentBump = canvasTexture(parchmentCanvas, { srgb: false, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });

  // A CSS-ready version. Small JPEG keeps the page light.
  let parchmentDataURL = '';
  try {
    parchmentDataURL = parchmentCanvas.toDataURL('image/jpeg', 0.86);
  } catch (error) {
    parchmentDataURL = '';
  }

  const dawnCanvas = createDawnCanvas(W(512), W(704));
  const dawnMap = canvasTexture(dawnCanvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });

  const envelopeCanvas = createParchmentCanvas(W(448), W(612), 9, false);
  const envelopeMap = canvasTexture(envelopeCanvas, { srgb: true, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });
  const envelopeBump = canvasTexture(envelopeCanvas, { srgb: false, wrap: THREE.ClampToEdgeWrapping, anisotropy: 4 });

  return {
    table, log, beam, plinth, floor, brass, antiqueBrass, iron, plaster, stones, soot,
    pine, pineCore, bark, curtain, velvetRed, velvetCream, velvetGreen, satinWine,
    berryRed, gold, pinecone, snow,
    textures: {
      parchmentMap, parchmentBump, parchmentDataURL, dawnMap, envelopeMap, envelopeBump,
      noiseBump, brassRough, brassBump,
      glow: createGlowTexture(),
      snow: createSnowTexture(),
      flame: createFlameTexture(),
      contactShadow: createContactShadowTexture()
    },
    sets: { tableWood, logWood, beamWood, plinthWood, floorWood }
  };
}
