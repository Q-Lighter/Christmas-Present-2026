import * as THREE from 'three';
import { CONFIG, normaliseName } from './config.js';
import { createEnvironment } from './environment.js';
import { createMaterials } from './materials.js';
import { createLighting } from './lighting.js';
import { createRoom } from './room.js';
import { createTable } from './table.js';
import { createSnowglobe } from './snowglobe.js';
import { createLetter } from './letter.js';
import { createUI } from './ui.js';
import { Pipeline } from './pipeline.js';
import scenes from './scenes/index.js';

const canvas = document.getElementById('stage');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const mobile = coarsePointer || Math.min(window.innerWidth, window.innerHeight) < 620;

const quality = {
  mobile,
  anisotropy: 4,
  dprCap: mobile ? 1.36 : 1.65,
  minDpr: mobile ? 0.8 : 1.0
};
const DPR_CAP = quality.dprCap;
const MIN_DPR = quality.minDpr;

let renderer = null;
let scene = null;
let camera = null;
let pipeline = null;
let mats = null;
let lights = null;
let room = null;
let table = null;
let snowglobe = null;
let letter3d = null;
let layout = null;
let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, DPR_CAP));
let dprOverride = null;
let elapsed = 0;
let renderedFrames = 0;
let lastFrame = 0;
let perfStart = 0;
let perfFrames = 0;
let perfChecks = 0;
let pageReady = false;

const state = {
  mode: 'locked', // locked | unlocking | unlocked
  overlay: null, // null | unlock | letter
  name: null,
  t: 0,
  speed: prefersReducedMotion ? 2.0 : 1.0,
  letterShown: false
};

/* ---------------- URL reset and storage ---------------- */

