import grandad from './grandad.js';
import grandma from './grandma.js';
import harry from './harry.js';
import mum from './mum.js';

/**
 * One module per valid name. Each module exports:
 *   id, label, create() -> { group, update(time, dt) }
 * The current modules are placeholders; replace their contents later
 * without touching the unlock flow.
 */
const modules = [grandad, grandma, harry, mum];

export const scenes = Object.freeze(
  Object.fromEntries(modules.map((module) => [module.label, module]))
);

export default scenes;
