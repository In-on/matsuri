// 1軒の屋台。共通の骨組み（Stall_Frame）＋種類ごとの商品（Goods_<type>）を組み合わせ、
// 布の色・看板・値札をその屋台専用のマテリアルに差し替える。
import * as THREE from 'three';
import { LAYOUT } from '../config.js';
import { STALL_TYPES } from './stallTypes.js';
import { find, findAll, mergeStatic } from '../assets.js';
import { makeLantern } from '../world/lanterns.js';
import { Steam } from '../world/steam.js';
import * as T from '../textures.js';

export class Stall {
  constructor(def, assets) {
    this.def = def;
    this.id = def.id;
    this.type = STALL_TYPES[def.type];
    if (!this.type) throw new Error(`未知の屋台タイプ: ${def.type}`);
    this.label = def.label ?? this.type.label;
    this.minigame = def.minigame ?? def.type;
    this.updaters = [];
    this.highlighted = false;
    this.seed = T.hashStr(def.id);

    const g = (this.object = new THREE.Group());
    g.name = `stall:${def.id}`;
    g.userData.stall = this;

    const frame = assets.clone('Stall_Frame');
    g.add(frame);
    if (this.type.hideCounter) find(frame, 'Counter')?.removeFromParent();
    if (this.type.hideShelves) find(frame, 'Shelves')?.removeFromParent();
    const goods = assets.has('Goods_' + def.type) ? assets.clone('Goods_' + def.type) : null;
    if (goods) g.add(goods);

    this._skin();
    this._extras(assets, frame, goods);
    this._place();
    mergeStatic(g);
  }

