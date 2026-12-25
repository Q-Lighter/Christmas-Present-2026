import * as THREE from 'three';
import { CONFIG, normaliseName } from './config.js';
import { createEnvironment } from './environment.js';
import { createMaterials } from './materials.js';
import { createLighting } from './lighting.js';
import { createRoom } from './room.js';
import { createTable } from './table.js';
import { createSnowglobe } from './snowglobe.js';
import { loadScene } from './scenes/index.js';
import { createLetter } from './letter.js';
import { createUI } from './ui.js';
import { Pipeline } from './pipeline.js';
import { bakeBlurredBackdrop } from './backdrop.js';
import { mergeStaticMeshes } from './utils/merge.js';

const canvas = document.getElementById('stage');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const mobile = coarsePointer || Math.min(window.innerWidth, window.innerHeight) < 700;

// Two quality tiers. Phones get the light build: 1.25x pixel cap, one post
// pass, baked shadows only, fewer flakes, procedural phone glass and one
// downloaded scene. Desktops keep bloom, soft shadows and the full glass.
const quality = {
  mobile,
  tier: mobile ? 'mobile' : 'desktop',
  anisotropy: 4,
  dprCap: mobile ? CONFIG.quality.mobileMaxPixelRatio : CONFIG.quality.desktopMaxPixelRatio,
  minDpr: mobile ? CONFIG.quality.mobileMinPixelRatio : CONFIG.quality.desktopMinPixelRatio
};
const DPR_CAP = quality.dprCap;
const MIN_DPR = quality.minDpr;
const SNOW_MIN = mobile ? 0.6 : 0.55;

const SNOW_CALM = 1.16;
const SNOW_STORM = 0.34;
const GLOBE_LIGHT_LOCKED = 10;
const GLOBE_LIGHT_UNLOCKED = 15;
const GLOBE_LIGHT_BAKE = 24;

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
let fireOverlay = null;
let layout = null;
let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, DPR_CAP));
let dprOverride = null;
let resizePending = false;
let badWindows = 0;
let elapsed = 0;
let renderedFrames = 0;
let lastFrame = 0;
let perfStart = 0;
let perfFrames = 0;
let snowDensity = 1;
let pageReady = false;
let globeLevel = GLOBE_LIGHT_LOCKED;
let darkMix = 0;
let letterFill = null;

const state = {
  mode: 'locked', // locked | unlocking | unlocked
  overlay: null, // null | unlock | letter
  name: null, // the person whose globe is unlocked (also owns the letter)
  view: 'personal', // personal | '2026' (the extra globe swapped in by nameplate)
  swapTo: null, // target view while the snow swirl swaps globes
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
    lastFrame = performance.now();
    ui.setHint('Tap the letter to open it', { visible: true, quiet: true });
    updateHotspots();
  }
});

/* ---------------- Unlock flow ---------------- */

function onNameplateTap() {
  if (state.overlay) return;
  if (state.mode === 'locked') {
    ui.openUnlock();
    return;
  }
  if (state.mode === 'unlocked') startSwap();
}

/** Tap the nameplate once unlocked: swap the personal globe for 2026, or back. */
function startSwap() {
  if (state.mode !== 'unlocked' || !state.name) return;
  const target = state.view === '2026' ? 'personal' : '2026';
  const sceneName = target === '2026' ? '2026' : state.name;
  state.mode = 'unlocking';
  state.swapTo = target;
  state.t = 0;

  ui.setHint('', { visible: false });
  snowglobe.prepareScene(sceneName);
  snowglobe.setEngraving(sceneName);
  snowglobe.setEngravingReveal(0);
  snowglobe.setSceneGlow(0);
  snowglobe.setSceneReveal(0);
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(SNOW_CALM);
  globeLevel = GLOBE_LIGHT_LOCKED;
  lights.globe.intensity = globeLevel;
  updateHotspots();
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
  state.view = 'personal';
  state.swapTo = null;
  state.t = 0;
  state.letterShown = false;

  ui.setHint('', { visible: false });
  snowglobe.prepareScene(name);
  snowglobe.setEngraving(name);
  snowglobe.setEngravingReveal(0);
  snowglobe.setSceneGlow(0);
  snowglobe.setSceneReveal(0);
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(SNOW_CALM);
  letter3d.hide();
  globeLevel = GLOBE_LIGHT_LOCKED;
  lights.globe.intensity = globeLevel;
  updateHotspots();
}

