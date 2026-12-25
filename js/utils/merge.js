import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Merge all static leaf meshes under `root` that share a material, so the GPU
 * draws them in one call. Sprites, points, instanced meshes and meshes with
 * children are left alone. Returns the number of source meshes merged.
 */
export function mergeStaticMeshes(root, options = {}) {
  const { skip = () => false } = options;
  root.updateMatrixWorld(true);

  const rootInverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();

  root.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh || object.isSkinnedMesh) return;
    if (object.children.length > 0) return;
    if (Array.isArray(object.material) || !object.material) return;
    if (skip(object)) return;

    let geometry = object.geometry.clone();
    if (geometry.index) geometry = geometry.toNonIndexed();

    const localMatrix = new THREE.Matrix4().multiplyMatrices(rootInverse, object.matrixWorld);
    geometry.applyMatrix4(localMatrix);

    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') {
        geometry.deleteAttribute(name);
      }
    }
    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
    if (!geometry.getAttribute('uv')) {
      const count = geometry.getAttribute('position').count;
      geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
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

  return merged;
}
