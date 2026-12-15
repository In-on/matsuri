// 射的：コルク銃で、ひな壇の景品を後ろに倒すか押し出して落とす。落とした景品がそのままもらえる。
// 景品は重さ・大きさがそれぞれ違い、上のほうを撃つほど倒れやすい。照準は少しゆれるので、タイミングを見て撃つ。
import { VW, VH, TAU, clamp, lerp, rand, rr, text, emoji, FONT_BRUSH } from './engine.js';

const KINDS = {
  caramel: { name: 'キャラメル', icon: '🍬', w: 58, h: 72, wt: 0.9, pts: 10, rank: '3等', col: '#e8b020' },
  ramune: { name: 'ラムネ', icon: '🥤', w: 36, h: 100, wt: 0.85, pts: 10, rank: '3等', bottle: true },
  car: { name: 'ミニカー', icon: '🚗', w: 88, h: 64, wt: 1.5, pts: 20, rank: '2等', col: '#2f6fd0' },
  dino: { name: '恐竜フィギュア', icon: '🦖', w: 72, h: 98, wt: 1.9, pts: 30, rank: '2等', col: '#2f9a50' },
  robot: { name: 'ロボット', icon: '🤖', w: 86, h: 122, wt: 3.0, pts: 50, rank: '1等', col: '#c4352a' },
  bear: { name: 'くまのぬいぐるみ', icon: '🧸', w: 108, h: 116, wt: 3.1, pts: 60, rank: '1等', plush: true },
  game: { name: 'ゲーム機', icon: '🎮', w: 156, h: 108, wt: 3.7, pts: 150, rank: '特賞', col: '#26262e' },
};
const SHELVES = [
  { y: 262, items: ['ramune', 'car', 'game', 'dino', 'caramel'] },
  { y: 418, items: ['caramel', 'robot', 'ramune', 'bear', 'car', 'ramune'] },
  { y: 574, items: ['ramune', 'caramel', 'dino', 'caramel', 'car', 'ramune', 'caramel'] },
];
const SHOTS = 10;
const FIRE = { x: VW - 118, y: VH - 120, r: 88 };

export default {
  id: 'shateki', title: '射的',
  how: ['コルク銃で、ひな壇の景品をねらって撃とう。', '後ろに倒すか、台から押し出して落とせば、その景品がもらえる。',
    '上のほうに当てるほど倒れやすい。重い景品は何発か当てよう。', '照準は少しゆれるので、重なった瞬間に撃つのがコツ。'],
  controls: { touch: '画面をなぞって照準を動かし、右下の「撃つ」で発射', mouse: 'マウスで照準を動かし、クリックで発射' },
  top: { name: 'ゲーム機', icon: '🎮' },
  consolation: { name: 'ラムネ菓子', icon: '🍭', rank: '参加賞' },
  create(g) { return new Shateki(g); },
};

class Shateki {
  constructor(g) {
    this.g = g;
    this.prizes = [];
    for (const sh of SHELVES) {
      const n = sh.items.length, span = 860;
      sh.items.forEach((k, i) => {
        const d = KINDS[k];
        this.prizes.push({ ...d, kind: k, x: VW / 2 - span / 2 + (span / (n - 1)) * i + rand(-10, 10), y: sh.y,
          tilt: 0, tv: 0, spin: 0, sv: 0, push: 0, state: 'stand', ft: 0 });
      });
    }
    this.aim = { x: VW / 2, y: 330 };
    this.shots = SHOTS;
    this.corks = [];
    this.reload = 0;
    this.recoil = 0;
    this.dents = [];
    this.lookId = null;
    this.mouse = false;
    this.got = 0;
    this.endWait = 0;
    g.info(`のこり ${this.shots} 発`);
  }

  sway() {
    const t = this.g.t;
    return { x: Math.sin(t * 1.25) * 9 + Math.sin(t * 2.7 + 1) * 4, y: Math.cos(t * 1.6) * 7 + Math.sin(t * 3.4) * 3 };
  }

  get target() { const s = this.sway(); return { x: this.aim.x + s.x, y: this.aim.y + s.y }; }

