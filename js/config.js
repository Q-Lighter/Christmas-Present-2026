export const CONFIG = {
  baseAspect: 9 / 16,
  fov: 33,
  cameraPosition: [0, 2.68, 10.3],
  cameraTarget: [0, 1.34, -0.25],
  names: ['Grandad', 'Grandma', 'Harry', 'Mum'],
  storageKey: 'family-christmas-snowglobes:v1',
  globe: {
    center: [0, 1.86, 0.35],
    radius: 1.03,
    world: [0, 0, 0.35]
  },
  dof: {
    focus: 9.05,
    aperture: 0.0039,
    maxblur: 0.03
  },
  bloom: {
    strength: 0.44,
    radius: 0.72,
    threshold: 0.86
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
