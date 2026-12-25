import grandad from './grandad.js';
import grandma from './grandma.js';
import harry from './harry.js';
import mum from './mum.js';

/**
 * One module per valid name. Each module exports:
 *   id, label, create() -> { group, update(time, dt) }
 * Grandad is the finished Globe One scene. Grandma, Harry and Mum are
 * placeholders that can be filled in without touching the unlock flow.
 */
const modules = [grandad, grandma, harry, mum];

export const scenes = Object.freeze(
  Object.fromEntries(modules.map((module) => [module.label, module]))
);

export default scenes;
