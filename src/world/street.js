// 入口通りの環境：石畳・縁石・提灯柱と提灯の紐・門・小物・竹垣・木・広場（仮）。
import * as THREE from 'three';
import { LAYOUT, GAP_PROPS, NOBORI_TEXTS } from '../config.js';
import { find, findAll, mergeStatic } from '../assets.js';
import { kohaku, gateSign, nobori, rng } from '../textures.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function scaleUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}

function matrix(x, y, z, ry = 0, s = 1) {
  return new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), ry), v3(s, s, s));
}

export class Street {
  constructor(scene, assets, lanterns, colliders, quality) {
    this.scene = scene; this.assets = assets; this.lanterns = lanterns; this.colliders = colliders; this.q = quality;
    this.root = new THREE.Group();
    this.root.name = 'street';
    scene.add(this.root);
    this.instances = new Map();   // アセット名 → Matrix4[]
    this.lights = [];
    this.r = rng(2024);

    this.ground();
    this.poles();
    this.gates();
    this.gapProps();
    this.fences();
    this.trees();
    this.plaza();
    this.flushInstances();
  }

  // 同じアセットをまとめてインスタンス描画
  put(name, m) {
    if (!this.instances.has(name)) this.instances.set(name, []);
    this.instances.get(name).push(m);
  }

