// XZ 平面の当たり判定（箱と円）。owner ごとにまとめて外せる。
export class Colliders {
  constructor() { this.items = []; }

  addBox(minX, maxX, minZ, maxZ, owner = 'world') { this.items.push({ minX, maxX, minZ, maxZ, owner }); }
  addCircle(x, z, r, owner = 'world') { this.items.push({ x, z, r, owner }); }
  /** 中心・半幅・回転（Y軸）から回転を考慮した外接箱を追加 */
  addRotBox(cx, cz, hx, hz, rotY = 0, owner = 'world') {
    const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
    const ex = hx * c + hz * s, ez = hx * s + hz * c;
    this.addBox(cx - ex, cx + ex, cz - ez, cz + ez, owner);
  }
  removeOwner(owner) { this.items = this.items.filter((c) => c.owner !== owner); }

  /** 半径 r の円 p を押し出す（p は {x, z} を書き換える） */
  resolve(p, r) {
    for (let iter = 0; iter < 3; iter++) {
      for (const c of this.items) {
        if (c.r !== undefined) {
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
          if (d < min && d > 1e-6) { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; }
          continue;
        }
        const cx = Math.max(c.minX, Math.min(p.x, c.maxX));
        const cz = Math.max(c.minZ, Math.min(p.z, c.maxZ));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r;
        } else {
          // 箱の中に入り込んだ：一番近い辺から外へ
          const pen = [p.x - c.minX, c.maxX - p.x, p.z - c.minZ, c.maxZ - p.z];
          const i = pen.indexOf(Math.min(...pen));
          if (i === 0) p.x = c.minX - r; else if (i === 1) p.x = c.maxX + r; else if (i === 2) p.z = c.minZ - r; else p.z = c.maxZ + r;
        }
      }
    }
  }
}
