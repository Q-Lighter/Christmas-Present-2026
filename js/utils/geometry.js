import * as THREE from 'three';

/**
 * Catmull-Clark subdivision on a small control cage.
 * Returns a smooth indexed BufferGeometry with averaged normals.
 */
export function catmullClarkGeometry(control, iterations = 2) {
  let verts = control.vertices.map((v) => new THREE.Vector3(v[0], v[1], v[2]));
  let faces = control.faces.map((f) => f.slice());

  const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const midpoint = (e) => new THREE.Vector3().addVectors(verts[e.a], verts[e.b]).multiplyScalar(0.5);

  for (let it = 0; it < iterations; it++) {
    const nV = verts.length;
    const nF = faces.length;

    const facePoints = faces.map((f) => {
      const c = new THREE.Vector3();
      for (const i of f) c.add(verts[i]);
      return c.multiplyScalar(1 / f.length);
    });

    const edgeMap = new Map();
    faces.forEach((f, fi) => {
      const n = f.length;
      for (let i = 0; i < n; i++) {
        const a = f[i];
        const b = f[(i + 1) % n];
        const key = edgeKey(a, b);
        let edge = edgeMap.get(key);
        if (!edge) {
          edge = { a: Math.min(a, b), b: Math.max(a, b), faces: [] };
          edgeMap.set(key, edge);
        }
        edge.faces.push(fi);
      }
    });

    const edgeKeys = [...edgeMap.keys()];
    const edgePoints = new Map();
    for (const key of edgeKeys) {
      const e = edgeMap.get(key);
      const p = new THREE.Vector3().addVectors(verts[e.a], verts[e.b]);
      if (e.faces.length === 2) {
        p.add(facePoints[e.faces[0]]).add(facePoints[e.faces[1]]).multiplyScalar(0.25);
      } else {
        p.multiplyScalar(0.5);
      }
      edgePoints.set(key, p);
    }

    const vertFaces = Array.from({ length: nV }, () => []);
    const vertEdges = Array.from({ length: nV }, () => []);
    const boundaryEdges = Array.from({ length: nV }, () => []);

    faces.forEach((f, fi) => f.forEach((vi) => vertFaces[vi].push(fi)));
    edgeMap.forEach((e, key) => {
      vertEdges[e.a].push(key);
      vertEdges[e.b].push(key);
      if (e.faces.length === 1) {
        boundaryEdges[e.a].push(key);
        boundaryEdges[e.b].push(key);
      }
    });

    const newVerts = verts.map((P, vi) => {
      const be = boundaryEdges[vi];
      if (be.length >= 2) {
        const m1 = midpoint(edgeMap.get(be[0]));
        const m2 = midpoint(edgeMap.get(be[1]));
        return new THREE.Vector3()
          .addScaledVector(P, 6 / 8)
          .addScaledVector(m1, 1 / 8)
          .addScaledVector(m2, 1 / 8);
      }
      const n = vertFaces[vi].length;
      if (n === 0 || vertEdges[vi].length === 0) return P.clone();

      const F = new THREE.Vector3();
      for (const fi of vertFaces[vi]) F.add(facePoints[fi]);
      F.multiplyScalar(1 / n);

      const R = new THREE.Vector3();
      for (const key of vertEdges[vi]) R.add(midpoint(edgeMap.get(key)));
      R.multiplyScalar(1 / vertEdges[vi].length);

      return new THREE.Vector3(
        (F.x + 2 * R.x + (n - 3) * P.x) / n,
        (F.y + 2 * R.y + (n - 3) * P.y) / n,
        (F.z + 2 * R.z + (n - 3) * P.z) / n
      );
    });

    const edgeStart = nV + nF;
    const edgeIndex = new Map();
    edgeKeys.forEach((key, i) => edgeIndex.set(key, edgeStart + i));

    const newFaces = [];
    faces.forEach((f, fi) => {
      const n = f.length;
      for (let i = 0; i < n; i++) {
        const prev = f[(i - 1 + n) % n];
        const curr = f[i];
        const next = f[(i + 1) % n];
        newFaces.push([
          curr,
          edgeIndex.get(edgeKey(curr, next)),
          nV + fi,
          edgeIndex.get(edgeKey(prev, curr))
        ]);
      }
    });

    verts = [...newVerts, ...facePoints, ...edgeKeys.map((k) => edgePoints.get(k))];
    faces = newFaces;
  }

  const positions = [];
  for (const v of verts) positions.push(v.x, v.y, v.z);

  const indices = [];
  for (const f of faces) {
    for (let i = 1; i < f.length - 1; i++) indices.push(f[0], f[i], f[i + 1]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Unit cube control cage, extents -1..1. */
export function cubeControl() {
  return {
    vertices: [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
    ],
    faces: [
      [4, 5, 6, 7], // front +z
      [1, 0, 3, 2], // back -z
      [5, 1, 2, 6], // right +x
      [0, 4, 7, 3], // left -x
      [7, 6, 2, 3], // top +y
      [0, 1, 5, 4]  // bottom -y
    ]
  };
}

/** Soft, subdivided "pillow" shape, centred at the origin. */
export function snowPillowGeometry(width, height, depth, iterations = 2) {
  const geometry = catmullClarkGeometry(cubeControl(), iterations);
  geometry.scale(width * 0.5, height * 0.5, depth * 0.5);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** LatheGeometry from [radius, y] pairs, with a small bevel friendly helper. */
export function lathe(points, segments = 64) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

/** A horizontal fibre/extruded shape helper. */
export function extrudeShape(shape, depth, bevel = 0.03, curveSegments = 16) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments,
    steps: 1
  });
}