  down(p) {
    if (p.touch) {
      if (Math.hypot(p.x - FIRE.x, p.y - FIRE.y) < FIRE.r + 20) { this.fire(); this.fireBtn = 0.15; return; }
      if (this.lookId === null) { this.lookId = p.id; this.lx = p.x; this.ly = p.y; }
    } else {
      this.mouse = true; this.aim.x = p.x; this.aim.y = p.y;
      this.fire();
    }
  }

  move(p) {
    if (!p.touch) { this.mouse = true; this.aim.x = clamp(p.x, 60, VW - 60); this.aim.y = clamp(p.y, 90, 640); return; }
    if (p.id === this.lookId) {
      this.aim.x = clamp(this.aim.x + (p.x - this.lx) * 1.15, 60, VW - 60);
      this.aim.y = clamp(this.aim.y + (p.y - this.ly) * 1.15, 90, 640);
      this.lx = p.x; this.ly = p.y;
    }
  }

  up(p) { if (p.id === this.lookId) this.lookId = null; }

  key(code, down) { if (down && (code === 'Space' || code === 'Enter')) this.fire(); }

  fire() {
    if (!this.g.playing || this.shots <= 0 || this.reload > 0) return;
    this.shots--;
    this.reload = 0.42;
    this.recoil = 1;
    const tgt = this.target;
    const m = this.muzzle();
    this.corks.push({ x0: m.x, y0: m.y, x: tgt.x, y: tgt.y, t: 0 });
    this.g.sfx.cork();
    this.g.fx.burst(m.x, m.y, { n: 10, colors: ['#f5efe0', '#d8cdb8'], speed: [60, 200], size: [6, 12], life: [0.3, 0.6], g: -40, drag: 4 });
    this.g.info(`のこり ${this.shots} 発`);
  }

  muzzle() {
    const pv = { x: VW * 0.64, y: VH + 70 };
    const tg = this.target;
    const a = Math.atan2(tg.y - pv.y, tg.x - pv.x);
    const L = 330 - this.recoil * 26;
    return { x: pv.x + Math.cos(a) * L, y: pv.y + Math.sin(a) * L, a, pv };
  }

  hit(x, y) {
    const g = this.g;
    // 手前（下の段）から順に、当たった景品を探す
    const order = [...this.prizes].filter((p) => p.state === 'stand').sort((a, b) => b.y - a.y);
    for (const p of order) {
      const sc = 1 - p.push * 0.1, w = p.w * sc, h = p.h * sc * Math.cos(p.tilt);
      const by = p.y - p.push * 8;
      if (x > p.x - w / 2 && x < p.x + w / 2 && y < by && y > by - h) {
        const u = (x - p.x) / (w / 2), v = clamp((by - y) / h, 0, 1);
        const J = 1 / p.wt;
        p.tv += J * (0.5 + 2.3 * v * v) * 5.2;
        p.push += J * 0.42 * (0.3 + v);
        p.sv += J * u * 4;
        g.sfx.thud(0.7);
        g.fx.burst(x, y, { n: 12, colors: ['#fff6d8', '#ffd34d'], speed: [80, 260], size: [3, 6], life: [0.3, 0.6], g: 500 });
        g.fx.ring(x, y, '#fff', 4, 40, 0.3, 4);
        g.fx.shake(4 + 6 / p.wt);
        if (v > 0.6 && p.wt > 2 && J * (0.5 + 2.3 * v * v) * 5.2 < 2.5) g.fx.pop(p.x, by - h - 10, 'あとすこし！', { color: '#ffd0a0', size: 30 });
        return;
      }
    }
    // 幕に当たった
    g.sfx.puff();
    this.dents.push({ x, y, a: 1 });
    g.fx.burst(x, y, { n: 6, colors: ['#ffffff', '#e8dcc8'], speed: [40, 140], size: [3, 5], life: [0.2, 0.5], g: 400 });
  }

  knock(p) {
    const g = this.g;
    p.state = 'fall'; p.ft = 0;
    this.got++;
    g.combo = (g.combo || 0) + 1;
    g.add(p.pts, p.x, p.y - p.h - 20, { label: `${p.name} ゲット！`, color: p.rank === '特賞' ? '#ffd34d' : '#fff' });
    g.win.push({ name: p.name, icon: p.icon, rank: p.rank });
    g.sfx.thud(1.2);
    g.sfx.good(Math.min(this.got, 6));
    g.fx.stars(p.x, p.y - p.h / 2, 10);
    g.fx.burst(p.x, p.y, { n: 18, colors: ['#c9a27a', '#e8d4b8'], speed: [60, 220], size: [4, 9], life: [0.4, 0.9], g: 200, drag: 3, dir: -Math.PI / 2, spread: 2.2 });
    if (p.rank === '特賞') { g.fx.confetti(160); g.fx.flash('#fff3c0', 0.6); g.sfx.fanfare(true); g.freeze(0.12); }
    else g.freeze(0.05);
  }