  flushInstances() {
    for (const [name, list] of this.instances) {
      const parts = this.assets.geometriesByMaterial(name);
      for (const { geometry, material } of Object.values(parts)) {
        const im = new THREE.InstancedMesh(geometry, material, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = !material.transparent;
        im.receiveShadow = true;
        im.computeBoundingSphere();
        this.root.add(im);
      }
    }
  }

  // ------------------------------------------------------------ 地面
  ground() {
    const A = this.assets.tex;
    const groundMat = new THREE.MeshStandardMaterial({ map: A.ground_albedo, normalMap: A.ground_normal, roughnessMap: A.ground_rough, roughness: 1 });
    const g = scaleUV(new THREE.PlaneGeometry(200, 200), 200 / 3, 200 / 3);
    const ground = new THREE.Mesh(g, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    const stone = new THREE.MeshStandardMaterial({
      map: A.stone_albedo, normalMap: A.stone_normal, roughnessMap: A.stone_rough, roughness: 1,
      normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: 1.4,
    });
    this.stoneMat = stone;
    const { pathHalf, plazaGateZ } = LAYOUT;
    const z0 = 14, z1 = plazaGateZ - 1.5;
    const len = z0 - z1;
    const path = new THREE.Mesh(scaleUV(new THREE.PlaneGeometry(pathHalf * 2 + 0.2, len), (pathHalf * 2 + 0.2) / 2.4, len / 2.4), stone);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.012, (z0 + z1) / 2);
    path.receiveShadow = true;
    this.root.add(path);

    // 縁石
    for (let z = z0 - 0.5; z > z1; z -= 1.0) {
      for (const s of [-1, 1]) this.put('Curb', matrix(s * (pathHalf + 0.12), 0, z, Math.PI / 2));
    }
  }

  // ------------------------------------------------------------ 提灯の柱と紐
  poles() {
    const { pathHalf, firstSlotZ, slotSpacing, slotsPerSide } = LAYOUT;
    const pole = this.assets.nodes.get('LanternPole');
    const top = find(pole, 'StringTop').position, mid = find(pole, 'StringMid').position, hook = find(pole, 'Hook').position;
    this.boundaries = [];
    for (let k = 0; k <= slotsPerSide; k++) this.boundaries.push(firstSlotZ + slotSpacing / 2 - k * slotSpacing);
    const px = pathHalf + 0.32;
    const pts = { left: [], right: [] };
    this.boundaries.forEach((z, k) => {
      for (const side of ['left', 'right']) {
        const s = side === 'left' ? -1 : 1;
        const ry = s < 0 ? 0 : Math.PI;      // 腕は通路側へ
        this.put('LanternPole', matrix(s * px, 0, z, ry));
        this.colliders.addCircle(s * px, z, 0.24);
        const c = Math.cos(ry);
        pts[side].push({ top: v3(s * px + top.x * c, top.y, z), mid: v3(s * px + mid.x * c, mid.y, z) });
        this.lanterns.add(v3(s * px + hook.x * c, hook.y, z), { kind: 'white', scale: 1.25, amp: 0.03 });
      }
      // 通路の上を横切る紐
      this.lanterns.string(pts.left[k].top, pts.right[k].top, { sag: 0.75, spacing: 0.82, alternate: true, scale: 0.72 });
      // 通路を照らす灯り
      const L = new THREE.PointLight(0xff9a50, 7, 12, 1.6);
      L.position.set(0, 3.7, z);
      this.root.add(L);
      this.lights.push(L);
    });
    // 屋台の前を縦に走る紐
    for (const side of ['left', 'right']) {
      for (let k = 0; k < pts[side].length - 1; k++) {
        this.lanterns.string(pts[side][k].mid, pts[side][k + 1].mid, { sag: 0.4, spacing: 0.75, kind: 'red', scale: 0.6, margin: 0.35 });
      }
    }
    this.polePts = pts;
  }

  // ------------------------------------------------------------ 門
  gate(z, text, connect) {
    const g = this.assets.clone('Gate');
    g.position.set(0, 0, z);
    const m = g.getObjectByProperty('isMesh', true);
    g.traverse((o) => {
      if (o.isMesh && o.material.name === 'GateSign') {
        if (!this._gateMats) this._gateMats = {};
        const key = text;
        if (!this._gateMats[key]) {
          const mm = o.material.clone();
          mm.map = gateSign(text); mm.color = new THREE.Color(0xffffff);
          mm.emissive = new THREE.Color(0xffffff); mm.emissiveMap = mm.map; mm.emissiveIntensity = 0.25;
          this._gateMats[key] = mm;
        }
        o.material = this._gateMats[key];
      }
    });
    this.root.add(g);
    g.updateMatrixWorld(true);
    for (const h of findAll(g, 'Hook')) {
      const p = h.getWorldPosition(new THREE.Vector3());
      this.lanterns.add(p, { kind: 'red', scale: 0.85, amp: 0.04 });
    }
    const lp = find(g, 'Light').getWorldPosition(new THREE.Vector3());
    const L = new THREE.PointLight(0xffa060, 9, 14, 1.6);
    L.position.copy(lp);
    this.root.add(L);
    mergeStatic(g);
    for (const s of [-1, 1]) this.colliders.addCircle(s * 4.75, z, 0.4);
    return g;
  }

  gates() {
    const { entranceGateZ, plazaGateZ } = LAYOUT;
    this.gate(entranceGateZ, '夏祭り');
    this.gate(plazaGateZ, '祭り広場');
    // 門の外の石灯籠
    for (const s of [-1, 1]) {
      this.put('Toro', matrix(s * 5.8, 0, entranceGateZ + 2.2, 0));
      this.colliders.addCircle(s * 5.8, entranceGateZ + 2.2, 0.35);
      this.put('Toro', matrix(s * 5.8, 0, plazaGateZ + 1.4, 0));
      this.colliders.addCircle(s * 5.8, plazaGateZ + 1.4, 0.35);
    }
    // 門から最初の柱へ
    const g = this.polePts;
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? -1 : 1;
      this.lanterns.string(v3(s * 4.6, 5.5, entranceGateZ), g[side][0].top, { sag: 0.5, spacing: 0.9, kind: 'red', scale: 0.62 });
      this.lanterns.string(g[side][g[side].length - 1].top, v3(s * 4.6, 5.5, plazaGateZ), { sag: 0.5, spacing: 0.9, kind: 'red', scale: 0.62 });
    }
  }

