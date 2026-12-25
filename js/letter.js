// Sealed envelope with a red wax seal stamped "J", lying on the table beside the globe.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePaper, makeSealDecal } from './textures.js';
import { clamp, easeOutBack, easeOutCubic } from './config.js';

const W = 0.40;   // width (x)
const D = 0.285;  // depth (z)
const T = 0.022;  // thickness

export class Envelope {
  constructor({ aniso = 4 } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'letter';
    this.basePos = new THREE.Vector3(0.375, 0, 0.705);
    this.baseRotY = -0.1;
    this.group.position.copy(this.basePos);
    this.group.rotation.y = this.baseRotY;

    const paperTex = makePaper({ seed: 9, size: 256, aniso });
    const paperMat = new THREE.MeshStandardMaterial({
      color: 0xf3e8d2, map: paperTex, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.35,
    });
    const flapMat = new THREE.MeshStandardMaterial({
      color: 0xeadcc0, map: paperTex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.3,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0xe2d2b2, map: paperTex, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.3, side: THREE.DoubleSide,
    });

    // body
    const body = new THREE.Mesh(new RoundedBoxGeometry(W, T, D, 5, 0.008), paperMat);
    body.position.y = T / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // side flaps (left / right), thin triangles folded to the centre
    const hw = W / 2;
    const hd = D / 2;
    const mkSide = (sx) => {
      const shape = new THREE.Shape();
      shape.moveTo(sx * hw, -hd);
      shape.lineTo(sx * hw, hd);
      shape.lineTo(0, 0.006);
      shape.closePath();
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, sideMat);
      m.position.y = T + 0.0014;
      m.receiveShadow = true;
      return m;
    };
    this.group.add(mkSide(-1), mkSide(1));

    // top flap (triangle from the far edge to the seal)
    {
      const shape = new THREE.Shape();
      shape.moveTo(-hw, hd);
      shape.lineTo(hw, hd);
      shape.quadraticCurveTo(0.06, 0.05, 0, -0.008);
      shape.quadraticCurveTo(-0.06, 0.05, -hw, hd);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 6,
      });
      geo.rotateX(-Math.PI / 2);
      const flap = new THREE.Mesh(geo, flapMat);
      flap.position.y = T + 0.0005;
      flap.castShadow = true;
      flap.receiveShadow = true;
      this.group.add(flap);
    }

    // wax seal
    const sealGroup = new THREE.Group();
    sealGroup.position.set(0, T + 0.002, 0.004);
    const profile = [
      [0.0, 0.0], [0.055, 0.0], [0.064, 0.0028], [0.066, 0.0058], [0.062, 0.0102],
      [0.052, 0.0145], [0.036, 0.0176], [0.016, 0.0192], [0.0, 0.0196],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const waxMat = new THREE.MeshPhysicalMaterial({
      color: 0xa81317, roughness: 0.26, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.12,
      emissive: 0x2c0203, emissiveIntensity: 0.45, envMapIntensity: 1.3,
    });
    const wax = new THREE.Mesh(new THREE.LatheGeometry(profile, 44), waxMat);
    sealGroup.add(wax);

    const decalTex = makeSealDecal(256);
    const decalMat = new THREE.MeshStandardMaterial({
      map: decalTex, emissiveMap: decalTex, emissive: new THREE.Color(0.16, 0.12, 0.12),
      transparent: true, roughness: 0.42, metalness: 0.0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const decal = new THREE.Mesh(new THREE.CircleGeometry(0.05, 40), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.02;
    decal.renderOrder = 2;
    sealGroup.add(decal);
    this.group.add(sealGroup);

    // raycast target (invisible)
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
    this.hit = new THREE.Mesh(new RoundedBoxGeometry(W + 0.1, 0.12, D + 0.1, 2, 0.03), hitMat);
    this.hit.position.y = 0.05;
    this.hit.name = 'letter-hit';
    this.group.add(this.hit);

    this.group.visible = false;
    this.available = false;
    this._appearing = false;
    this._t = 0;
  }

  appear(instant = false) {
    this.group.visible = true;
    if (instant) {
      this._appearing = false;
      this.available = true;
      this.group.scale.setScalar(1);
      this.group.position.copy(this.basePos);
      this.group.rotation.set(0, this.baseRotY, 0);
      return;
    }
    this._appearing = true;
    this._t = 0;
    this.available = false;
    this.group.scale.setScalar(0.001);
  }

  hide() {
    this.group.visible = false;
    this.available = false;
    this._appearing = false;
  }

  update(dt) {
    if (!this._appearing) return;
    this._t += dt / 0.72;
    const p = clamp(this._t, 0, 1);
    const s = Math.max(0.001, easeOutBack(p));
    this.group.scale.setScalar(s);
    const e = easeOutCubic(p);
    this.group.position.set(this.basePos.x, this.basePos.y + 0.18 * (1 - e), this.basePos.z);
    this.group.rotation.set(0, this.baseRotY + 0.55 * (1 - e), 0);
    if (p >= 1) {
      this._appearing = false;
      this.available = true;
      this.group.scale.setScalar(1);
      this.group.position.copy(this.basePos);
      this.group.rotation.set(0, this.baseRotY, 0);
    }
  }
}
