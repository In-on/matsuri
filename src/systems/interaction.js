// 近くの屋台を探して目印と案内を出し、決定でミニゲームを起動する。
import * as THREE from 'three';

export class Interaction {
  constructor(stalls, controller, hud, minigames) {
    this.stalls = stalls; this.controller = controller; this.hud = hud; this.minigames = minigames;
    this.current = null;
    this.range = 2.6;
  }

  update() {
    if (this.hud.modalOpen) return;
    const p = this.controller.pos, fwd = this.controller.forward;
    let best = null, bestScore = Infinity;
    const d = new THREE.Vector3();
    for (const s of this.stalls.list()) {
      d.set(s.interactPoint.x - p.x, 0, s.interactPoint.z - p.z);
      const dist = d.length();
      if (dist > this.range) continue;
      // 屋台の正面側にいて、そちらを向いているときだけ
      const toStall = d.set(s.x - p.x, 0, s.z - p.z).normalize();
      if (toStall.dot(fwd) < 0.25) continue;
      const score = dist - toStall.dot(fwd);
      if (score < bestScore) { bestScore = score; best = s; }
    }
    if (best !== this.current) {
      this.current?.setHighlight(false);
      best?.setHighlight(true);
      this.current = best;
      this.hud.showPrompt(best ? `${best.label}をのぞく` : null);
    }
  }

  trigger() {
    if (!this.current || this.hud.modalOpen) return;
    const s = this.current;
    this.hud.showPrompt(null);
    this.minigames.launch(s);
    window.dispatchEvent(new CustomEvent('festival:stall', { detail: { id: s.id, type: s.def.type } }));
  }

  reset() { this.current?.setHighlight(false); this.current = null; }
}