  update(dt, playing) {
    const g = this.g;
    this.reload = Math.max(0, this.reload - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.fireBtn = Math.max(0, (this.fireBtn || 0) - dt);
    for (const c of this.corks) {
      c.t += dt / 0.17;
      if (c.t >= 1 && !c.done) { c.done = true; this.hit(c.x, c.y); }
    }
    this.corks = this.corks.filter((c) => c.t < 1.05);
    for (const d of this.dents) d.a -= dt * 0.25;
    this.dents = this.dents.filter((d) => d.a > 0);
    for (const p of this.prizes) {
      if (p.state === 'stand') {
        // 押し出されて台のふちに近づくほど、倒れやすくなる。重い景品ほどゆっくり戻る
        const crit = (0.42 + (p.w / p.h) * 0.22) * (1 - p.push * 0.65);
        p.tv += (-p.tilt * 46 / Math.sqrt(p.wt) - p.tv * 3.2) * dt;
        p.tilt = Math.max(0, p.tilt + p.tv * dt);
        if (p.tilt === 0 && p.tv < 0) p.tv *= -0.3;
        p.sv += (-p.spin * 90 - p.sv * 6) * dt;
        p.spin = clamp(p.spin + p.sv * dt, -0.35, 0.35);
        if (p.tilt > crit || p.push >= 1) this.knock(p);
      } else if (p.state === 'fall') {
        p.ft += dt;
        p.tilt = Math.min(Math.PI / 2, p.tilt + dt * 6);
        if (p.ft > 0.9) p.state = 'gone';
      }
    }
    if (playing && this.shots <= 0 && !this.corks.length) {
      const busy = this.prizes.some((p) => p.state === 'fall' || (p.state === 'stand' && (Math.abs(p.tv) > 0.3 || p.tilt > 0.05)));
      this.endWait = busy ? 0 : this.endWait + dt;
      if (this.endWait > 0.6) g.finish(0.4);
    }
    if (playing && this.prizes.every((p) => p.state !== 'stand')) g.finish(1.2);
  }

  result() {
    const n = this.g.win.length;
    return { line: n ? `${n}個 落とした！` : 'ざんねん…また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    // 紅白の幕
    const sw = 64;
    for (let x = Math.floor(g.L / sw) * sw; x < g.R; x += sw) {
      c.fillStyle = (Math.round(x / sw) & 1) ? '#f1ebe0' : '#c3261c';
      c.fillRect(x, g.T, sw, 640 - g.T);
    }
    const fold = c.createLinearGradient(0, 0, sw, 0);
    fold.addColorStop(0, 'rgba(0,0,0,.18)'); fold.addColorStop(0.5, 'rgba(255,255,255,.06)'); fold.addColorStop(1, 'rgba(0,0,0,.18)');
    c.save(); c.fillStyle = fold;
    for (let x = Math.floor(g.L / sw) * sw; x < g.R; x += sw) { c.translate(x, 0); c.fillRect(0, g.T, sw, 640 - g.T); c.translate(-x, 0); }
    c.restore();
    for (const d of this.dents) { c.globalAlpha = d.a * 0.5; c.fillStyle = '#000'; c.beginPath(); c.arc(d.x, d.y, 5, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // 上の看板と電球
    c.fillStyle = '#2a160c'; c.fillRect(g.L, g.T, g.R - g.L, 80 - g.T);
    rr(c, VW / 2 - 150, 10, 300, 62, 10); c.fillStyle = '#c21d16'; c.fill();
    text(c, '射 的', VW / 2, 42, { size: 44, font: FONT_BRUSH, color: '#fff', stroke: '#5a0a06' });
    for (let i = 0; i < 9; i++) {
      const x = 90 + i * 137, y = 96, on = 0.75 + 0.25 * Math.sin(g.t * 3 + i);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 * on;
      const gr = c.createRadialGradient(x, y, 0, x, y, 90); gr.addColorStop(0, '#ffcf80'); gr.addColorStop(1, 'rgba(255,160,60,0)');
      c.fillStyle = gr; c.fillRect(x - 90, y - 90, 180, 180);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = '#fff2c8'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill();
      c.fillStyle = '#222'; c.fillRect(x - 1, 80, 2, 8);
    }
    // ひな壇（奥から）
    for (const sh of SHELVES) {
      c.fillStyle = '#8e1414'; c.fillRect(150, sh.y, VW - 300, 30);
      c.fillStyle = '#b51e1e'; c.fillRect(150, sh.y, VW - 300, 6);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(150, sh.y + 24, VW - 300, 6);
      for (const p of this.prizes) if (p.y === sh.y && p.state !== 'gone') this.drawPrize(c, p);
    }
    c.fillStyle = '#6e0f0f'; c.fillRect(150, 604, VW - 300, 36);
    // カウンター
    const cg = c.createLinearGradient(0, 640, 0, g.B);
    cg.addColorStop(0, '#7a5232'); cg.addColorStop(0.08, '#5a3a22'); cg.addColorStop(1, '#2e1c10');
    c.fillStyle = cg; c.fillRect(g.L, 640, g.R - g.L, g.B - 640);
    c.fillStyle = 'rgba(255,220,170,.25)'; c.fillRect(g.L, 640, g.R - g.L, 3);
    // 残りのコルク
    for (let i = 0; i < SHOTS; i++) {
      const x = 70 + i * 30, y = 680, on = i < this.shots;
      c.fillStyle = on ? '#c99a64' : 'rgba(0,0,0,.25)';
      rr(c, x - 10, y - 13, 20, 26, 6); c.fill();
      if (on) { c.fillStyle = '#a67a48'; c.beginPath(); c.ellipse(x, y - 13, 10, 4, 0, 0, TAU); c.fill(); }
    }
    // 飛んでいるコルク
    for (const k of this.corks) {
      if (k.t >= 1) continue;
      const t = k.t, x = lerp(k.x0, k.x, t), y = lerp(k.y0, k.y, t) - Math.sin(t * Math.PI) * 18, s = lerp(16, 6, t);
      c.fillStyle = '#c99a64'; c.beginPath(); c.ellipse(x, y, s, s * 0.8, 0, 0, TAU); c.fill();
      c.fillStyle = '#e8c79a'; c.beginPath(); c.ellipse(x - s * 0.2, y - s * 0.2, s * 0.5, s * 0.4, 0, 0, TAU); c.fill();
    }
    this.drawGun(c);
    // 照準
    if (g.playing || g.host.state === 'count') {
      const t = this.target, ready = this.reload <= 0 && this.shots > 0;
      c.strokeStyle = ready ? '#fff' : 'rgba(255,255,255,.4)'; c.lineWidth = 3;
      c.beginPath(); c.arc(t.x, t.y, 22, 0, TAU); c.stroke();
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(t.x + dx * 12, t.y + dy * 12); c.lineTo(t.x + dx * 32, t.y + dy * 32); }
      c.stroke();
      c.fillStyle = '#ff4a3a'; c.beginPath(); c.arc(t.x, t.y, 3.5, 0, TAU); c.fill();
    }
    // 撃つボタン（タッチ）
    if (g.touch && g.playing) {
      const pr = this.fireBtn > 0 ? 0.92 : 1, ready = this.reload <= 0;
      c.save(); c.translate(FIRE.x, FIRE.y); c.scale(pr, pr);
      c.globalAlpha = ready ? 0.9 : 0.5;
      c.fillStyle = '#e0372a'; c.beginPath(); c.arc(0, 0, FIRE.r, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.stroke();
      text(c, '撃つ', 0, 2, { size: 46, stroke: null });
      c.restore();
    }
  }

  drawPrize(c, p) {
    const sc = 1 - p.push * 0.1;
    const fall = p.state === 'fall' ? p.ft / 0.9 : 0;
    c.save();
    c.translate(p.x, p.y - p.push * 8 - Math.sin(fall * Math.PI) * 30);
    c.rotate(p.spin + fall * 0.4 * Math.sign(p.sv || 1));
    c.globalAlpha = 1 - Math.max(0, fall - 0.5) * 2;
    c.scale(sc, sc * Math.max(0.02, Math.cos(p.tilt)));
    const w = p.w, h = p.h;
    // 影
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(4, 0, w * 0.55, 7, 0, 0, TAU); c.fill();
    if (p.plush) {
      emoji(c, p.icon, 0, -h * 0.5, h * 0.95);
    } else if (p.bottle) {
      const gr = c.createLinearGradient(-w / 2, 0, w / 2, 0);
      gr.addColorStop(0, 'rgba(90,190,200,.75)'); gr.addColorStop(0.35, 'rgba(200,250,255,.9)'); gr.addColorStop(1, 'rgba(60,150,170,.8)');
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2, -h * 0.55); c.quadraticCurveTo(-w / 2, -h * 0.68, -w * 0.25, -h * 0.72);
      c.lineTo(-w * 0.25, -h * 0.86); c.lineTo(-w * 0.32, -h * 0.9); c.lineTo(-w * 0.2, -h); c.lineTo(w * 0.2, -h); c.lineTo(w * 0.32, -h * 0.9);
      c.lineTo(w * 0.25, -h * 0.86); c.lineTo(w * 0.25, -h * 0.72); c.quadraticCurveTo(w / 2, -h * 0.68, w / 2, -h * 0.55); c.lineTo(w / 2, 0); c.closePath(); c.fill();
      c.fillStyle = '#1d6fd8'; c.fillRect(-w * 0.22, -h, w * 0.44, h * 0.07);
      c.fillStyle = 'rgba(230,250,255,.9)'; c.beginPath(); c.arc(0, -h * 0.8, w * 0.17, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.fillRect(-w / 2, -h * 0.42, w, h * 0.16);
      c.fillStyle = '#1d6fd8'; c.font = `${h * 0.11}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ラムネ', 0, -h * 0.34);
    } else {
      rr(c, -w / 2, -h, w, h, 6); c.fillStyle = p.col; c.fill();
      const sh = c.createLinearGradient(-w / 2, 0, w / 2, 0);
      sh.addColorStop(0, 'rgba(255,255,255,.18)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.25)');
      c.fillStyle = sh; c.fill();
      rr(c, -w * 0.38, -h * 0.82, w * 0.76, h * 0.56, 5); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
      emoji(c, p.icon, 0, -h * 0.54, Math.min(w * 0.6, h * 0.48));
      c.fillStyle = 'rgba(255,255,255,.85)'; c.font = `bold ${Math.max(11, h * 0.12)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(p.name.length > 5 ? p.name.slice(0, 5) : p.name, 0, -h * 0.13);
      if (p.rank === '特賞') {
        c.fillStyle = '#ffd34d'; rr(c, -w / 2 - 6, -h - 22, 64, 26, 6); c.fill();
        c.fillStyle = '#5a0a06'; c.font = 'bold 18px sans-serif'; c.fillText('特賞', -w / 2 + 26, -h - 9);
      }
    }
    // 後ろに傾くほど暗く
    if (p.tilt > 0.02) { c.globalAlpha *= Math.min(0.5, p.tilt); c.fillStyle = '#000'; c.fillRect(-w / 2, -h, w, h); }
    c.restore();
  }

  drawGun(c) {
    const m = this.muzzle();
    c.save(); c.translate(m.pv.x, m.pv.y); c.rotate(m.a);
    const back = -this.recoil * 26;
    // 銃床
    c.fillStyle = '#8a5a30';
    c.beginPath(); c.moveTo(back - 40, -34); c.lineTo(back + 170, -22); c.lineTo(back + 170, 22); c.lineTo(back - 40, 44); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,220,170,.25)'; c.fillRect(back - 30, -30, 190, 8);
    // 銃身
    c.fillStyle = '#2a2a30'; c.fillRect(back + 160, -13, 175, 26);
    c.fillStyle = '#4a4a55'; c.fillRect(back + 160, -13, 175, 7);
    // 先のコルク
    if (this.reload <= 0 && this.shots > 0) { c.fillStyle = '#c99a64'; c.fillRect(back + 333, -11, 12, 22); }
    c.restore();
  }
}
