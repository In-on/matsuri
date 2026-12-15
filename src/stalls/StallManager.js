// 屋台の追加・削除・移動。当たり判定とインタラクション対象をまとめて管理する。
import { Stall } from './Stall.js';

export class StallManager {
  constructor(scene, assets, colliders) {
    this.scene = scene; this.assets = assets; this.colliders = colliders;
    this.stalls = new Map();
  }

  add(def) {
    if (this.stalls.has(def.id)) this.remove(def.id);
    const s = new Stall(def, this.assets);
    this.scene.add(s.object);
    for (const c of s.colliders) this.colliders.addBox(c.minX, c.maxX, c.minZ, c.maxZ, s.id);
    this.stalls.set(def.id, s);
    return s;
  }

  remove(id) {
    const s = this.stalls.get(id);
    if (!s) return false;
    s.dispose();
    this.colliders.removeOwner(id);
    this.stalls.delete(id);
    return true;
  }

  /** 例: move('kakigori-1', { side: 'left', slot: 2 }) */
  move(id, change) {
    const s = this.stalls.get(id);
    if (!s) return null;
    return this.add({ ...s.def, ...change });
  }

  list() { return [...this.stalls.values()]; }

  update(dt, t, cam) {
    for (const s of this.stalls.values()) {
      // 遠い屋台のアニメーションは省く
      if (Math.abs(s.z - cam.z) < 22) s.update(dt, t);
    }
  }
}
