import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merge all static leaf meshes under `root` that share a material, so the GPU
 * draws them in one call. Sprites, points, instanced meshes and meshes with
 * children are left alone. Returns the number of source meshes merged.
 */
function isSimpleColorMaterial(material) {
  if (!material || !material.isMeshStandardMaterial) return false;
  if (material.transparent || material.vertexColors || material.opacity < 0.999) return false;
  if (material.side !== THREE.FrontSide) return false;
  if (material.map || material.bumpMap || material.roughnessMap || material.metalnessMap ||
      material.alphaMap || material.normalMap || material.emissiveMap) return false;
  if (material.metalness > 0.01) return false;
  if (material.emissive && (material.emissive.r + material.emissive.g + material.emissive.b) > 0.004) return false;
  return true;
}

/**
 * Merge all static leaf meshes under `root` that share a material, so the GPU
 * draws them in one call. With `vertexColorSimple`, plain opaque non-metal
 * colours are also folded into one vertex-coloured material, which removes a
 * large number of tiny one-off draw calls in the miniature scenes.
 */
export function mergeStaticMeshes(root, options = {}) {
  const { skip = () => false, vertexColorSimple = false } = options;
  root.updateMatrixWorld(true);

  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const simpleMeshes = [];
  const simpleGeometries = [];

  const prepare = (object) => {
    let geometry = object.geometry.clone();
    if (geometry.index) geometry = geometry.toNonIndexed();
    const localMatrix = new THREE.Matrix4().multiplyMatrices(rootInverse, object.matrixWorld);
    geometry.applyMatrix4(localMatrix);
    return geometry;
  };

  const clean = (geometry, keepColor = false) => {
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(keepColor && name === 'color')) {
        geometry.deleteAttribute(name);
      }
    }
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    if (!geometry.getAttribute('uv')) {
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return geometry;
  };

  root.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh) return;
    if (object.children.length > 0) return;
    if (Array.isArray(object.material) || !object.material) return;
    if (skip(object)) return;

    const useSimple = vertexColorSimple && isSimpleColorMaterial(object.material);
    const geometry = prepare(object);
    clean(geometry, useSimple);

    if (useSimple) {
      const c = object.material.color;
      const count = geometry.getAttribute('position').count;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      simpleMeshes.push(object);
      simpleGeometries.push(geometry);
      return;
    }

    const key = `${object.material.uuid}|${object.castShadow ? 1 : 0}|${object.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: object.material,
        castShadow: object.castShadow,
        receiveShadow: object.receiveShadow,
        meshes: [],
        geometries: []
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(object);
    bucket.geometries.push(geometry);
  });

  let merged = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      bucket.geometries.forEach((geometry) => geometry.dispose());
      continue;
    }
    const geometry = mergeGeometries(bucket.geometries, false);
    bucket.geometries.forEach((item) => item.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    root.add(mesh);
    for (const old of bucket.meshes) {
      if (old.parent) old.parent.remove(old);
    }
    merged += bucket.meshes.length;
  }

  if (simpleGeometries.length >= 2) {
    const geometry = mergeGeometries(simpleGeometries, false);
    simpleGeometries.forEach((item) => item.dispose());
    if (geometry) {
      const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.8,
        metalness: 0,
        envMapIntensity: 0.5
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      root.add(mesh);
      for (const old of simpleMeshes) {
        if (old.parent) old.parent.remove(old);
      }
      merged += simpleMeshes.length;
    }
  } else {
    simpleGeometries.forEach((item) => item.dispose());
  }

  return merged;
}