function finishUnlock() {
  const swapping = state.swapTo !== null;
  if (swapping) state.view = state.swapTo;
  state.swapTo = null;
  state.mode = 'unlocked';
  state.overlay = null;
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(SNOW_CALM);
  snowglobe.setSceneReveal(1);
  snowglobe.setEngravingReveal(1);
  snowglobe.setSceneGlow(1);
  letter3d.setReveal(1);
  globeLevel = GLOBE_LIGHT_UNLOCKED;
  lights.globe.intensity = globeLevel;
  updateHotspots();
  ui.setHint('Tap the letter to open it', { visible: true, autoQuiet: 7000 });
}

function enterUnlockedInstant(name) {
  state.mode = 'unlocked';
  state.overlay = null;
  state.name = name;
  state.view = 'personal';
  state.swapTo = null;
  state.letterShown = true;

  snowglobe.prepareScene(name);
  snowglobe.setSceneReveal(1);
  snowglobe.setEngraving(name);
  snowglobe.setEngravingReveal(1);
  snowglobe.setSceneGlow(1);
  snowglobe.snow.setStorm(0);
  snowglobe.snow.setBrightness(SNOW_CALM);
  letter3d.showInstant();
  globeLevel = GLOBE_LIGHT_UNLOCKED;
  lights.globe.intensity = globeLevel;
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
  snowglobe.snow.setBrightness(SNOW_CALM + SNOW_STORM * Math.max(0, storm));

  // Snow settles to reveal this name's scene.
  const revealP = clamp01((t - 2.1) / 2.15);
  snowglobe.setSceneReveal(revealP);
  snowglobe.setSceneGlow(revealP);

  // The name engraves itself in the brass.
  const engraveP = clamp01((t - 2.75) / 1.1);
  snowglobe.setEngravingReveal(easeOutCubic(engraveP));

  // The cool light inside the globe rises with the reveal.
  lights.globe.intensity =
    GLOBE_LIGHT_LOCKED + (GLOBE_LIGHT_UNLOCKED - GLOBE_LIGHT_LOCKED) * easeOutCubic(clamp01(t / 3.7));

  // The sealed letter pops into place beside the globe on first unlock only.
  // When swapping globes it stays where it is: it always belongs to the person.
  if (state.swapTo === null) {
    const letterP = clamp01((t - 3.85) / 0.9);
    letter3d.setReveal(letterP);
    if (letterP > 0.6) state.letterShown = true;
  }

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

  // Nameplate: starts the unlock while locked; once unlocked it swaps the
  // personal globe for 2026 and back. Hidden while an overlay is open or
  // while the snow swirl is running.
  const plateEnabled = (state.mode === 'locked' || state.mode === 'unlocked') && state.overlay === null;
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
      { minW: mobile ? 118 : 100, minH: mobile ? 82 : 68, scaleX: 1.1, scaleY: 1.25 }
    );
    if (rect) ui.positionHotspot(ui.letterHit, rect);
    else ui.hideHotspot(ui.letterHit);
  }
}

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