  // ------------------------------------------------------------ 屋台のすき間の小物
  gapProps() {
    const { pathHalf, stallGap, stallDepth } = LAYOUT;
    const cx = pathHalf + stallGap + stallDepth / 2;
    const r = this.r;
    let nob = 0;
    this.noboriMats = new Map();
    for (const side of ['left', 'right']) {
      const s = side === 'left' ? -1 : 1;
      GAP_PROPS[side].forEach((kind, k) => {
        const z = this.boundaries[k];
        if (z === undefined) return;
        switch (kind) {
          case 'barrels':
            for (const [dx, dz] of [[0.2, 0.1], [0.95, -0.15]]) {
              const x = s * (cx - 0.6 + dx);
              this.put('Barrel', matrix(x, 0, z + dz, r() * 6));
              this.colliders.addCircle(x, z + dz, 0.36);
            }
            break;
          case 'crates': {
            const x = s * (cx - 0.1);
            this.put('Crate', matrix(x, 0, z, Math.PI / 2 + (r() - 0.5) * 0.2));
            this.put('Crate', matrix(x, 0.33, z, Math.PI / 2 + (r() - 0.5) * 0.4));
            this.put('Crate', matrix(x + s * 0.7, 0, z + 0.05, Math.PI / 2 + (r() - 0.5) * 0.3));
            this.colliders.addBox(Math.min(x, x + s * 0.7) - 0.3, Math.max(x, x + s * 0.7) + 0.3, z - 0.35, z + 0.35);
            break;
          }
          case 'bucket': {
            const x = s * (cx - 0.3);
            this.put('Bucket', matrix(x, 0, z, 0));
            this.put('Crate', matrix(x + s * 0.9, 0, z, Math.PI / 2));
            this.colliders.addCircle(x, z, 0.3);
            this.colliders.addCircle(x + s * 0.9, z, 0.35);
            break;
          }
          case 'bench': {
            const x = s * (cx + 0.1);
            this.put('Bench', matrix(x, 0, z, 0));
            this.colliders.addBox(x - 0.95, x + 0.95, z - 0.35, z + 0.35);
            break;
          }
          case 'nobori': {
            const info = NOBORI_TEXTS[nob++ % NOBORI_TEXTS.length];
            const n = this.assets.clone('Nobori');
            n.position.set(s * (pathHalf + 0.95), 0, z + 0.4);
            n.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
            n.traverse((o) => {
              if (o.isMesh && o.material.name === 'NoboriFlag') {
                if (!this.noboriMats.has(info.text)) {
                  const m = o.material.clone(); m.map = nobori(info.text, info.bg, info.fg); m.color = new THREE.Color(0xffffff);
                  this.noboriMats.set(info.text, m);
                }
                o.material = this.noboriMats.get(info.text);
              }
            });
            this.root.add(n);
            mergeStatic(n);
            this.colliders.addCircle(n.position.x, n.position.z, 0.25);
            break;
          }
        }
      });
    }
  }

  // ------------------------------------------------------------ 竹垣
  fences() {
    const { fenceX, plazaGateZ } = LAYOUT;
    const z0 = 14, z1 = plazaGateZ + 0.6;
    for (const s of [-1, 1]) {
      for (let z = z1; z < z0; z += 2) this.put('Fence', matrix(s * fenceX, 0, z, -Math.PI / 2));
      this.colliders.addBox(s * fenceX - 0.15, s * fenceX + 0.15, z1, z0);
      // 門の脇の垣根（通路から垣根まで）
      for (const gz of [LAYOUT.entranceGateZ, plazaGateZ]) {
        for (let x = 5.2; x < fenceX; x += 2) this.put('Fence', matrix(s * x, 0, gz, s < 0 ? Math.PI : 0));
        this.colliders.addBox(Math.min(s * 5.1, s * fenceX), Math.max(s * 5.1, s * fenceX), gz - 0.15, gz + 0.15);
      }
    }
    // 垣根沿いの植え込み
    for (let z = z1 + 1; z < z0; z += 3.1) {
      for (const s of [-1, 1]) this.put('Bush', matrix(s * (fenceX + 0.6), 0, z + this.r() * 1.5, this.r() * 6, 0.8 + this.r() * 0.5));
    }
  }

