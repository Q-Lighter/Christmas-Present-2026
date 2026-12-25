// Scene registry: one module per valid name. Stages fill these in later.
import grandad from './grandad.js';
import grandma from './grandma.js';
import harry from './harry.js';
import mum from './mum.js';

export const SCENES = {
  Grandad: grandad,
  Grandma: grandma,
  Harry: harry,
  Mum: mum,
};

/**
 * Build the scene group for a name.
 * ctx = { glowTex } and the returned Group sits on the snow inside the globe (y = 0 at the snow surface).
 */
export function createSceneFor(name, ctx) {
  const factory = SCENES[name];
  if (!factory) return null;
  const g = factory(ctx);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });
  return g;
}