const url = new URL(window.location.href);
const resetRequested = url.searchParams.has('reset');
if (resetRequested) {
  clearStoredName();
  url.searchParams.delete('reset');
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

function readStoredName() {
  try {
    return window.localStorage.getItem(CONFIG.storageKey);
  } catch (error) {
    return null;
  }
}

function storeName(name) {
  try {
    window.localStorage.setItem(CONFIG.storageKey, name);
  } catch (error) {
    /* Private browsing can block storage; the visit still works. */
  }
}

function clearStoredName() {
  try {
    window.localStorage.removeItem(CONFIG.storageKey);
  } catch (error) {
    /* ignore */
  }
}

const storedName = resetRequested ? null : normaliseName(readStoredName());

/* ---------------- UI wiring ---------------- */

const ui = createUI({
  onNameplateTap,
  onUnlockOpen() {
    state.overlay = 'unlock';
    updateHotspots();
  },
  onUnlockClose() {
    if (state.overlay === 'unlock') state.overlay = null;
    if (state.mode === 'locked') {
      ui.setHint('Tap the nameplate to begin', { visible: true });
    }
    updateHotspots();
  },
  onUnlockSubmit: handleUnlockSubmit,
  onLetterTap() {
    if (state.mode !== 'unlocked' || state.overlay) return;
    ui.setHint('', { visible: false });
    ui.openLetter(state.name);
  },
  onLetterOpen() {
    state.overlay = 'letter';
    updateHotspots();
  },
  onLetterClose() {
    if (state.overlay === 'letter') state.overlay = null;
    ui.setHint('Tap the letter to open it', { visible: true, quiet: true });
    updateHotspots();
  }
});

/* ---------------- Unlock flow ---------------- */

function onNameplateTap() {
  if (state.mode !== 'locked' || state.overlay) return;
  ui.openUnlock();
}

function handleUnlockSubmit(raw) {
  if (state.mode !== 'locked') return false;
  const name = normaliseName(raw);
  if (!name) return false;

  storeName(name);
  state.overlay = null;
  beginUnlock(name);
  return true;
}

function beginUnlock(name) {
  state.mode = 'unlocking';
  state.name = name;
  state.t = 0;
  state.letterShown = false;

  ui.setHint('', { visible: false });
  snowglobe.prepareScene(name);
  snowglobe.setEngraving(name);
  snowglobe.setEngravingReveal(0);
  snowglobe.setSceneGlow(0);
  snowglobe.setSceneReveal(0);
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(1.36);
  letter3d.hide();
  lights.globe.intensity = 1.9;
  updateHotspots();
}

function finishUnlock() {
  state.mode = 'unlocked';
  state.overlay = null;
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(1.36);
  snowglobe.setSceneReveal(1);
  snowglobe.setEngravingReveal(1);
  snowglobe.setSceneGlow(1);
  letter3d.setReveal(1);
  lights.globe.intensity = 3.15;
  updateHotspots();
  ui.setHint('Tap the letter to open it', { visible: true, autoQuiet: 7000 });
}

function enterUnlockedInstant(name) {
  state.mode = 'unlocked';
  state.overlay = null;
  state.name = name;
  state.letterShown = true;

  snowglobe.prepareScene(name);
  snowglobe.setSceneReveal(1);
  snowglobe.setEngraving(name);
  snowglobe.setEngravingReveal(1);
  snowglobe.setSceneGlow(1);
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(1.36);
  letter3d.showInstant();
  lights.globe.intensity = 3.15;
  updateHotspots();
  ui.setHint('Tap the letter to open it', { visible: true, autoQuiet: 7000 });
}

function updateUnlocking(dt) {
  state.t += dt * state.speed;
  const t = state.t;

  // Dense swirl, then a gentle settle.
  let storm;
  if (t < 0.55) {
    storm = easeOutCubic(t / 0.55);
  } else if (t < 2.0) {
    storm = 1.0 + 0.06 * Math.sin((t - 0.55) * 9.0);
  } else {
    storm = 1.0 - easeInOutCubic(clamp01((t - 2.0) / 2.15));
  }
  snowglobe.snow.setStorm(Math.max(0, storm));
  snowglobe.snow.setBrightness(1.36 + 0.44 * Math.max(0, storm));

  // Snow settles to reveal this name's scene.
  const revealP = clamp01((t - 2.1) / 2.15);
  snowglobe.setSceneReveal(revealP);
  snowglobe.setSceneGlow(revealP);

  // The name engraves itself in the brass.
  const engraveP = clamp01((t - 2.75) / 1.1);
  snowglobe.setEngravingReveal(easeOutCubic(engraveP));

  // The warm light inside the globe rises with the reveal.
  lights.globe.intensity = 1.9 + 1.25 * easeOutCubic(clamp01(t / 3.7));

  // The sealed letter pops into place beside the globe.
  const letterP = clamp01((t - 3.85) / 0.9);
  letter3d.setReveal(letterP);
  if (letterP > 0.6) state.letterShown = true;

  if (t >= 4.82) finishUnlock();
}

/* ---------------- Layout and invisible hotspots ---------------- */

function computeLayout() {
  const vw = ui.app.clientWidth || window.innerWidth;
  const vh = ui.app.clientHeight || window.innerHeight;
  const A = CONFIG.baseAspect;
  // The portrait frame always fills the full screen height. On wide screens
  // it is narrower than the viewport (soft blurred sides); on tall phones it
  // is wider (the centre crop fills the screen, with no side blur at all).
  const compH = vh;
  const compW = vh * A;
  return {
    vw,
    vh,
    compW,
    compH,
    compX: (vw - compW) / 2,
    compY: (vh - compH) / 2
  };
}

function projectToViewport(worldVector) {
  const v = worldVector.clone().project(camera);
  return {
    x: layout.compX + (v.x * 0.5 + 0.5) * layout.compW,
    y: layout.compY + (0.5 - v.y * 0.5) * layout.compH,
    z: v.z
  };
}

function rectFromWorld(center, right, top, options) {
  const { minW, minH, scaleX = 1.12, scaleY = 1.1, pad = 6 } = options;
  const c = projectToViewport(center);
  const r = projectToViewport(right);
  const t = projectToViewport(top);

  if (c.z > 1 || c.z < -1) return null;
  if (c.x < -30 || c.x > layout.vw + 30 || c.y < -30 || c.y > layout.vh + 30) return null;

  const halfW = Math.max(8, Math.abs(r.x - c.x) * scaleX);
  const halfH = Math.max(8, Math.abs(t.y - c.y) * scaleY);
  const width = Math.max(minW, halfW * 2);
  const height = Math.max(minH, halfH * 2);

  let left = c.x - width / 2;
  let topPx = c.y - height / 2;

  // Keep the tap target inside the viewport when its centre is visible.
  if (c.x >= 0 && c.x <= layout.vw && c.y >= 0 && c.y <= layout.vh) {
    left = Math.max(pad, Math.min(layout.vw - width - pad, left));
    topPx = Math.max(pad, Math.min(layout.vh - height - pad, topPx));
  }

  return { left, top: topPx, width, height };
}

function updateHotspots() {
  if (!pageReady || !snowglobe || !letter3d || !layout) return;
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);

  // Nameplate: only while locked and no overlay is covering the stage.
  const plateEnabled = state.mode === 'locked' && state.overlay === null;
  ui.setHotspotEnabled(ui.nameplateHit, plateEnabled);
  if (plateEnabled) {
    const rect = rectFromWorld(
      snowglobe.getPlateAnchorWorld(),
      snowglobe.getPlateRightWorld(),
      snowglobe.getPlateUpWorld(),
      { minW: mobile ? 136 : 122, minH: 46, scaleX: 1.14, scaleY: 1.55 }
    );
    if (rect) ui.positionHotspot(ui.nameplateHit, rect);
    else ui.hideHotspot(ui.nameplateHit);
  }

  // Letter: only once it is revealed and on the table.
  const letterEnabled =
    state.mode === 'unlocked' &&
    state.overlay === null &&
    letter3d.reveal > 0.985;
  ui.setHotspotEnabled(ui.letterHit, letterEnabled);
  if (letterEnabled) {
    const rect = rectFromWorld(
      letter3d.getHotspotCenterWorld(),
      letter3d.getHotspotRightWorld(),
      letter3d.getHotspotTopWorld(),
      { minW: mobile ? 96 : 88, minH: mobile ? 122 : 112, scaleX: 1.14, scaleY: 1.04 }
    );
    if (rect) ui.positionHotspot(ui.letterHit, rect);
    else ui.hideHotspot(ui.letterHit);
  }
}

