// Snowglobe assembly: turned walnut plinth, brushed brass nameplate, glass globe with
// transmission, inner scene mount, snow particle system, base foliage with fairy lights,
// and the sealed letter beside the globe.
import * as THREE from 'three';
import { makeWood, makeSnowSprite, makeGlowSprite, createNameplate, mulberry32 } from './textures.js';
import { clamp, smoothstep, easeOutBack } from './config.js';
import { createSceneFor } from './scenes/index.js';
import { Envelope } from './letter.js';

export const GLOBE = {
  centreY: 0.95,   // globe centre height
  radius: 0.42,    // glass outer radius
  inner: 0.396,    // snow containment radius
  sceneY: 0.638,   // snow surface inside the globe
};

const GCY = GLOBE.centreY;
const RIN = GLOBE.inner;
const SNOW_N = 540;

export class SnowGlobe {
  constructor(scene, env = {}) {
    this.aniso = env.aniso || 4;
    this.rnd = mulberry32(1225);
    this.group = new THREE.Group();
    this.group.name = 'snowglobe';
    scene.add(this.group);

    this.glowTex = makeGlowSprite(128);
    this.snowTex = makeSnowSprite(64);

    this.swirl = 0;
    this.swirlTarget = 0;
    this.anim = null;
    this.unlocked = false;
    this.currentName = null;
    this.sceneGroup = null;
    this.innerRoot = new THREE.Group();
    this.innerRoot.position.set(0, GCY, 0);
    this.group.add(this.innerRoot);

    this._buildPlinth();
    this._buildGlass();
    this._buildSnowBase();
    this._buildSnow();
    this._buildInnerLights();
    this._buildBaseDecor();
    this._buildLetter();

    this._flash = 0;
    this._engraveStep = -1;
  }

  /* ------------------------------------------------------------ */
  /* Construction                                                  */
  /* ------------------------------------------------------------ */

