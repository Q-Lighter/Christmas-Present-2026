import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createSnow } from './snow.js';
import { lathe } from './utils/geometry.js';
import { mergeStaticMeshes } from './utils/merge.js';
import { clamp, easeOutBack, easeOutCubic } from './utils/math.js';
import { loadScene } from './scenes/index.js';
import { createSnowBasin } from './scenes/kit.js';

const CENTER = new THREE.Vector3(...CONFIG.globe.center); // world
const LOCAL_CENTER = new THREE.Vector3(0, CONFIG.globe.center[1], 0);
const GLOBE_RADIUS = CONFIG.globe.radius;

// Shared additive glass shader for both quality tiers: a crisp Fresnel rim,
// curved window reflections that bend around the sphere, sharp pin glints and
// a clear centre with no milky haze.
const GLASS_FRAG = /* glsl */`
  precision highp float;
  uniform vec3 uCool;
  uniform vec3 uWarm;
  uniform float uIntensity;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  // A reflected window pane: rounded rectangle in reflection space with soft
  // edges and a mullion cross, so the reflection curves with the glass.
  float windowPane(vec3 R, vec3 C, vec3 T, vec3 B, vec2 halfSize, float soft) {
    float d = dot(R, C);
    if (d < 0.08) return 0.0;
    vec2 p = vec2(dot(R, T), dot(R, B)) / d;
    vec2 q = abs(p) - halfSize;
    float dist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float mask = 1.0 - smoothstep(-soft, soft, dist);
    float bars = smoothstep(0.012, 0.032, abs(p.x)) * smoothstep(0.012, 0.032, abs(p.y));
    float grad = 0.7 + 0.3 * clamp(p.y / halfSize.y * 0.5 + 0.5, 0.0, 1.0);
    return mask * (0.35 + 0.65 * bars) * grad;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 3.0);
    float edge = pow(1.0 - ndv, 9.0);
    vec3 R = reflect(-V, N);

    // Thin Fresnel edge only: a fine bright line at grazing angles, nothing
    // in the centre and no broad white outline.
    vec3 rim = mix(uCool, uWarm, 0.24) * (fresnel * 0.09 + edge * 0.24);

    // Curved window reflections, fixed in the room.
    vec3 C1 = normalize(vec3(-0.62, 0.44, 0.65));
    vec3 T1 = normalize(cross(vec3(0.0, 1.0, 0.0), C1));
    vec3 B1 = normalize(cross(C1, T1));
    float w1 = windowPane(R, C1, T1, B1, vec2(0.20, 0.32), 0.022);

    vec3 C2 = normalize(vec3(0.74, 0.18, 0.65));
    vec3 T2 = normalize(cross(vec3(0.0, 1.0, 0.0), C2));
    vec3 B2 = normalize(cross(C2, T2));
    float w2 = windowPane(R, C2, T2, B2, vec2(0.10, 0.26), 0.022);

    // Broad soft studio sheen behind the panes.
    float soft1 = pow(max(dot(R, C1), 0.0), 9.0);
    float soft2 = pow(max(dot(R, C2), 0.0), 12.0);

    vec3 col = rim;
    // Faint reflections that never cover the contents.
    col += uWarm * (w1 * 0.16 + soft1 * 0.035);
    col += uCool * (w2 * 0.12 + soft2 * 0.03);

    // Sharp pin glints from two small bright lamps.
    vec3 L1 = normalize(vec3(-0.48, 0.68, 0.68));
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 620.0);
    float halo1 = pow(max(dot(N, H1), 0.0), 80.0) * 0.02;
    vec3 L2 = normalize(vec3(0.76, 0.24, 0.5));
    vec3 H2 = normalize(L2 + V);
    float spec2 = pow(max(dot(N, H2), 0.0), 380.0) * 0.24;
    col += vec3(0.92, 0.96, 1.0) * spec1 * 0.42;
    col += vec3(0.94, 0.9, 0.82) * (halo1 + spec2) * 0.5;

    // Subtle cool lens band near the edge hints at glass thickness.
    float lens = smoothstep(0.34, 0.12, ndv) * smoothstep(0.03, 0.12, ndv);
    col += mix(uCool, uWarm, 0.4) * lens * 0.035;

    gl_FragColor = vec4(col * uIntensity, 1.0);
  }
`;