let resizeQueued = false;

function resize() {
  if (!renderer || !pipeline || !snowglobe) return;
  // Pick up late devicePixelRatio changes (zoom, monitor switch, mobile
  // viewport settling) unless the performance governor already lowered it.
  if (dprOverride === null) {
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, DPR_CAP));
  }
  layout = computeLayout();
  const physical = pipeline.setSize({
    viewportW: layout.vw,
    viewportH: layout.vh,
    compW: layout.compW,
    compH: layout.compH,
    pixelRatio: dpr
  });
  const pixelScale = (physical.ch * 0.5) / Math.tan(THREE.MathUtils.degToRad(CONFIG.fov * 0.5));
  snowglobe.snow.setPixelScale(pixelScale);
  updateHotspots();
}

function queueResize() {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    resize();
  });
}

/* ---------------- Render loop ---------------- */

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t) {
  t = clamp01(t);
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t) {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function frame(now) {
  requestAnimationFrame(frame);

  const rawDt = Math.max(0.001, (now - lastFrame) / 1000);
  const dtReal = Math.min(0.05, rawDt);
  lastFrame = now;
  elapsed += dtReal;

  // Catch device-pixel-ratio changes that arrive after start-up (for example
  // browser zoom, a monitor switch, or a phone settling its viewport).
  if (dprOverride === null) {
    const wantedDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, DPR_CAP));
    if (Math.abs(wantedDpr - dpr) > 0.01) queueResize();
  }

  if (state.mode === 'unlocking') {
    // Capped at 0.25s: slow phones still finish on time, and a background
    // tab cannot fast-forward the whole reveal when it comes back.
    updateUnlocking(Math.min(0.25, rawDt));
  } else {
    snowglobe.snow.setStorm(0);
    snowglobe.snow.setBrightness(1.36);
  }

  // Light the cabin: flicker fire, candles and fairy lights.
  lights.update(elapsed);
  room.update(elapsed);
  table.update(elapsed);
  snowglobe.update(elapsed, dtReal);
  letter3d.update(elapsed);

  // The globe lights breathe gently and stay the focal point.
  const wake = state.mode === 'unlocked' ? 1 : state.mode === 'unlocking' ? snowglobe.reveal : 0;
  snowglobe.globeGlow.material.opacity = 0.25 + 0.12 * wake + 0.022 * Math.sin(elapsed * 1.8);
  snowglobe.glassMat.envMapIntensity = 2.4 + 0.15 * wake;

  pipeline.render(dtReal, elapsed);
  renderedFrames++;

  // Hide the loader once the first real frames are on screen.
  if (!pageReady && renderedFrames >= 3) {
    pageReady = true;
    ui.hideLoader();
    updateHotspots();
    perfStart = now + 5200;
    perfFrames = 0;
  }

  // Adaptive resolution keeps mid-range phones smooth.
  if (pageReady && dpr > MIN_DPR + 0.01 && state.overlay !== 'letter' && state.mode !== 'unlocking' && !document.hidden) {
    if (perfStart && now >= perfStart) {
      perfFrames++;
      if (now - perfStart > 3000) {
        const fps = (perfFrames * 1000) / (now - perfStart);
        if (fps < 28 && perfChecks < (mobile ? 3 : 2)) {
          dpr = Math.max(MIN_DPR, dpr - (mobile ? 0.18 : 0.2));
          dprOverride = dpr;
          perfChecks++;
          resize();
        }
        perfStart = now;
        perfFrames = 0;
      }
    }
  }
}

