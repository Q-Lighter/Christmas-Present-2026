/**
 * One module per valid name. Each module exports:
 *   id, label, create({ mats, quality, mobile }) -> { group, update(time, dt) }
 * Modules are fetched only when that name is unlocked, so the phone never
 * downloads or builds scenes it is not showing.
 */
const loaders = {
  Grandad: () => import('./grandad.js').then((module) => module.default),
  Grandma: () => import('./grandma.js').then((module) => module.default),
  Harry: () => import('./harry.js').then((module) => module.default),
  Mum: () => import('./mum.js').then((module) => module.default),
  '2026': () => import('./twenty26.js').then((module) => module.default)
};

export async function loadScene(name) {
  const load = loaders[name];
  if (!load) return null;
  const module = await load();
  return module || null;
}

export default loaders;