  // ------------------------------------------------------------ 見た目の差し替え
  _skin() {
    const th = this.type;
    const made = new Map();
    const stripeTex = (pair, n) => T.stripes(pair[0], pair[1], n, this.seed);
    const make = (src) => {
      const n = src.name;
      let map = null, extra = {};
      if (n === 'Fabric_Roof' || n === 'Fabric_Valance') map = stripeTex(th.roof, 12);
      else if (n === 'Fabric_Side') map = stripeTex(th.side, 8);
      else if (n === 'Fabric_Counter') map = stripeTex(th.counter, 16);
      else if (n === 'Fabric_Back') map = th.back.plain ? T.plain(th.back.plain, this.seed) : stripeTex(th.back, 10);
      else if (n === 'Sign') {
        map = T.sign(this.label, th.sign);
        extra = { emissive: new THREE.Color(0xffffff), emissiveMap: map, emissiveIntensity: 0.35 };
      } else if (n === 'Flag') map = th.flag === 'koori' ? T.kooriFlag() : T.targetBoard();
      else if (n === 'Card') map = T.card(th.price[0], th.price[1] || '');
      else if (/^Bag_\d/.test(n)) map = T.bag(+n.split('_')[1]);
      else if (/^Mask_\d/.test(n)) { map = T.mask(+n.split('_')[1]); extra = { alphaTest: 0.5, transparent: false }; }
      else return null;
      const m = src.clone();
      m.map = map;
      m.color = new THREE.Color(0xffffff);
      Object.assign(m, extra);
      m.needsUpdate = true;
      return m;
    };
    this.object.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.material;
      if (!made.has(src.name)) made.set(src.name, make(src));
      const m = made.get(src.name);
      if (m) o.material = m;
    });
    this.signMaterial = made.get('Sign');
  }

  // ------------------------------------------------------------ 照明・提灯・動く小物
  _extras(assets, frame, goods) {
    const g = this.object;
    const local = (node) => {
      const v = new THREE.Vector3();
      node.updateWorldMatrix(true, false);
      return g.worldToLocal(node.getWorldPosition(v));
    };
    g.updateMatrixWorld(true);

    // 屋台の中の電球の明かり
    const lp = find(frame, 'Light');
    const light = new THREE.PointLight(this.type.light ?? 0xffb070, 5.5, 8, 1.7);
    light.position.copy(local(lp));
    g.add(light);
    this.light = light;

    // 軒先の提灯
    for (const name of ['Hook_L', 'Hook_R']) {
      const h = find(frame, name);
      if (!h) continue;
      const l = makeLantern(assets, 'white', 0.75);
      l.position.copy(local(h));
      g.add(l);
    }

    if (goods) {
      for (const n of [find(goods, 'Wheel'), find(goods, 'Spinner')]) {
        if (!n) continue;
        n.userData.dynamic = true;
        const speed = n.name.startsWith('Wheel') ? 2.2 : 7;
        const axis = n.name.startsWith('Wheel') ? 'x' : 'y';
        this.updaters.push((dt) => { n.rotation[axis] += speed * dt; });
      }
      for (const s of findAll(goods, 'Steam')) {
        const st = new Steam(local(s));
        g.add(st.object);
        this.updaters.push((dt) => st.update(dt));
      }
      const fa = find(goods, 'FishArea');
      if (fa) this._fish(assets, local(fa));
      for (const pw of findAll(goods, 'PW')) {
        const p = assets.clone('Pinwheel');
        p.position.copy(local(pw));
        p.rotation.y = (Math.random() - 0.5) * 0.6;
        p.userData.dynamic = true;
        g.add(p);
        const head = find(p, 'Head');
        const sp = 1.5 + Math.random() * 2;
        this.updaters.push((dt) => { if (head) head.rotation.z += sp * dt; });
      }
    }

    // 近づいたときの目印（看板の上に浮かぶ）
    const mk = new THREE.Group();
    mk.userData.dynamic = true;
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xffb02e, emissiveIntensity: 2.5 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 16), gold);
    cone.rotation.x = Math.PI;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 32), gold);
    ring.position.y = 0.2;
    mk.add(cone, ring);
    mk.position.copy(local(find(frame, 'Marker')));
    mk.visible = false;
    g.add(mk);
    this.marker = mk;
    const baseY = mk.position.y;
    this.updaters.push((dt, t) => {
      if (!mk.visible) return;
      mk.position.y = baseY + Math.sin(t * 3) * 0.06;
      mk.rotation.y += dt * 1.5;
    });
  }

  _fish(assets, center) {
    const src = assets.nodes.get('Fish');
    let mesh = null;
    src.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    const N = 28;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const fish = new THREE.InstancedMesh(mesh.geometry, mat, N);
    fish.userData.dynamic = true;
    fish.position.copy(center);
    const palette = [0xff4a12, 0xff4a12, 0xff6a20, 0xe8260e, 0xfff1e0, 0x1a1a1a];
    const swim = [];
    for (let i = 0; i < N; i++) {
      fish.setColorAt(i, new THREE.Color(palette[i % palette.length]));
      swim.push({ cx: (Math.random() - 0.5) * 2.6, cz: (Math.random() - 0.5) * 0.5, rx: 0.2 + Math.random() * 0.4, rz: 0.1 + Math.random() * 0.2,
        sp: (0.4 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 6.28, y: -0.04 + Math.random() * 0.08 });
    }
    this.object.add(fish);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    this.updaters.push((dt, t) => {
      swim.forEach((f, i) => {
        const a = f.ph + t * f.sp;
        p.set(f.cx + Math.cos(a) * f.rx, f.y, f.cz + Math.sin(a) * f.rz);
        const dx = -Math.sin(a) * f.rx * f.sp, dz = Math.cos(a) * f.rz * f.sp;
        q.setFromAxisAngle(up, Math.atan2(dx, dz) + Math.sin(t * 8 + i) * 0.15);
        m.compose(p, q, s);
        fish.setMatrixAt(i, m);
      });
      fish.instanceMatrix.needsUpdate = true;
    });
  }

  // ------------------------------------------------------------ 配置と当たり判定
  _place() {
    const { pathHalf, stallGap, stallDepth: D, slotSpacing, firstSlotZ } = LAYOUT;
    const side = this.def.side === 'left' ? -1 : 1;
    this.x = side * (pathHalf + stallGap + D / 2);
    this.z = firstSlotZ - this.def.slot * slotSpacing + (this.def.offset || 0);
    this.object.position.set(this.x, 0, this.z);
    this.object.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    this.object.updateMatrixWorld(true);
    // 正面（ローカル +Z）の前方 0.9m を調べる位置にする
    this.interactPoint = new THREE.Vector3(0, 0, D / 2 + 0.9).applyMatrix4(this.object.matrixWorld);
    this.facing = new THREE.Vector3(0, 0, 1).transformDirection(this.object.matrixWorld);
    const hx = D / 2 + 0.05, hz = LAYOUT.stallWidth / 2 + 0.12;
    this.colliders = [{ minX: this.x - hx, maxX: this.x + hx, minZ: this.z - hz, maxZ: this.z + hz }];
  }

  setHighlight(on) {
    if (on === this.highlighted) return;
    this.highlighted = on;
    this.marker.visible = on;
    if (this.signMaterial) this.signMaterial.emissiveIntensity = on ? 0.8 : 0.35;
    this.light.intensity = on ? 8 : 5.5;
  }

  update(dt, t) {
    for (const u of this.updaters) u(dt, t);
  }

  dispose() {
    this.object.removeFromParent();
    this.object.traverse((o) => { if (o.isMesh && o.name === '') o.geometry?.dispose?.(); });
  }
}