/* ---------------- Boot ---------------- */

function waitForFonts() {
  if (!document.fonts) return Promise.resolve();
  const loads = [
    document.fonts.load('600 112px "Cinzel"'),
    document.fonts.load('700 148px "Cinzel"'),
    document.fonts.load('400 64px "Pinyon Script"'),
    document.fonts.load('500 20px "Cormorant Garamond"'),
    document.fonts.ready
  ];
  return Promise.race([
    Promise.all(loads.map((p) => Promise.resolve(p).catch(() => null))),
    new Promise((resolve) => window.setTimeout(resolve, 1800))
  ]).catch(() => null);
}

async function init() {
  const fontsPromise = waitForFonts();

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true
    });
  } catch (error) {
    console.error('WebGL could not start', error);
    ui.showFatal();
    return;
  }

  try {
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.autoClear = true;

    quality.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080504);
    scene.fog = new THREE.FogExp2(0x130c08, 0.018);

    camera = new THREE.PerspectiveCamera(CONFIG.fov, CONFIG.baseAspect, 0.1, 60);
    camera.position.set(...CONFIG.cameraPosition);
    camera.lookAt(new THREE.Vector3(...CONFIG.cameraTarget));
    camera.updateMatrixWorld(true);

    // Small warm/cool reflection studio for glass, brass and polished wood.
    scene.environment = createEnvironment(renderer);
    scene.environmentIntensity = 0.42;

    mats = createMaterials(renderer, quality);
    await fontsPromise;

    lights = createLighting(scene, quality);

    room = createRoom({ mats, quality });
    scene.add(room.group);

    table = createTable({ mats, quality, lights });
    scene.add(table.group);

    snowglobe = createSnowglobe({ mats, quality, lights, scenes });
    scene.add(snowglobe.group);

    letter3d = createLetter({ mats, quality });
    scene.add(letter3d.group);

    pipeline = new Pipeline(renderer, scene, camera);

    ui.setParchmentBackground(mats.textures.parchmentDataURL);

    // Start state: straight to the remembered name, or a blank waiting globe.
    if (storedName) {
      enterUnlockedInstant(storedName);
    } else {
      if (readStoredName()) clearStoredName();
      state.mode = 'locked';
      state.name = null;
      snowglobe.reset();
      snowglobe.setSceneGlow(0);
      letter3d.hide();
      lights.globe.intensity = 1.9;
      ui.setHint('Tap the nameplate to begin', { visible: true });
    }

    resize();

    // Resize without ever revealing extra room.
    if (window.ResizeObserver) {
      new ResizeObserver(queueResize).observe(ui.app);
    }
    window.addEventListener('resize', queueResize, { passive: true });
    window.addEventListener('orientationchange', () => {
      window.setTimeout(queueResize, 120);
    }, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', queueResize, { passive: true });
    }

    // If the device pixel ratio changes (zoom, moving between screens, or a
    // mobile browser settling its viewport), resize the render buffers too.
    const watchPixelRatio = () => {
      if (!window.matchMedia) return;
      const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      const onChange = () => {
        queueResize();
        watchPixelRatio();
      };
      if (query.addEventListener) query.addEventListener('change', onChange, { once: true });
      else if (query.addListener) query.addListener(onChange);
    };
    watchPixelRatio();
    window.setTimeout(queueResize, 350);

    lastFrame = performance.now();
    requestAnimationFrame(frame);
  } catch (error) {
    console.error('Scene could not start', error);
    ui.showFatal();
  }
}

window.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  ui.showFatal();
});

init();
