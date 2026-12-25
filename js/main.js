// Family Christmas Snowglobes: bootstrap, lights, state, input.
import * as THREE from 'three';
import {
  COMP_ASPECT, MESSAGES, canonicalName, readStoredName, writeStoredName, handleResetParam,
} from './config.js';
import { buildEnvironment } from './env.js';
import { buildRoom } from './room.js';
import { SnowGlobe } from './globe.js';
import { PostPipeline } from './framing.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('scene');
const veil = document.getElementById('veil');

async function fontsReady() {
  if (!document.fonts) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('600 100px Cinzel'),
        document.fonts.load('500 24px "Cormorant Garamond"'),
        document.fonts.load('400 32px "Pinyon Script"'),
        document.fonts.ready,
      ]),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch {
    /* system fonts are fine as a fallback */
  }
}

async function start() {
  handleResetParam();
  await fontsReady();

  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x05060a, 1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass encodes sRGB itself
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05060a);
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.5;

  // fixed portrait camera
  const camera = new THREE.PerspectiveCamera(40, COMP_ASPECT, 0.1, 40);
  camera.position.set(0, 1.5, 4.65);
  camera.lookAt(0, 0.66, -0.15);

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  /* ---------------- lights ---------------- */

  const hemi = new THREE.HemisphereLight(0x3a4e7c, 0x2a170a, 0.26);
  scene.add(hemi);

  // warm key from front-left, casts soft shadows on the table
  const key = new THREE.SpotLight(0xffd7a3, 32, 14, 0.58, 0.9, 2);
  key.position.set(-1.35, 2.95, 2.75);
  key.target.position.set(0.02, 0.3, 0.22);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.8;
  key.shadow.camera.far = 9;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);

  // soft warm fill from front-right for the nameplate and the letter
  const fill = new THREE.SpotLight(0xffc98f, 6.5, 10, 0.62, 1.0, 2);
  fill.position.set(1.7, 1.45, 2.9);
  fill.target.position.set(0.22, 0.2, 0.42);
  scene.add(fill, fill.target);

  // high front light near the camera axis: rolls a highlight across the brass plate and glass
  const sheen = new THREE.SpotLight(0xffe8c8, 8, 9, 0.34, 1.0, 2);
  sheen.position.set(0.4, 2.15, 3.5);
  sheen.target.position.set(0, 0.22, 0.3);
  scene.add(sheen, sheen.target);

  // low warm bounce from just below the camera axis: rolls a soft highlight across the brass plate
  const bounce = new THREE.SpotLight(0xffd9a8, 6.5, 8, 0.32, 1.0, 2);
  bounce.position.set(0.3, -0.55, 4.2);
  bounce.target.position.set(0, 0.31, 0.34);
  scene.add(bounce, bounce.target);

  /* ---------------- world ---------------- */

  const room = buildRoom(scene, { aniso });
  const globe = new SnowGlobe(scene, { aniso });

  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || Math.min(window.innerWidth, window.innerHeight) < 620;
  const post = new PostPipeline(renderer, scene, camera, {
    coarse,
    focus: camera.position.distanceTo(new THREE.Vector3(0, 0.95, 0)),
    focusRange: 2.95,
    blurMax: 0.0078,
  });

  /* ---------------- UI ---------------- */

  const ui = createUI({
    onSubmitName: (raw) => {
      const name = canonicalName(raw);
      if (!name) {
        ui.showNameError(MESSAGES.notListed);
        return;
      }
      ui.closeNamePanel();
      writeStoredName(name);
      globe.unlock(name);
    },
  });

  const stored = readStoredName();
  if (stored) globe.unlock(stored, { instant: true });

  /* ---------------- pointer input ---------------- */

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // Maps a screen point onto the fixed camera frustum (same math as the screen pass).
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = (clientX - rect.left) / rect.width;
    const sy = (clientY - rect.top) / rect.height;
    const aspect = rect.width / rect.height;
    const nx = (sx * 2 - 1) * (aspect / COMP_ASPECT);
    const ny = 1 - sy * 2;
    if (Math.abs(nx) > 1.001 || Math.abs(ny) > 1.001) return null;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    const targets = globe.interactiveTargets;
    if (!targets.length) return null;
    const hits = raycaster.intersectObjects(targets, false);
    return hits.length ? hits[0].object : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (ui.isLetterOpen() || ui.isNameOpen()) return;
    const obj = pick(e.clientX, e.clientY);
    if (!obj) return;
    if (obj === globe.plateHit) {
      ui.openNamePanel();
      canvas.style.cursor = 'default';
    } else if (obj === globe.letter.hit && globe.letter.available) {
      ui.openLetter(globe.currentName);
    }
  });

  let hoverRaf = 0;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    lastX = e.clientX;
    lastY = e.clientY;
    if (hoverRaf) return;
    hoverRaf = requestAnimationFrame(() => {
      hoverRaf = 0;
      const obj = ui.isLetterOpen() || ui.isNameOpen() ? null : pick(lastX, lastY);
      canvas.style.cursor = obj ? 'pointer' : 'default';
    });
  });

  /* ---------------- sizing ---------------- */

  function resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    post.setSize(w, h, dpr);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  resize();

  /* ---------------- loop ---------------- */

  const clock = new THREE.Clock();
  let elapsed = 0;
  let frames = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    room.update(dt, elapsed);
    globe.update(dt, elapsed);
    post.render(dt, elapsed);
    frames++;
    if (frames === 3) {
      veil.classList.add('veil-hidden');
      document.body.dataset.state = globe.unlocked ? 'unlocked' : 'locked';
    }
  });
}

start().catch((err) => {
  console.error(err);
  if (veil) veil.querySelector('span').textContent = 'This story needs WebGL. Please open it in a newer browser.';
});
