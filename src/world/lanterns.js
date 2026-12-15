// 吊り提灯をインスタンス描画でまとめて扱う（数百個でもドローコール数個）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lanternPaper } from '../textures.js';

const mats = {};

/** 提灯の和紙マテリアル（発光して文字が影になる） */
export function lanternMaterial(kind) {
  if (!mats[kind]) {
    const map = lanternPaper(kind);
    mats[kind] = new THREE.MeshStandardMaterial({
      map, emissiveMap: map, emissive: kind === 'white' ? 0xffd9a8 : 0xff8a4a,
      emissiveIntensity: kind === 'white' ? 1.15 : 2.4, roughness: 0.85, side: THREE.DoubleSide,
    });
  }
  return mats[kind];
}

/** 1個だけ置く提灯（屋台の軒先など）。Lantern ノードの和紙を差し替えて返す。 */
export function makeLantern(assets, kind = 'white', scale = 1) {
  const n = assets.clone('Lantern');
  n.traverse((o) => { if (o.isMesh && o.material.name === 'LanternPaper') o.material = lanternMaterial(kind); });
  n.scale.setScalar(scale);
  return n;
}

export class LanternSystem {
  constructor(assets) {
    const parts = assets.geometriesByMaterial('Lantern');
    this.paperGeo = parts.LanternPaper.geometry;
    this.otherGeo = mergeGeometries(Object.entries(parts).filter(([k]) => k !== 'LanternPaper').map(([, v]) => v.geometry), false);
    this.otherMat = parts.Lacquer.material;
    this.items = [];     // { anchor: Vector3, scale, kind, phase, amp }
    this.ropes = [];     // Vector3[] の配列
    this.group = new THREE.Group();
    this.group.name = 'lanterns';
  }

  add(anchor, { kind = 'red', scale = 1, amp = 0.05 } = {}) {
    this.items.push({ anchor: anchor.clone(), kind, scale, amp, phase: Math.random() * Math.PI * 2 });
  }

  /** a から b へたるんだ紐を張り、等間隔に提灯を吊るす。 */
  string(a, b, { sag = 0.45, spacing = 0.85, kind = 'red', scale = 0.8, margin = 0.45, alternate = false } = {}) {
    const pts = [];
    const seg = 24;
    const at = (t) => new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0));
    for (let i = 0; i <= seg; i++) pts.push(at(i / seg));
    this.ropes.push(pts);
    const len = a.distanceTo(b);
    const n = Math.max(1, Math.floor((len - margin * 2) / spacing) + 1);
    for (let i = 0; i < n; i++) {
      const t = (margin + (n === 1 ? (len - 2 * margin) / 2 : (i * (len - 2 * margin)) / (n - 1))) / len;
      const k = alternate ? (i % 2 ? 'white' : 'red') : kind;
      this.add(at(t), { kind: k, scale });
    }
  }

  build(scene) {
    // 紐
    if (this.ropes.length) {
      const geos = this.ropes.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.008, 4));
      const rope = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.9 }));
      rope.name = 'ropes';
      this.group.add(rope);
    }
    const byKind = {};
    for (const it of this.items) (byKind[it.kind] ||= []).push(it);
    this.meshes = [];
    for (const [kind, list] of Object.entries(byKind)) {
      const paper = new THREE.InstancedMesh(this.paperGeo, lanternMaterial(kind), list.length);
      const other = new THREE.InstancedMesh(this.otherGeo, this.otherMat, list.length);
      paper.frustumCulled = other.frustumCulled = false;
      this.group.add(paper, other);
      this.meshes.push({ list, paper, other });
    }
    this.update(0);
    scene.add(this.group);
  }

  update(t) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    for (const { list, paper, other } of this.meshes) {
      list.forEach((it, i) => {
        e.set(Math.sin(t * 0.9 + it.phase) * it.amp, 0, Math.cos(t * 0.7 + it.phase * 1.3) * it.amp * 0.8);
        q.setFromEuler(e);
        s.setScalar(it.scale);
        m.compose(it.anchor, q, s);
        paper.setMatrixAt(i, m);
        other.setMatrixAt(i, m);
      });
      paper.instanceMatrix.needsUpdate = true;
      other.instanceMatrix.needsUpdate = true;
    }
  }
}
