// Shared constants and small helpers.

export const COMP_ASPECT = 9 / 16;          // fixed portrait composition
export const SIDE_BLUR_AFTER = COMP_ASPECT; // wider screens get blurred sides
export const NAME_KEY = 'fcsg.name';
export const VALID_NAMES = ['Grandad', 'Grandma', 'Harry', 'Mum'];

export const MESSAGES = {
  hint: 'Then press Enter',
  notListed: 'That name isn\u2019t on Santa\u2019s list. Try their usual name.',
};

/** Trim, ignore case, match a valid name. Returns the canonical name or null. */
export function canonicalName(raw) {
  const text = String(raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!text) return null;
  const found = VALID_NAMES.find((n) => n.toLowerCase() === text);
  return found || null;
}

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}

export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

export function readStoredName() {
  try {
    return canonicalName(window.localStorage.getItem(NAME_KEY));
  } catch {
    return null;
  }
}

export function writeStoredName(name) {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    /* storage can be blocked; the visit still works */
  }
}

export function clearStoredName() {
  try {
    window.localStorage.removeItem(NAME_KEY);
  } catch {
    /* ignore */
  }
}

/** `?reset` clears the stored name and is removed from the URL. */
export function handleResetParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('reset')) return false;
  clearStoredName();
  url.searchParams.delete('reset');
  const query = url.searchParams.toString();
  window.history.replaceState(null, '', url.pathname + (query ? '?' + query : '') + url.hash);
  return true;
}
