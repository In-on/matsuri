// 鉄板から立ちのぼる湯気（スプライト数枚の軽い表現）
import * as THREE from 'three';
import { soft } from '../textures.js';

export class Steam {
  constructor(origin, count = 10) {
    this.object = new THREE.Group();
    this.object.userData.dynamic = true;
    this.object.position.copy(origin);
    this.parts = [];
    for (let i = 0; i < count; i++) {
      const m = new THREE.SpriteMaterial({ map: soft(), color: 0xfff4e6, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(m);
      this.object.add(s);
      this.parts.push({ s, age: (i / count) * 2.4, life: 2.4, ox: (Math.random() - 0.5) * 0.6, oz: (Math.random() - 0.5) * 0.2 });
    }
  }

  update(dt) {
    for (const p of this.parts) {
      p.age += dt;
      if (p.age > p.life) { p.age -= p.life; p.ox = (Math.random() - 0.5) * 0.6; p.oz = (Math.random() - 0.5) * 0.2; }
      const k = p.age / p.life;
      p.s.position.set(p.ox + Math.sin(k * 4 + p.oz * 10) * 0.05, k * 0.9, p.oz);
      p.s.scale.setScalar(0.12 + k * 0.45);
      p.s.material.opacity = Math.sin(Math.PI * k) * 0.16;
    }
  }
}
