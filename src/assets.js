// Blender で作った GLB と PBR テクスチャを読み込み、名前で取り出せるようにする。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// GLB が置ける場所（GitHub Pages など）では小さい GLB を、置けない場所では同じ内容の JSON 版を読む
const MODEL_URLS = ['assets/models/festival.glb', 'assets/models/festival.gltf.json'];
const TEX = 'assets/textures/';

export class Assets {
  constructor() {
    this.nodes = new Map();
    this.tex = {};
    this.images = {};
  }

  async load(onProgress = () => {}, anisotropy = 4) {
    const manager = new THREE.LoadingManager();
    let gltf = null;
    for (const url of MODEL_URLS) {
      try {
        gltf = await new GLTFLoader(manager).loadAsync(url, (e) => {
          if (e.total) onProgress(e.loaded / e.total);
          else onProgress(Math.min(0.95, e.loaded / 7e6));
        });
        break;
      } catch (err) {
        if (url === MODEL_URLS[MODEL_URLS.length - 1]) throw err;
      }
    }
    for (const child of gltf.scene.children) this.nodes.set(child.name, child);

    const tl = new THREE.TextureLoader();
    const load = (name, srgb) => tl.loadAsync(TEX + name + '.jpg').then((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      this.tex[name] = t;
    });
    await Promise.all([
      load('stone_albedo', true), load('stone_normal'), load('stone_rough'),
      load('ground_albedo', true), load('ground_normal'), load('ground_rough'),
    ]);
    this.images.washi = await new Promise((res) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = TEX + 'washi_albedo.jpg';
    });
    return this;
  }

  has(name) { return this.nodes.has(name); }

  /** ノードを複製（ジオメトリとマテリアルは共有）。 */
  clone(name) {
    const n = this.nodes.get(name);
    if (!n) { console.warn('asset not found:', name); return null; }
    return n.clone(true);
  }

  /** ノード以下のメッシュをマテリアル名ごとに1つのジオメトリへまとめる（インスタンス描画用）。 */
  geometriesByMaterial(name) {
    const node = this.nodes.get(name);
    node.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    const groups = new Map();
    node.traverse((o) => {
      if (!o.isMesh) return;
      const g = cleanGeometry(o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      const key = o.material.name;
      if (!groups.has(key)) groups.set(key, { material: o.material, geos: [] });
      groups.get(key).geos.push(g);
    });
    const out = {};
    for (const [k, v] of groups) out[k] = { geometry: mergeGeometries(v.geos, false), material: v.material };
    return out;
  }
}

/** 結合できるよう属性を position / normal / uv にそろえ、インデックス付きにする。 */
export function cleanGeometry(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.index) {
    const idx = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  g.clearGroups();
  g.morphAttributes = {};
  return g;
}

/** 名前（Blender の重複接尾辞 .001 → 001 / _1 を許容）で子孫を探す。 */
export function findAll(root, base) {
  const re = new RegExp(`^${base}(_?\\d+)?$`);
  const out = [];
  root.traverse((o) => { if (re.test(o.name)) out.push(o); });
  return out;
}

export function find(root, base) {
  return findAll(root, base)[0] || null;
}

/** 動かないメッシュをマテリアルごとに結合してドローコールを減らす。userData.dynamic の枝は除外。 */
export function mergeStatic(root, { castShadow = true, receiveShadow = true } = {}) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const remove = [];
  const visit = (o) => {
    if (o.userData.dynamic) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const g = cleanGeometry(o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (o.matrixWorld.determinant() < 0) g.index.array.reverse();
      const k = o.material.uuid;
      if (!buckets.has(k)) buckets.set(k, { material: o.material, geos: [] });
      buckets.get(k).geos.push(g);
      remove.push(o);
    }
    for (const c of o.children) visit(c);
  };
  visit(root);
  for (const o of remove) o.removeFromParent();
  const merged = new THREE.Group();
  merged.name = 'merged';
  for (const { material, geos } of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(geos, false), material);
    m.castShadow = castShadow && !material.transparent;
    m.receiveShadow = receiveShadow;
    merged.add(m);
  }
  root.add(merged);
  return merged;
}