  // ------------------------------------------------------------ 木
  trees() {
    const r = this.r;
    const { fenceX, plazaGateZ, plazaCenterZ, plazaRadius } = LAYOUT;
    const place = (x, z) => {
      const v = Math.floor(r() * 3);
      this.put('Tree_' + v, matrix(x, 0, z, r() * 6, 0.85 + r() * 0.4));
    };
    for (let z = 20; z > plazaGateZ - 2; z -= 3.2) {
      for (const s of [-1, 1]) {
        place(s * (fenceX + 2.2 + r() * 2.5), z + r() * 2);
        if (r() < 0.6) place(s * (fenceX + 6 + r() * 6), z + r() * 2);
      }
    }
    for (let a = 0; a < Math.PI * 2; a += 0.32) {
      if (Math.abs(Math.cos(a) - 1) < 0.05) continue;
      const rr = plazaRadius + 4 + r() * 5;
      const x = Math.sin(a) * rr, z = plazaCenterZ + Math.cos(a) * rr;
      if (z > plazaGateZ - 2 && Math.abs(x) < 8) continue;
      place(x, z);
    }
    // 入口の外側の木立
    for (let i = 0; i < 8; i++) place((r() < 0.5 ? -1 : 1) * (6.5 + r() * 6), 9 + r() * 10);
  }

  // ------------------------------------------------------------ メイン広場（別途制作する広場の仮置き）
  plaza() {
    const { plazaCenterZ: cz, plazaRadius: R, plazaGateZ } = LAYOUT;
    const disk = new THREE.Mesh(scaleUV(new THREE.CircleGeometry(R + 1.5, 64), (2 * R + 3) / 2.4, (2 * R + 3) / 2.4), this.stoneMat);
    disk.rotation.x = -Math.PI / 2;
    disk.position.set(0, 0.011, cz);
    disk.receiveShadow = true;
    this.root.add(disk);

    const y = this.assets.clone('Yagura');
    y.position.set(0, 0, cz);
    y.traverse((o) => {
      if (o.isMesh && o.material.name === 'Fabric_Kohaku') {
        if (!this._kohaku) { this._kohaku = o.material.clone(); this._kohaku.map = kohaku(); this._kohaku.color = new THREE.Color(0xffffff); }
        o.material = this._kohaku;
      }
    });
    this.root.add(y);
    y.updateMatrixWorld(true);
    const eaves = findAll(y, 'Eave').map((e) => e.getWorldPosition(new THREE.Vector3()));
    mergeStatic(y);
    this.colliders.addBox(-2.1, 2.1, cz - 2.1, cz + 2.1, 'plaza');
    this.colliders.addBox(-0.6, 0.6, cz - 4.4, cz - 2.0, 'plaza');

    // 周囲の柱と、櫓から放射状に張った提灯
    const pole = this.assets.nodes.get('LanternPole');
    const top = find(pole, 'StringTop').position;
    eaves.forEach((e, i) => {
      const a = Math.atan2(e.x, e.z - cz);
      const px = Math.sin(a) * (R - 1), pz = cz + Math.cos(a) * (R - 1);
      if (pz > plazaGateZ - 3 && Math.abs(px) < 5) return;
      this.put('LanternPole', matrix(px, 0, pz, Math.atan2(px, pz - cz) + Math.PI / 2));
      this.colliders.addCircle(px, pz, 0.24, 'plaza');
      this.lanterns.string(e, v3(px, top.y, pz), { sag: 0.9, spacing: 0.8, alternate: i % 2 === 0, scale: 0.7 });
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const x = Math.sin(a) * (R - 3.5), z = cz + Math.cos(a) * (R - 3.5);
      if (z > plazaGateZ - 4) continue;
      this.put('Bench', matrix(x, 0, z, a + Math.PI / 2));
      this.colliders.addRotBox(x, z, 0.95, 0.35, a + Math.PI / 2, 'plaza');
    }
    for (const [lx, lz] of [[2.5, cz - 2.5], [-2.5, cz + 2.5]]) {
      const L = new THREE.PointLight(0xff9a50, 10, 16, 1.6);
      L.position.set(lx, 4, lz);
      this.root.add(L);
    }
  }
}
