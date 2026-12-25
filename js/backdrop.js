import * as THREE from 'three';

const QUAD_VERT = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Nine-tap separable gaussian. All blur passes run once at start-up, never
// during the live frame loop.
const BLUR_FRAG = /* glsl */`
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDiffuse;
  uniform vec2 uDirection;
  uniform vec2 uTexel;
  uniform float uRadius;
  uniform float uDim;

  void main() {
    vec3 sum = vec3(0.0);
    float total = 0.0;
    const float sigma = 2.0;
    for (int i = -4; i <= 4; i++) {
      float fi = float(i);
      float weight = exp(-0.5 * fi * fi / (sigma * sigma));
      vec2 offset = uDirection * uTexel * fi * uRadius;
      sum += texture2D(tDiffuse, clamp(vUv + offset, 0.0, 1.0)).rgb * weight;
      total += weight;
    }
    // Dim the baked room so the lit globes stand out against it.
    gl_FragColor = vec4((sum / total) * uDim, 1.0);
  }
`;

function makeTarget(width, height, depthBuffer) {
  return new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer,
    stencilBuffer: false
  });
}

/**
 * Render the room once from the fixed camera and bake a softly blurred copy.
 * The live scene then uses that texture as its background, so no depth of
 * field or room geometry is rendered each frame.
 *
 * Returns { texture, target }. Keep `target` alive (attached to scene.userData)
 * for as long as the texture is used.
 */
export function bakeBlurredBackdrop({
  renderer,
  scene,
  camera,
  hide = [],
  width = 360,
  height = 640,
  radius = 2.2,
  passes = 2,
  dim = 1,
  clearColor = 0x080504
}) {
  const previousTarget = renderer.getRenderTarget();
  const previousBackground = scene.background;
  const previousAutoClear = renderer.autoClear;
  const previousClearColor = renderer.getClearColor(new THREE.Color());
  const previousClearAlpha = renderer.getClearAlpha();
  const previousVisibility = hide.map((object) => object.visible);

  hide.forEach((object) => { object.visible = false; });
  camera.updateMatrixWorld(true);

  const source = makeTarget(width, height, true);
  const targetA = makeTarget(width, height, false);
  const targetB = makeTarget(width, height, false);

  // Source render: linear HDR room, exactly the same camera as the live scene.
  scene.background = new THREE.Color(clearColor);
  renderer.setRenderTarget(source);
  renderer.setClearColor(clearColor, 1);
  renderer.autoClear = true;
  renderer.clear(true, true, true);
  renderer.render(scene, camera);

  // Blur passes on a full-screen triangle pair.
  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uDirection: { value: new THREE.Vector2(1, 0) },
      uTexel: { value: new THREE.Vector2(1 / width, 1 / height) },
      uRadius: { value: radius },
      uDim: { value: dim }
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: QUAD_VERT,
    fragmentShader: BLUR_FRAG
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  quadScene.add(quad);

  let read = source;
  let write = targetA;

  for (let pass = 0; pass < passes; pass++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      material.uniforms.tDiffuse.value = read.texture;
      material.uniforms.uDirection.value.set(dx, dy);
      renderer.setRenderTarget(write);
      renderer.render(quadScene, quadCamera);
      const justWritten = write;
      write = justWritten === targetA ? targetB : targetA;
      read = justWritten;
    }
  }

  // Restore the live scene state.
  renderer.setRenderTarget(previousTarget);
  scene.background = previousBackground;
  renderer.autoClear = previousAutoClear;
  renderer.setClearColor(previousClearColor, previousClearAlpha);
  hide.forEach((object, index) => { object.visible = previousVisibility[index]; });

  quad.geometry.dispose();
  material.dispose();
  source.dispose();
  const unused = read === targetA ? targetB : targetA;
  unused.dispose();

  read.texture.minFilter = THREE.LinearFilter;
  read.texture.magFilter = THREE.LinearFilter;
  read.texture.generateMipmaps = false;
  read.texture.needsUpdate = true;

  return { texture: read.texture, target: read };
}
