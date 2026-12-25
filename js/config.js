export const CONFIG = {
  baseAspect: 9 / 16,
  fov: 33,
  // How far the camera looks down on the globe, in degrees. Change this one
  // number to retune the tilt; the camera orbits the target at cameraDistance.
  cameraTiltDeg: 15,
  cameraTarget: [0, 1.24, -0.25],
  cameraDistance: 10.6,
  names: ['Grandad', 'Grandma', 'Harry', 'Mum', '2026'],
  storageKey: 'family-christmas-snowglobes:v1',
  globe: {
    center: [0, 1.61, 0.35],
    radius: 1.16,
    world: [0, 0, 0.35]
  },
  quality: {
    desktopMaxPixelRatio: 1.5,
    mobileMaxPixelRatio: 1.25,
    mobileMinPixelRatio: 0.85,
    desktopMinPixelRatio: 0.85
  },
  bloom: {
    strength: 0.24,
    radius: 0.55,
    threshold: 0.9
  },
  exposure: 1.0
};

/** Return the Title Case name if it is on Santa's list, otherwise null. */
export function normaliseName(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  const match = CONFIG.names.find((name) => name.toLowerCase() === value.toLowerCase());
  return match ?? null;
}

export function niceName(raw) {
  const value = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!value) return '';
  return value.replace(/\S+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}