function clearGroup(object, keepTextures = null) {
  for (let i = object.children.length - 1; i >= 0; i--) {
    const child = object.children[i];
    clearGroup(child, keepTextures);
    if (child.isMesh || child.isPoints || child.isSprite) {
      if (child.geometry) child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (!material) continue;
        // Only free textures this scene owns; shared app textures stay alive
        // for the table, letter and next globe.
        for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'alphaMap', 'emissiveMap']) {
          const tex = material[key];
          if (tex && tex.isCanvasTexture && !(keepTextures && keepTextures.has(tex))) tex.dispose();
        }
        material.dispose();
      }
    }
    object.remove(child);
  }
}

export function createSnowglobe({ mats, quality = {}, lights, warmup = null }) {
  const mobile = Boolean(quality.mobile);
  const group = new THREE.Group();
  group.position.set(...CONFIG.globe.world);

  /* ---------------- Turned wooden plinth: wide tier, glass seated on top ---------------- */

  // Two smooth turned parts only: the wide foot ring and the main body. The
  // body keeps its own height (never stretched); its top is a compact rolled
  // lip that hugs the glass, which now sits directly on the body (the old
  // tall shoulder above the upper brass band is gone, and the glass, scene
  // and snow are lowered to meet the new lip at y = 0.752).
  const plinthProfile = [
    [0.000, 0.000], [1.060, 0.000], [1.140, 0.010], [1.190, 0.032],
    [1.215, 0.070], [1.222, 0.105], [1.212, 0.140], [1.180, 0.168],
    [1.120, 0.188], [1.050, 0.198], [1.010, 0.206], [0.992, 0.222],
    [0.984, 0.246], [0.982, 0.290], [0.986, 0.340], [0.990, 0.390],
    [0.986, 0.440], [0.970, 0.490], [0.945, 0.532], [0.915, 0.566],
    [0.888, 0.600], [0.870, 0.640], [0.860, 0.685],
    [0.856, 0.705], [0.840, 0.724], [0.812, 0.738], [0.780, 0.746],
    [0.745, 0.750], [0.722, 0.752]
  ];

  const baseGroup = new THREE.Group();

  const base = new THREE.Mesh(lathe(plinthProfile, mobile ? 64 : 104), mats.plinth);
  base.castShadow = true;
  base.receiveShadow = true;
  baseGroup.add(base);

  // Four polished brass rings on the turned wood: the foot step, a waist
  // ring, the shoulder ring and the lip that seats the glass.
  for (const [radius, tube, y] of [
    [0.999, 0.017, 0.214],
    [0.989, 0.011, 0.402],
    [0.868, 0.014, 0.663],
    [0.785, 0.013, 0.744]
  ]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, mobile ? 64 : 112), mats.brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    baseGroup.add(band);
  }

  mergeStaticMeshes(baseGroup);
  group.add(baseGroup);

  /* ---------------- Curved brass nameplate wrapped around the base ---------------- */

  const PLATE = {
    y: 0.362,
    height: 0.262,
    arc: 0.98,
    innerR: 0.978,
    outerR: 1.016,
    bevel: 0.016
  };

  // A curved band extruded around the plinth axis. The cross-section profile is
  // rounded at both edges, and the grid is subdivided along the arc so the
  // brass catches light smoothly all the way around.
  function curvedBandGeometry({ innerR, outerR, halfHeight, halfArc, segments = 40, bevel = 0.012 }) {
    const H = halfHeight;
    const br = Math.min(bevel, H * 0.45);
    const profile = [
      [innerR, -H],
      [outerR - br * 0.6, -H],
      [outerR - br * 0.14, -H + br * 0.16],
      [outerR, -H + br * 0.55],
      [outerR, -H + br * 1.15],
      [outerR, 0],
      [outerR, H - br * 1.15],
      [outerR, H - br * 0.55],
      [outerR - br * 0.14, H - br * 0.16],
      [outerR - br * 0.6, H],
      [innerR, H]
    ];
    const positions = [];
    const uvs = [];
    const indices = [];
    const rows = profile.length;
    const cols = segments + 1;
    for (let j = 0; j < cols; j++) {
      const a = -halfArc + (j / segments) * halfArc * 2;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      for (let k = 0; k < rows; k++) {
        const [r, y] = profile[k];
        positions.push(sa * r, y, ca * r);
        uvs.push((a * outerR) / (halfArc * 2 * outerR) + 0.5, (y + H) / (H * 2));
      }
    }
    for (let j = 0; j < segments; j++) {
      for (let k = 0; k < rows - 1; k++) {
        const a = j * rows + k;
        const b = j * rows + k + 1;
        const c = (j + 1) * rows + k;
        const d = (j + 1) * rows + k + 1;
        indices.push(a, c, b, c, d, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const plate = new THREE.Group();
  plate.position.set(0, PLATE.y, 0);
  group.add(plate);

  const plateMesh = new THREE.Mesh(
    curvedBandGeometry({
      innerR: PLATE.innerR,
      outerR: PLATE.outerR,
      halfHeight: PLATE.height * 0.5,
      halfArc: PLATE.arc * 0.5,
      segments: mobile ? 28 : 44,
      bevel: PLATE.bevel
    }),
    mats.antiqueBrass
  );
  plateMesh.castShadow = true;
  plateMesh.receiveShadow = true;
  plate.add(plateMesh);

  const rivetGeo = new THREE.SphereGeometry(0.015, 10, 8);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const a = sx * (PLATE.arc * 0.5 - 0.105);
      const rr = PLATE.outerR + 0.006;
      const rivet = new THREE.Mesh(rivetGeo, mats.brass);
      rivet.position.set(Math.sin(a) * rr, sy * PLATE.height * 0.31, Math.cos(a) * rr);
      rivet.castShadow = true;
      plate.add(rivet);
    }
  }

  // Raised brass lettering texture (transparent except for the lettering).
  const engraveCanvas = document.createElement('canvas');
  engraveCanvas.width = 1024;
  engraveCanvas.height = 244;
  const engraveCtx = engraveCanvas.getContext('2d');
  const engraveTexture = new THREE.CanvasTexture(engraveCanvas);
  engraveTexture.colorSpace = THREE.SRGBColorSpace;
  engraveTexture.anisotropy = Math.min(8, quality.anisotropy || 4);

  const engraveMat = new THREE.MeshBasicMaterial({
    map: engraveTexture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  // The lettering follows the curve of the plate, wrapped on a thin shell just
  // above the brass face so the name bends around the base with it.
  function engravedShellGeometry() {
    const halfArc = PLATE.arc * 0.5 - 0.045;
    const faceH = PLATE.height * 0.5 - PLATE.bevel * 0.9;
    const R = PLATE.outerR + 0.0022;
    const segs = mobile ? 24 : 36;
    const rows = 6;
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let j = 0; j <= segs; j++) {
      const u = j / segs;
      const a = -halfArc + u * halfArc * 2;
      for (let k = 0; k <= rows; k++) {
        const v = k / rows;
        positions.push(Math.sin(a) * R, -faceH + v * faceH * 2, Math.cos(a) * R);
        uvs.push(u, v);
      }
    }
    const cols = rows + 1;
    for (let j = 0; j < segs; j++) {
      for (let k = 0; k < rows; k++) {
        const a = j * cols + k;
        const b = a + 1;
        const c = (j + 1) * cols + k;
        const d = c + 1;
        indices.push(a, c, b, c, d, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const engraveMesh = new THREE.Mesh(engravedShellGeometry(), engraveMat);
  engraveMesh.renderOrder = 6;
  plate.add(engraveMesh);

  mergeStaticMeshes(plate, { skip: (object) => object === engraveMesh });

  let engravedName = null;

  function drawEngraving(name) {
    const ctx = engraveCtx;
    const w = engraveCanvas.width;
    const h = engraveCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!name) {
      engraveTexture.needsUpdate = true;
      return;
    }

    const family = '"Cinzel", "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontSize = 160;
    ctx.font = `700 ${fontSize}px ${family}`;
    const maxWidth = w * 0.84;
    const width = ctx.measureText(name).width;
    if (width > maxWidth) {
      fontSize = Math.floor(fontSize * (maxWidth / width));
    }
    ctx.font = `700 ${fontSize}px ${family}`;

    const cx = w / 2;
    const cy = h / 2 + 3;

    ctx.save();
    ctx.shadowColor = 'rgba(20, 9, 3, 0.92)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(24, 12, 5, 0.96)';
    ctx.fillText(name, cx, cy);
    ctx.restore();

    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(42, 21, 9, 0.78)';
    ctx.lineWidth = 3.2;
    ctx.strokeText(name, cx, cy);

    const grad = ctx.createLinearGradient(0, h * 0.25, 0, h * 0.8);
    grad.addColorStop(0, '#fff4dd');
    grad.addColorStop(0.36, '#eed7a8');
    grad.addColorStop(0.68, '#c39c64');
    grad.addColorStop(1, '#8a6335');
    ctx.fillStyle = grad;
    ctx.fillText(name, cx, cy);

    ctx.strokeStyle = 'rgba(255, 247, 222, 0.38)';
    ctx.lineWidth = 1.1;
    ctx.strokeText(name, cx, cy - 1.4);

    engraveTexture.needsUpdate = true;
  }

  /* ---------------- Crystal-clear glass ---------------- */

  const glassGeo = new THREE.SphereGeometry(
    GLOBE_RADIUS,
    mobile ? 44 : 80,
    mobile ? 30 : 52
  );
  let glassMat;
  let setGlassWake;
  let glass;

  if (mobile) {
    // Phone tier: one additive shell with a tiny procedural reflection.
    // No environment sampling, no clearcoat, no second rim sphere.
    glassMat = new THREE.ShaderMaterial({
      name: 'PhoneGlassShader',
      uniforms: {
        uCool: { value: new THREE.Color(0xc6ddff) },
        uWarm: { value: new THREE.Color(0xfff0dc) },
        uIntensity: { value: 1.0 }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: GLASS_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    });
    glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.copy(LOCAL_CENTER);
    glass.renderOrder = 10;
    glass.castShadow = false;
    glass.receiveShadow = false;
    group.add(glass);
    setGlassWake = (wake) => { glassMat.uniforms.uIntensity.value = 1.0 + 0.08 * wake; };
  } else {
    // Desktop: dark additive physical shell for real reflections, plus a thin
    // Fresnel rim with two small window glints.
    glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x000000,
      metalness: 0,
      roughness: 0.02,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 0.62,
      ior: 1.48,
      specularIntensity: 1,
      specularColor: 0xffffff,
      depthWrite: false
    });
    glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.copy(LOCAL_CENTER);
    glass.renderOrder = 10;
    glass.castShadow = false;
    glass.receiveShadow = false;
    group.add(glass);

    // Real refractive glass shell (desktop tier): light passing through the
    // crystal bends slightly and picks up a cool tint, while the additive
    // shell above supplies the studio reflections.
    const transmissionMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.045,
      transmission: 1.0,
      thickness: 0.07,
      ior: 1.46,
      attenuationColor: new THREE.Color(0xd9eeff),
      attenuationDistance: 2.4,
      clearcoat: 0.6,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9,
      specularIntensity: 0.6,
      depthWrite: false
    });
    const glassBody = new THREE.Mesh(glassGeo, transmissionMat);
    glassBody.position.copy(LOCAL_CENTER);
    glassBody.scale.setScalar(0.997);
    glassBody.renderOrder = 9;
    glassBody.castShadow = false;
    glassBody.receiveShadow = false;
    group.add(glassBody);

    const rimMat = new THREE.ShaderMaterial({
      uniforms: {
        uCool: { value: new THREE.Color(0xc6ddff) },
        uWarm: { value: new THREE.Color(0xfff0dc) },
        uIntensity: { value: 1.0 }
      },
      vertexShader: /* glsl */`
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: GLASS_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false
    });
    const glassRim = new THREE.Mesh(glassGeo, rimMat);
    glassRim.position.copy(LOCAL_CENTER);
    glassRim.scale.setScalar(1.004);
    glassRim.renderOrder = 12;
    group.add(glassRim);
    setGlassWake = (wake) => {
      glassMat.envMapIntensity = 0.58 + 0.12 * wake;
      rimMat.uniforms.uIntensity.value = 0.9 + 0.1 * wake;
    };
  }

  /* ---------------- Visible glass thickness where it meets the collar ---------------- */

  {
    const seatY = 0.772;
    const seatDy = seatY - LOCAL_CENTER.y;
    const seatR = Math.sqrt(Math.max(0.04, GLOBE_RADIUS * GLOBE_RADIUS - seatDy * seatDy)) + 0.002;
    const seatGeo = new THREE.TorusGeometry(seatR, 0.024, mobile ? 8 : 14, mobile ? 44 : 96);
    const seatMat = mobile
      ? new THREE.MeshStandardMaterial({
          color: 0xd7e7f7, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.5,
          envMapIntensity: 1.5
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xd9ecff, roughness: 0.03, metalness: 0, transmission: 0.92, thickness: 0.16,
          ior: 1.5, attenuationColor: new THREE.Color(0xcfe6ff), attenuationDistance: 0.7,
          clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.5, transparent: true, opacity: 0.96
        });
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.rotation.x = Math.PI / 2;
    seat.position.set(0, seatY, 0);
    seat.renderOrder = 11;
    group.add(seat);
    // A thin bright lip catches the light along the top of the glass seat.
    const lipGeo = new THREE.TorusGeometry(seatR + 0.014, 0.0045, 6, mobile ? 44 : 96);
    const lipMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.85, 0.93, 1.0), transparent: true, opacity: mobile ? 0.2 : 0.24,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    const lip = new THREE.Mesh(lipGeo, lipMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.set(0, seatY + 0.012, 0);
    lip.renderOrder = 12;
    group.add(lip);
  }

  /* ---------------- Varied, light snow ---------------- */

  const snow = createSnow({
    count: mobile ? 680 : 1450,
    radius: GLOBE_RADIUS * 0.955,
    texture: mats.textures.snow,
    pixelScale: 1900,
    maxPoint: mobile ? 12 : 18,
    size: mobile ? 0.95 : 1.0
  });
  snow.points.position.copy(LOCAL_CENTER);
  group.add(snow.points);

  // A plain snow ground for the waiting (locked) globe, so it is sealed to the
  // collar too. Scenes bring their own detailed basin and hide this one.
  const lockedSnowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
    emissive: new THREE.Color(0x2c3a58),
    emissiveIntensity: 0.34,
    envMapIntensity: 0.5
  });
  const lockedBasin = createSnowBasin({
    radius: GLOBE_RADIUS,
    topY: -0.5,
    amp: 0.02,
    seed: 3,
    footprints: [],
    mobile,
    material: lockedSnowMat
  });
  lockedBasin.mesh.position.copy(LOCAL_CENTER);
  group.add(lockedBasin.mesh);

  /* ---------------- Grounding shadow and a quiet warm pool ---------------- */

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 3.1),
    new THREE.MeshBasicMaterial({
      map: mats.textures.contactShadow,
      transparent: true,
      opacity: 0.78,
      color: 0x000000,
      depthWrite: false,
      toneMapped: false
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.004, 0.08);
  shadowPlane.renderOrder = 2;
  group.add(shadowPlane);

  const lightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 4.6),
    new THREE.MeshBasicMaterial({
      map: mats.textures.glow,
      transparent: true,
      opacity: 0.22,
      color: new THREE.Color().setRGB(1.0, 0.72, 0.44),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    })
  );
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.0055, 0.24);
  lightPool.renderOrder = 3;
  group.add(lightPool);

  // Soft volumetric haze from the warm key-light side behind the glass.
  if (mats?.textures?.glow) {
    const haze = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mats.textures.glow,
      color: 0xffd4ac,
      transparent: true,
      opacity: mobile ? 0.055 : 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false
    }));
    haze.position.set(-0.72, 2.64, -1.3);
    haze.scale.set(4.2, 3.5, 1);
    haze.renderOrder = 1;
    group.add(haze);
  }

  /* ---------------- Scene slot (lazy loaded) ---------------- */

  const sceneRoot = new THREE.Group();
  sceneRoot.position.copy(LOCAL_CENTER);
  const sharedTextures = new Set(
    Object.values(mats?.textures || {}).filter((tex) => tex && tex.isTexture)
  );
  sceneRoot.visible = false;
  group.add(sceneRoot);

  let sceneHandle = null;
  let sceneName = null;
  let reveal = 0;
  let pendingReveal = 0;
  let loadToken = 0;
  let sceneGlow = 0;
  // Room-darkness request of the scene on show. It is only changed when a new
  // scene is built, so the dark fade holds steady while a swap swirl starts.
  let darknessValue = 0;

  function clearScene() {
    loadToken++;
    if (sceneHandle) {
      clearGroup(sceneRoot, sharedTextures);
      sceneHandle = null;
      sceneName = null;
      reveal = 0;
      sceneRoot.visible = false;
      sceneRoot.scale.setScalar(1);
      sceneRoot.rotation.set(0, 0, 0);
      sceneRoot.position.copy(LOCAL_CENTER);
    }
    lockedBasin.visible = true;
  }

  function applyReveal() {
    if (!sceneHandle) return;
    reveal = clamp(pendingReveal);
    if (reveal <= 0.001) {
      sceneRoot.visible = false;
      lockedBasin.visible = true;
      return;
    }
    sceneRoot.visible = true;
    lockedBasin.visible = false;
    const s = 0.14 + 0.86 * easeOutBack(reveal, 0.85);
    sceneRoot.scale.setScalar(Math.max(0.02, s));
    sceneRoot.position.set(0, LOCAL_CENTER.y + (1 - easeOutCubic(reveal)) * -0.07, 0);
    sceneRoot.rotation.y = (1 - easeOutCubic(reveal)) * -0.4;
  }

  async function prepareScene(name) {
    clearScene();
    pendingReveal = 0;
    const token = loadToken;
    let module = null;
    try {
      module = await loadScene(name);
    } catch (error) {
      console.error('Scene module could not load', error);
      return;
    }
    if (!module || token !== loadToken) return;
    try {
      sceneHandle = module.create({ mats, quality, mobile });
    } catch (error) {
      console.error('Scene could not be built', name, error);
      sceneHandle = null;
      return;
    }
    sceneName = name;
    darknessValue = sceneHandle.darkness || 0;
    sceneRoot.add(sceneHandle.group);
    // Compile the new scene's shaders while it is still hidden behind the
    // snowstorm, so nothing stutters when the scene first appears.
    if (warmup) {
      try { warmup(sceneHandle.group); } catch (error) { /* compile is best-effort */ }
    }
    applyReveal();
  }

  function setSceneReveal(p) {
    pendingReveal = clamp(p);
    if (!sceneHandle) return;
    applyReveal();
  }

  function setEngraving(name) {
    if (name !== engravedName) {
      engravedName = name;
      drawEngraving(name);
    }
  }

  function setEngravingReveal(opacity) {
    engraveMat.opacity = clamp(opacity);
    engraveMesh.visible = engraveMat.opacity > 0.002;
  }

  function reset() {
    clearScene();
    pendingReveal = 0;
    sceneGlow = 0;
    darknessValue = 0;
    setEngraving(null);
    setEngravingReveal(0);
    snow.setStorm(0);
    snow.setBrightness(1.16);
    lightPool.material.opacity = 0.18;
  }

  function setSceneGlow(amount) {
    sceneGlow = clamp(amount);
    lightPool.material.opacity = 0.18 + 0.08 * sceneGlow;
  }

  function getPlateAnchorWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0, 0.0, PLATE.outerR + 0.03)).clone();
  }

  function getPlateRightWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    const a = PLATE.arc * 0.5 * 0.9;
    const r = PLATE.outerR + 0.02;
    return plate.localToWorld(target.set(Math.sin(a) * r, 0, Math.cos(a) * r)).clone();
  }

  function getPlateUpWorld(target = new THREE.Vector3()) {
    plate.updateWorldMatrix(true, false);
    return plate.localToWorld(target.set(0, PLATE.height * 0.48, PLATE.outerR + 0.02)).clone();
  }

  function update(time, dt) {
    snow.advance(dt);
    snow.update(time);
    // Soft breathing pool of warm light on the table under the globe. Scenes
    // that ask for a near-black room (darkness: 1) spill a stronger pool.
    const darkBoost = 1 + 1.7 * darknessValue;
    lightPool.material.opacity = (0.18 + 0.08 * sceneGlow) * darkBoost * (0.9 + 0.1 * Math.sin(time * 1.55));
    if (sceneHandle && sceneRoot.visible) {
      sceneHandle.update?.(time, dt, reveal);
    }
  }

  return {
    group,
    glass,
    glassMat,
    setGlassWake,
    plate,
    snow,
    sceneRoot,
    get centerWorld() { return CENTER.clone(); },
    get sceneName() { return sceneName; },
    get reveal() { return reveal; },
    get darkness() { return darknessValue; },
    prepareScene,
    clearScene,
    setSceneReveal,
    setEngraving,
    setEngravingReveal,
    setSceneGlow,
    reset,
    update,
    getPlateAnchorWorld,
    getPlateRightWorld,
    getPlateUpWorld
  };
}