// Any size or quality change is applied at the START of the next frame, before
// the scene is drawn. Resizing the canvas and post-processing buffers clears
// them, so doing it after a frame would show black until the next frame. The
// flag also merges the many resize sources into one change per frame.
function queueResize() {
  resizePending = true;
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

  // Save battery and GPU time while the letter covers the scene.
  if (state.overlay === 'letter') return;

  // Apply a pending resize or quality step before drawing, so the resized
  // canvas and render targets are filled in the same frame (never a black gap).
  if (resizePending) {
    resizePending = false;
    resize();
  }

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
    snowglobe.snow.setBrightness(SNOW_CALM);
  }

  // Light the cabin: the room behind is baked, but the hearth embers still
  // flicker and the globe light breathes as the main source.
  lights.update(elapsed);

  // Near-black room mode (the 2026 globe): key, moon rim, hearth and the baked
  // room drop almost to black, while the globe light and its table pool rise.
  // Everything blends smoothly so the change never pops.
  {
    const darkTarget = snowglobe.darkness;
    darkMix += (darkTarget - darkMix) * Math.min(1, dtReal * 2.0);
    const roomDim = 1 - 0.93 * darkMix;
    lights.key.intensity = lights.bases.key * roomDim;
    lights.dawn.intensity = lights.bases.dawn * roomDim;
    lights.hemi.intensity = 0.09 * roomDim;
    lights.fire.intensity *= roomDim;
    lights.mantel.intensity *= roomDim;
    if (letterFill) letterFill.intensity = 2.8 * darkMix;
    const bgDim = 1 - 0.96 * darkMix;
    scene.backgroundIntensity = bgDim;
    pipeline.setWideDim(bgDim);
    // The globe light breathes gently, so the glass and snow shimmer.
    lights.globe.intensity =
      globeLevel * (1 - 0.74 * darkMix) * (0.93 + 0.07 * Math.sin(elapsed * 1.7 + 0.4));
  }

  table.update(elapsed);
  if (fireOverlay) {
    // The baked hearth is dimmed with the room, so the live flame shimmer is a
    // little stronger to keep the fireplace flicker readable.
    fireOverlay.material.opacity =
      (0.2 + 0.07 * Math.sin(elapsed * 5.6) + 0.035 * Math.sin(elapsed * 11.3 + 1.0)) * (1 - 0.65 * darkMix);
  }
  snowglobe.update(elapsed, dtReal);
  letter3d.update(elapsed);

  // The glass reflections stay quiet and clear; no broad glow sprites.
  const wake = state.mode === 'unlocked' ? 1 : state.mode === 'unlocking' ? snowglobe.reveal : 0;
  snowglobe.setGlassWake(wake);

  pipeline.render(dtReal, elapsed);
  renderedFrames++;

  // Hide the loader once the first real frames are on screen.
  if (!pageReady && renderedFrames >= 3) {
    pageReady = true;
    ui.hideLoader();
    updateHotspots();
    perfStart = now + 3800;
    perfFrames = 0;
    // Quietly fetch the other scene modules during idle time so unlocking
    // another globe never waits on the network.
    window.setTimeout(() => {
      for (const name of CONFIG.names) {
        if (name !== state.name) loadScene(name).catch(() => null);
      }
      // The 2026 globe is swapped in from the nameplate, so fetch it too.
      loadScene('2026').catch(() => null);
    }, 1500);
  }

  // Adaptive quality: step resolution down when the frame rate stays low,
  // then drop depth of field, then bloom, then thin the snow. A change only
  // happens after two slow windows (or one very slow one), never steps back
  // up, and a resolution change is applied before the next frame is drawn.
  const fullyDegraded =
    dpr <= MIN_DPR + 0.01 && !pipeline.dofEnabled && !pipeline.bloomEnabled && snowDensity <= SNOW_MIN + 0.001;
  if (pageReady && !fullyDegraded && !document.hidden) {
    if (perfStart && now >= perfStart) {
      perfFrames++;
      if (now - perfStart > 2600) {
        const fps = (perfFrames * 1000) / (now - perfStart);
        if (state.mode === 'unlocking') {
          // Do not judge performance during the reveal animation.
          badWindows = 0;
        } else if (fps < 30) {
          badWindows++;
          if (badWindows >= 2 || fps < 16) {
            badWindows = 0;
            if (dpr > MIN_DPR + 0.01) {
              dpr = Math.max(MIN_DPR, dpr - (mobile ? 0.12 : 0.18));
              dprOverride = dpr;
              resizePending = true;
            } else if (pipeline.dofEnabled) {
              pipeline.setDofEnabled(false);
            } else if (pipeline.bloomEnabled) {
              pipeline.setBloomEnabled(false);
            } else if (snowDensity > SNOW_MIN + 0.001) {
              snowDensity = SNOW_MIN;
              snowglobe.snow.setDensity(snowDensity);
            }
          }
        } else {
          badWindows = 0;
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
    document.fonts.load('700 160px "Cinzel"'),
    document.fonts.load('600 112px "Cinzel"'),
    document.fonts.load('500 20px "Cormorant Garamond"'),
    document.fonts.load('400 20px "Cormorant SC"'),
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
    // Desktop gets soft (percentage-closer filtered) shadows; phones bake
    // their shadows into the backdrop and keep the cheaper map type.
    renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.autoClear = true;

    quality.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080504);
    scene.fog = new THREE.FogExp2(0x130c08, 0.018);

    camera = new THREE.PerspectiveCamera(CONFIG.fov, CONFIG.baseAspect, 0.1, 60);
    // Tilt: place the camera on a circle around the target, raised by
    // CONFIG.cameraTiltDeg so it looks down on the globe.
    {
      const tilt = THREE.MathUtils.degToRad(CONFIG.cameraTiltDeg);
      const target = new THREE.Vector3(...CONFIG.cameraTarget);
      const dist = CONFIG.cameraDistance;
      camera.position.set(
        target.x,
        target.y + Math.sin(tilt) * dist,
        target.z + Math.cos(tilt) * dist
      );
      camera.lookAt(target);
    }
    camera.updateMatrixWorld(true);

    // Small warm/cool reflection studio for glass, brass and polished wood.
    scene.environment = createEnvironment(renderer);
    scene.environmentIntensity = 0.4;

    mats = createMaterials(renderer, quality);
    await fontsPromise;

    lights = createLighting(scene, quality);

    room = createRoom({ mats, quality });
    mergeStaticMeshes(room.group);
    scene.add(room.group);

    table = createTable({ mats, quality, lights });
    scene.add(table.group);

    // Compile newly unlocked scene shaders while the storm still hides them.
    const warmupScene = () => {
      try { renderer.compile(scene, camera); } catch (error) { /* best-effort */ }
    };
    snowglobe = createSnowglobe({ mats, quality, lights, warmup: warmupScene });
    scene.add(snowglobe.group);

    // A quiet warm fill that lifts only the sealed letter when a globe asks
    // for a near-black room (the 2026 scene), so the letter stays findable.
    letterFill = new THREE.PointLight(0xffe0b4, 0, 3.6, 2);
    letterFill.position.set(0.98, 0.62, 1.86);
    scene.add(letterFill);

    letter3d = createLetter({ mats, quality });
    scene.add(letter3d.group);

    pipeline = new Pipeline(renderer, scene, camera, {
      mobile,
      focusDistance: camera.position.distanceTo(
        new THREE.Vector3(CONFIG.globe.center[0], CONFIG.globe.center[1], CONFIG.globe.world[2])
      )
    });

    // Screen-space circle of the glass, for the refraction pass.
    {
      const centre = new THREE.Vector3(CONFIG.globe.center[0], CONFIG.globe.center[1], CONFIG.globe.world[2]);
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const c = centre.clone().project(camera);
      const e = centre.clone().addScaledVector(right, CONFIG.globe.radius).project(camera);
      pipeline.setGlobeRefraction(c.x * 0.5 + 0.5, c.y * 0.5 + 0.5, Math.abs(e.y - c.y) * 0.5);
    }

    // Bake the softly blurred room once, then keep only its texture as the
    // background. Static shadows are rendered into the shadow map once here.
    // A second, much wider bake supplies the seamless blurred sides on wide
    // screens, mapped from the same camera position and vertical field of view.
    const WIDE_SPAN = 6.4;
    const hiddenForBake = [table.group, snowglobe.group, letter3d.group];
    room.update(0);
    // Night room: the globe glow lights the cabin in the bake, so the room
    // visibly catches the globe light and the fire stays a dark ember glow.
    lights.globe.intensity = GLOBE_LIGHT_BAKE;
    renderer.shadowMap.needsUpdate = true;
    const backdrop = bakeBlurredBackdrop({
      renderer,
      scene,
      camera,
      hide: hiddenForBake,
      width: mobile ? 288 : 360,
      height: mobile ? 512 : 640,
      radius: mobile ? 1.9 : 2.1,
      passes: 2,
      dim: 0.9
    });
    const wideCamera = camera.clone();
    wideCamera.aspect = CONFIG.baseAspect * WIDE_SPAN;
    wideCamera.updateProjectionMatrix();
    const wideBackdrop = bakeBlurredBackdrop({
      renderer,
      scene,
      camera: wideCamera,
      hide: hiddenForBake,
      width: mobile ? 640 : 864,
      height: mobile ? 180 : 240,
      radius: mobile ? 1.35 : 1.5,
      passes: 2,
      dim: 0.9
    });
    scene.background = backdrop.texture;
    scene.userData.backdrop = backdrop.target;
    scene.userData.backdropWide = wideBackdrop.target;
    pipeline.setWideBackdrop(wideBackdrop.texture, WIDE_SPAN);
    room.group.visible = false;
    renderer.shadowMap.autoUpdate = false;
    lights.mantel.visible = false;

    // Phone tier: the cabin's shadows are baked into the backdrop. Turn off
    // live shadow-map sampling and rely on baked contact decals instead.
    if (mobile) {
      lights.key.castShadow = false;
      renderer.shadowMap.enabled = false;
      if (lights.key.shadow.map) {
        lights.key.shadow.map.dispose();
        lights.key.shadow.map = null;
      }
    }

    // A faint live fire shimmer in front of the baked hearth.
    fireOverlay = new THREE.Sprite(new THREE.SpriteMaterial({
      map: mats.textures.glow,
      color: 0xff8a3c,
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    }));
    fireOverlay.position.set(-1.33, 0.62, -6.82);
    fireOverlay.scale.set(1.7, 1.35, 1);
    scene.add(fireOverlay);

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
      globeLevel = GLOBE_LIGHT_LOCKED;
      lights.globe.intensity = globeLevel;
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

    // Pre-compile every live shader (scene, glass, snow, table, letter and
    // the post passes) behind the loader, then draw one warm-up frame. The
    // first visible frame never waits on compilation and never flashes black.
    try {
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
      else renderer.compile(scene, camera);
    } catch (error) { /* best-effort */ }
    try {
      pipeline.render(0.016, 0);
    } catch (error) { /* best-effort */ }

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