  _buildPlinth() {
    const rnd = this.rnd;

    const wood = makeWood({
      seed: 44, size: 512, base: [84, 50, 26], dark: [22, 11, 6], hi: [138, 86, 46],
      rings: 5, stretch: 0.95, roughBase: 0.34, roughSpan: 0.26, aniso: this.aniso, name: 'plinth-wood',
    });
    wood.map.repeat.set(2, 1.4);
    wood.roughnessMap.repeat.set(2, 1.4);
    wood.bumpMap.repeat.set(2, 1.4);
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: wood.map, roughnessMap: wood.roughnessMap, bumpMap: wood.bumpMap, bumpScale: 0.018,
      roughness: 1.0, metalness: 0.0, clearcoat: 0.5, clearcoatRoughness: 0.22, envMapIntensity: 0.8,
    });

    // lathe profile [radius, height]
    const profile = [
      [0.0, 0.0], [0.298, 0.0], [0.334, 0.006], [0.349, 0.02], [0.352, 0.048], [0.348, 0.071],
      [0.318, 0.086], [0.326, 0.099], [0.333, 0.118], [0.333, 0.288], [0.323, 0.317], [0.301, 0.336],
      [0.262, 0.352], [0.228, 0.376], [0.205, 0.41], [0.198, 0.446], [0.209, 0.478], [0.239, 0.505],
      [0.276, 0.522], [0.295, 0.54], [0.299, 0.565], [0.291, 0.578], [0.27, 0.572], [0.20, 0.56], [0.0, 0.556],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const plinth = new THREE.Mesh(new THREE.LatheGeometry(profile, 112), woodMat);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    // brass rings and collar
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd2a04a, metalness: 1.0, roughness: 0.27, envMapIntensity: 1.45,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.3535, 0.0085, 14, 96), brass);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 0.074;
    ring1.castShadow = true;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.3255, 0.006, 12, 96), brass);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.323;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.015, 16, 96), brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.574;
    collar.castShadow = true;
    this.group.add(ring1, ring2, collar);

    // ---- nameplate (curved brass band on the front of the drum) ----
    this.plate = createNameplate(this.aniso);
    const th = 0.43 / 0.334; // arc angle for a 0.43 wide plate on the drum
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xc79a4c, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.7,
    });
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3358, 0.3358, 0.168, 64, 1, true, -th / 2 - 0.024, th + 0.048),
      rimMat
    );
    rim.position.y = 0.205;
    rim.castShadow = true;

    this.plateMat = new THREE.MeshStandardMaterial({
      map: this.plate.color, roughnessMap: this.plate.rough, bumpMap: this.plate.bump, bumpScale: 0.012,
      metalness: 1.0, roughness: 1.0, envMapIntensity: 2.2,
      emissive: new THREE.Color(0xffb347), emissiveIntensity: 0,
    });
    const face = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3382, 0.3382, 0.15, 64, 1, true, -th / 2, th),
      this.plateMat
    );
    face.position.y = 0.205;
    face.receiveShadow = true;
    this.group.add(rim, face);

    // invisible, generous tap target for the nameplate
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    this.plateHit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.372, 0.372, 0.26, 16, 1, false, -0.85, 1.7),
      hitMat
    );
    this.plateHit.position.y = 0.205;
    this.plateHit.name = 'nameplate-hit';
    this.group.add(this.plateHit);

    // soft pulsing hint glow in front of the blank plate
    const hintMat = new THREE.SpriteMaterial({
      map: this.glowTex, color: new THREE.Color().setRGB(1.0, 0.72, 0.32),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0,
    });
    this.hintGlow = new THREE.Sprite(hintMat);
    this.hintGlow.position.set(0, 0.21, 0.415);
    this.hintGlow.scale.set(0.42, 0.24, 1);
    this.hintGlow.renderOrder = 8;
    this.group.add(this.hintGlow);

    // deterministic jitter helper used by later decor
    this._rnd = rnd;
  }

  _buildGlass() {
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.035, transmission: 1.0, ior: 1.5,
      thickness: 0.26, attenuationColor: new THREE.Color(0xdfe9ff), attenuationDistance: 2.4,
      specularIntensity: 1.0, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.5,
      transparent: false, opacity: 1.0,
    });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(GLOBE.radius, 72, 52), this.glassMat);
    glass.position.y = GCY;
    glass.castShadow = false;
    glass.receiveShadow = false;
    this.glass = glass;
    this.group.add(glass);
  }

  _buildSnowBase() {
    // shallow dome that closes the bottom of the globe
    const a = 0.235, h = 0.035;
    const Rs = (a * a + h * h) / (2 * h);
    const theta = Math.asin(a / Rs);
    const geo = new THREE.SphereGeometry(Rs, 48, 10, 0, Math.PI * 2, 0, theta);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe8f0ff, roughness: 0.9, metalness: 0.0, emissive: 0x2c3c62, emissiveIntensity: 0.45,
    });
    const base = new THREE.Mesh(geo, mat);
    base.position.set(0, GLOBE.sceneY - h - Rs * Math.cos(theta), 0);
    this.group.add(base);
  }

  _buildSnow() {
    const N = SNOW_N;
    this.snow = {
      theta: new Float32Array(N),
      speed: new Float32Array(N),
      rad: new Float32Array(N),
      y: new Float32Array(N),
      fall: new Float32Array(N),
      wob: new Float32Array(N),
      ph: new Float32Array(N),
    };
    const rnd = this.rnd;
    const halfH = 0.35;
    for (let i = 0; i < N; i++) {
      this.snow.theta[i] = rnd() * Math.PI * 2;
      this.snow.speed[i] = rnd();
      this.snow.rad[i] = Math.sqrt(rnd()) * 0.9;
      this.snow.y[i] = (rnd() * 2 - 1) * halfH;
      this.snow.fall[i] = 0.045 + rnd() * 0.075;
      this.snow.wob[i] = 0.5 + rnd() * 1.6;
      this.snow.ph[i] = rnd() * Math.PI * 2;
    }
    this.halfSnowH = halfH;

    const positions = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    this.snowGeo = geo;
    this.snowAttr = attr;

    this.snowMat = new THREE.PointsMaterial({
      map: this.snowTex, color: new THREE.Color().setRGB(0.9, 0.96, 1.1),
      size: 0.037, sizeAttenuation: true, transparent: true, opacity: 0.85,
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, this.snowMat);
    points.frustumCulled = false;
    points.renderOrder = 15;
    this.group.add(points);
    this.snowPoints = points;
    this._updateSnow(0, 0);
  }

  _buildInnerLights() {
    // warm light inside the globe: the focal glow
    this.innerLight = new THREE.PointLight(0xffdfae, 0.045, 2.6, 2);
    this.innerLight.position.set(0, GCY - 0.02, 0.04);
    this.group.add(this.innerLight);

    // sparkles that appear with the scene
    const N = 7;
    this.sparkles = new THREE.Group();
    this.sparkleData = [];
    const rnd = this.rnd;
    for (let i = 0; i < N; i++) {
      const warm = i % 2 === 0;
      const rgb = warm ? [1.15, 0.78, 0.36] : [0.72, 0.85, 1.15];
      const mat = new THREE.SpriteMaterial({
        map: this.glowTex, color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.0,
      });
      const s = new THREE.Sprite(mat);
      const a = rnd() * Math.PI * 2;
      const rr = 0.07 + rnd() * 0.2;
      const yy = GCY + 0.02 + rnd() * 0.24;
      s.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr * 0.9);
      const sc = 0.08 + rnd() * 0.09;
      s.scale.set(sc, sc, 1);
      s.renderOrder = 13;
      this.sparkles.add(s);
      this.sparkleData.push({ mat, base: 0.5 + rnd() * 0.4, speed: 1.1 + rnd() * 1.8, ph: rnd() * 6.28 });
    }
    this.sparkles.visible = false;
    this.group.add(this.sparkles);
  }

  _buildBaseDecor() {
    const rnd = this.rnd;
    const needleGeo = new THREE.ConeGeometry(0.02, 0.14, 5);
    const greenA = new THREE.MeshStandardMaterial({ color: 0x16351c, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.4 });
    const greenB = new THREE.MeshStandardMaterial({ color: 0x1f4526, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.4 });

    const COUNT = 150;
    const needles = new THREE.InstancedMesh(needleGeo, greenA, COUNT);
    const qY = new THREE.Quaternion();
    const qZ = new THREE.Quaternion();
    const qX = new THREE.Quaternion();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    const XA = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
      const layer = i % 3;
      const R = 0.36 + rnd() * 0.07;
      qY.setFromAxisAngle(UP, -a);
      qZ.setFromAxisAngle(new THREE.Vector3(0, 0, 1), [-1.92, -1.45, -1.15][layer] + (rnd() - 0.5) * 0.35);
      qX.setFromAxisAngle(XA, (rnd() - 0.5) * 0.6);
      q.copy(qY).multiply(qZ).multiply(qX);
      const off = 0.055 + rnd() * 0.03;
      p.set(Math.cos(a) * R + Math.cos(a) * off * 0.4, 0.018 + layer * 0.012, Math.sin(a) * R + Math.sin(a) * off * 0.4);
      s.set(0.8 + rnd() * 0.5, 0.85 + rnd() * 0.5, 0.8 + rnd() * 0.5);
      m.compose(p, q, s);
      needles.setMatrixAt(i, m);
      needles.setColorAt(i, layer === 1 ? new THREE.Color(0xffffff) : new THREE.Color(0xcfd8cf));
    }
    needles.instanceMatrix.needsUpdate = true;
    if (needles.instanceColor) needles.instanceColor.needsUpdate = true;
    needles.frustumCulled = false;
    needles.castShadow = false;
    needles.receiveShadow = true;
    this.group.add(needles);

    // sprigs showing a lighter green
    const needles2 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.016, 0.11, 5), greenB, 60);
    for (let i = 0; i < 60; i++) {
      const a = rnd() * Math.PI * 2;
      const R = 0.37 + rnd() * 0.05;
      qY.setFromAxisAngle(UP, -a);
      qZ.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.7 + (rnd() - 0.5) * 0.9);
      qX.setFromAxisAngle(XA, (rnd() - 0.5) * 0.8);
      q.copy(qY).multiply(qZ).multiply(qX);
      p.set(Math.cos(a) * R, 0.028 + rnd() * 0.03, Math.sin(a) * R);
      s.setScalar(0.8 + rnd() * 0.6);
      m.compose(p, q, s);
      needles2.setMatrixAt(i, m);
    }
    needles2.frustumCulled = false;
    this.group.add(needles2);

    // red berries
    const berries = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.016, 12, 9),
      new THREE.MeshStandardMaterial({ color: 0xb0141c, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.9 }),
      14
    );
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.7 + (rnd() - 0.5) * 0.3;
      const R = 0.385 + rnd() * 0.045;
      m.makeTranslation(Math.cos(a) * R, 0.056 + rnd() * 0.022, Math.sin(a) * R);
      berries.setMatrixAt(i, m);
    }
    berries.frustumCulled = false;
    this.group.add(berries);

    // twinkling fairy lights around the base
    const BULBS = 18;
    this.bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0165, 12, 9),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      BULBS
    );
    this.bulbData = [];
    for (let i = 0; i < BULBS; i++) {
      const a = (i / BULBS) * Math.PI * 2 + 0.15;
      const R = 0.372 + (rnd() - 0.5) * 0.012;
      const y = 0.052 + (rnd() - 0.5) * 0.012;
      m.makeTranslation(Math.cos(a) * R, y, Math.sin(a) * R);
      this.bulbs.setMatrixAt(i, m);
      this.bulbData.push({ warm: i % 4 !== 3, speed: 1.3 + rnd() * 2.1, ph: rnd() * 6.28 });
    }
    this.bulbs.frustumCulled = false;
    this.group.add(this.bulbs);
    this._tickBulbs(0);
  }

  _buildLetter() {
    this.letter = new Envelope({ aniso: this.aniso });
    this.group.add(this.letter.group);
  }

  /* ------------------------------------------------------------ */
  /* State / unlock                                                */
  /* ------------------------------------------------------------ */

  get interactiveTargets() {
    if (this.unlocked) {
      return this.letter.available ? [this.letter.hit] : [];
    }
    if (this.anim) return [];
    return [this.plateHit];
  }

  _buildScene(name) {
    if (this.sceneGroup) {
      this.innerRoot.remove(this.sceneGroup);
      this.sceneGroup = null;
    }
    const g = createSceneFor(name, { glowTex: this.glowTex });
    if (g) {
      g.position.set(0, GLOBE.sceneY - GCY, 0);
      g.scale.setScalar(0.001);
      g.visible = false;
      this.innerRoot.add(g);
    }
    this.sceneGroup = g;
  }

  unlock(name, { instant = false } = {}) {
    if (this.unlocked || this.anim) return;
    this.currentName = name;

    if (instant) {
      this.unlocked = true;
      this.swirl = 0;
      this.swirlTarget = 0;
      this._buildScene(name);
      if (this.sceneGroup) {
        this.sceneGroup.visible = true;
        this.sceneGroup.scale.setScalar(1);
      }
      this.sparkles.visible = true;
      this.innerLight.intensity = 0.11;
      this.plate.paint(name, 1);
      this._engraveStep = 1;
      this.plateMat.emissiveIntensity = 0;
      this.hintGlow.visible = false;
      this.letter.appear(true);
      return;
    }

    this.anim = { name, t: 0, sceneBuilt: false, letterShown: false };
  }

  _setEngrave(name, p) {
    const step = Math.round(p * 40);
    if (step === this._engraveStep) return;
    this._engraveStep = step;
    this.plate.paint(name, p);
    this.plateMat.emissiveIntensity = 0.3 * Math.sin(Math.PI * clamp(p, 0, 1));
  }

  /* ------------------------------------------------------------ */
  /* Per-frame                                                     */
  /* ------------------------------------------------------------ */

  _tickBulbs(t) {
    const col = new THREE.Color();
    for (let i = 0; i < this.bulbData.length; i++) {
      const b = this.bulbData[i];
      const k = 0.7 + 0.45 * Math.sin(t * b.speed + b.ph) + 0.12 * Math.sin(t * b.speed * 2.7 + b.ph * 2.0);
      if (b.warm) col.setRGB(3.5 * k, 2.15 * k, 0.8 * k);
      else col.setRGB(3.9 * k, 2.65 * k, 1.2 * k);
      this.bulbs.setColorAt(i, col);
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }

  _updateSnow(dt, t) {
    const s = this.snow;
    const sw = this.swirl;
    const N = SNOW_N;
    const arr = this.snowAttr.array;
    const halfH = this.halfSnowH;
    const r2 = RIN * RIN;

    for (let i = 0; i < N; i++) {
      const th = (s.theta[i] += (0.22 + 0.62 * s.speed[i] + sw * 8.8 * (0.55 + 0.45 * s.wob[i] * 0.6)) * dt);
      let y = s.y[i] - s.fall[i] * dt * (1 - 0.4 * sw);
      if (y < -halfH) y += halfH * 2;
      s.y[i] = y;

      const rr = s.rad[i] * (1 + 0.07 * Math.sin(t * s.wob[i] * 1.3 + s.ph[i])) * (1 + 0.34 * sw);
      const yy = y * (1 - 0.1 * sw);
      const maxR = Math.sqrt(Math.max(r2 - yy * yy, 0.0004)) - 0.014;
      const r = rr < maxR ? rr : maxR;
      arr[i * 3] = Math.cos(th) * r;
      arr[i * 3 + 1] = GCY + yy;
      arr[i * 3 + 2] = Math.sin(th) * r;
    }
    this.snowAttr.needsUpdate = true;
    this.snowMat.size = 0.037 * (1 + 0.6 * sw);
    this.snowMat.opacity = 0.82 + 0.18 * sw;
  }

  update(dt, t) {
    // ---- timeline ----
    const a = this.anim;
    if (a) {
      a.t += dt;
      const ta = a.t;
      const rise = smoothstep(0, 0.45, ta);
      const fall = 1 - smoothstep(1.65, 2.65, ta);
      this.swirlTarget = rise * fall;

      if (!a.sceneBuilt && ta >= 1.62) {
        a.sceneBuilt = true;
        this._buildScene(a.name);
        this._flash = 1.0;
      }
      if (a.sceneBuilt && this.sceneGroup) {
        const p = clamp((ta - 1.62) / 0.85, 0, 1);
        this.sceneGroup.visible = true;
        this.sceneGroup.scale.setScalar(Math.max(0.001, p < 1 ? easeOutBack(p) : 1));
        this.sparkles.visible = true;
      }
      const ep = clamp((ta - 1.72) / 1.15, 0, 1);
      if (ep > 0) this._setEngrave(a.name, ep);
      if (ta >= 2.4 && !a.letterShown) {
        a.letterShown = true;
        this.letter.appear(false);
      }
      if (ta >= 3.15) {
        this.swirlTarget = 0;
        this.unlocked = true;
        this.anim = null;
        this.hintGlow.visible = false;
        this.plateMat.emissiveIntensity = 0;
      }
    }
    this.swirl += (this.swirlTarget - this.swirl) * Math.min(1, dt * 6.5);

    // ---- snow ----
    this._updateSnow(dt, t);

    // ---- inner light ----
    const target = this.sceneGroup ? 0.11 : 0.045;
    this.innerLight.intensity += (target - this.innerLight.intensity) * Math.min(1, dt * 2.6);
    this._flash = Math.max(0, this._flash - dt * 2.4);
    this.innerLight.intensity += this._flash * 0.09;

    // ---- sparkles + scene motion ----
    if (this.sparkles.visible) {
      const boost = 0.35 + 0.65 * clamp(1 - this._flash, 0.25, 1);
      for (const sp of this.sparkleData) {
        sp.mat.opacity = sp.base * boost * (0.55 + 0.45 * Math.sin(t * sp.speed + sp.ph));
      }
    }
    if (this.sceneGroup && this.sceneGroup.visible) {
      this.innerRoot.rotation.y += dt * 0.22;
    }

    // ---- base bulbs ----
    this._tickBulbs(t);

    // ---- nameplate hint glow ----
    if (!this.unlocked && !this.anim) {
      const h = this.hintGlow.material;
      h.opacity = 0.11 + 0.07 * Math.sin(t * 2.0);
      this.hintGlow.visible = true;
    } else if (this.hintGlow.visible) {
      const h = this.hintGlow.material;
      h.opacity *= Math.max(0, 1 - dt * 5);
      if (h.opacity < 0.01) this.hintGlow.visible = false;
    }

    // ---- letter ----
    this.letter.update(dt);
  }
}
