// 輪投げ：引っぱって離すと輪が飛ぶ。棒に輪が入れば、その棒の景品がもらえる。
// 奥の棒ほど良い景品。投げるたびに風が変わるので、旗を見て少しずらしてねらう。ふちに当たると跳ねて、隣の棒に入ることもある。
import { VW, VH, TAU, clamp, lerp, rand, pick, rr, text, emoji, FONT_BRUSH, easeOutCubic } from './engine.js';

const PEGS = [
  { x: -0.75, d: 0.2, pts: 10, name: 'キャラメル', icon: '🍬', rank: '3等' },
  { x: -0.25, d: 0.2, pts: 10, name: '光る指輪', icon: '💍', rank: '3等' },
  { x: 0.25, d: 0.2, pts: 10, name: '風鈴', icon: '🎐', rank: '3等' },
  { x: 0.75, d: 0.2, pts: 10, name: 'ラムネ', icon: '🥤', rank: '3等' },
  { x: -0.6, d: 0.46, pts: 20, name: 'ヨーヨー', icon: '🪀', rank: '2等' },
  { x: 0, d: 0.46, pts: 30, name: '水鉄砲', icon: '🔫', rank: '2等' },
  { x: 0.6, d: 0.46, pts: 20, name: 'こいのぼり', icon: '🎏', rank: '2等' },
  { x: -0.7, d: 0.7, pts: 50, name: 'ラジコンカー', icon: '🏎️', rank: '1等' },
  { x: 0, d: 0.7, pts: 30, name: '花火セット', icon: '🎆', rank: '2等' },
  { x: 0.7, d: 0.7, pts: 50, name: 'ロボット', icon: '🤖', rank: '1等' },
  { x: -0.5, d: 0.93, pts: 60, name: 'おもちゃのギター', icon: '🎸', rank: '1等' },
  { x: 0, d: 0.93, pts: 100, name: 'パンダのぬいぐるみ', icon: '🐼', rank: '特賞' },
  { x: 0.5, d: 0.93, pts: 60, name: 'ロケット', icon: '🚀', rank: '1等' },
];
const RINGS = 8;
const RING_COLORS = ['#ff4a3a', '#ffcf2a', '#2f8cff', '#ff7ac0', '#43c46a'];

// 奥行き d（0=手前, 1=奥）→ 画面
const Y = (d) => (d >= 0 ? 655 - 400 * Math.pow(Math.min(d, 1.2), 0.85) : 655 - d * 300);
const S = (d) => 1.08 - 0.52 * clamp(d, -0.3, 1.2);
const X = (x, d) => VW / 2 + x * 470 * S(d);

export default {
  id: 'wanage', title: '輪投げ',
  how: ['画面を押したまま手前に引いて、離すと輪が飛ぶ。', '引く向きで左右、引く長さで遠さが決まる。', '棒に輪が入ったら、その景品がもらえる。奥ほど良い景品！',
    '投げるたびに風が変わる。上の旗を見て、少しずらしてねらおう。'],
  controls: { touch: '指で押したまま手前に引いて、離して投げる', mouse: 'クリックしたまま手前に引いて、離して投げる' },
  top: { name: 'パンダのぬいぐるみ', icon: '🐼' },
  consolation: { name: 'ラムネ菓子', icon: '🍭', rank: '参加賞' },
  create(g) { return new Wanage(g); },
};

class Wanage {
  constructor(g) {
    this.g = g;
    this.pegs = PEGS.map((p) => ({ ...p, taken: false, wob: 0 }));
    this.rings = RINGS;
    this.flying = null;
    this.landed = [];
    this.pull = null;
    this.hits = 0;
    this.newWind();
    this.nextColor = pick(RING_COLORS);
    g.info(`のこり ${this.rings} 本`);
  }

  newWind() { this.wind = rand(-0.16, 0.16); if (Math.abs(this.wind) < 0.03) this.wind = 0; }

  aimFrom(pull) {
    const dx = pull.x - pull.x0, dy = pull.y - pull.y0;
    const len = Math.hypot(dx, dy);
    const pw = clamp(len / 300, 0, 1.12);
    // 手前に引くほど遠くへ、左右は引いた向きの反対へ
    const x = clamp(-dx / 260, -1.15, 1.15);
    return { x, d: lerp(-0.05, 1.08, pw), len };
  }

  down(p) {
    if (this.flying || this.rings <= 0 || this.pull) return;
    this.pull = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y };
    this.g.sfx.tap();
  }
  move(p) {
    if (this.pull && p.id === this.pull.id) {
      const prev = this.aimFrom(this.pull).len;
      this.pull.x = p.x; this.pull.y = p.y;
      const len = this.aimFrom(this.pull).len;
      if (Math.floor(len / 40) !== Math.floor(prev / 40)) this.g.sfx.stretch(clamp(len / 340, 0, 1));
    }
  }
  up(p) {
    if (!this.pull || p.id !== this.pull.id) return;
    const a = this.aimFrom(this.pull);
    this.pull = null;
    if (a.len < 30) return;
    this.throw(a);
  }

  throw(a) {
    const g = this.g;
    this.rings--;
    g.info(`のこり ${this.rings} 本`);
    const jitter = rand(-0.025, 0.025);
    this.flying = { x0: 0, d0: -0.28, x1: a.x + this.wind + jitter, d1: a.d + rand(-0.02, 0.02), t: 0, dur: 0.55 + a.d * 0.35,
      H: 0.45 + a.d * 0.5, spin: rand(8, 12), col: this.nextColor, bounces: 0 };
    this.nextColor = pick(RING_COLORS);
    this.newWind();   // 次の1投の風
    g.sfx.whoosh();
  }

  land(f) {
    const g = this.g;
    let best = null, bd = 9;
    for (const p of this.pegs) {
      const dist = Math.hypot(f.x1 - p.x, (f.d1 - p.d) * 1.7);
      if (dist < bd) { bd = dist; best = p; }
    }
    if (best && bd < 0.085) {
      // 入った！
      best.wob = 1;
      this.landed.push({ x: best.x, d: best.d, col: f.col, peg: best, t: 0 });
      const P = { x: X(best.x, best.d), y: Y(best.d) };
      if (best.taken) {
        g.add(5, P.x, P.y - 120 * S(best.d), { label: '入った！ +5' });
        g.sfx.good(0);
      } else {
        best.taken = true;
        this.hits++;
        g.add(best.pts, P.x, P.y - 150 * S(best.d), { label: `${best.name} ゲット！`, color: best.rank === '特賞' ? '#ffd34d' : '#fff' });
        g.win.push({ name: best.name, icon: best.icon, rank: best.rank });
        g.sfx.good(Math.min(this.hits + 1, 7));
        g.fx.stars(P.x, P.y - 60 * S(best.d), 12);
        g.fx.ring(P.x, P.y - 20 * S(best.d), f.col, 10, 120 * S(best.d) + 30, 0.5, 6);
        if (best.rank === '特賞') { g.fx.confetti(180); g.fx.flash('#fff3c0', 0.6); g.sfx.fanfare(true); g.freeze(0.15); }
        else if (best.rank === '1等') { g.fx.confetti(70); }
      }
      g.sfx.thud(0.6);
      g.fx.shake(5);
      return;
    }
    if (best && bd < 0.17 && f.bounces < 2) {
      // ふちに当たって跳ねる：棒から離れる向きへ転がる
      best.wob = 0.7;
      const ang = Math.atan2((f.d1 - best.d) * 1.7, f.x1 - best.x) + rand(-0.9, 0.9);
      const P = { x: X(f.x1, f.d1), y: Y(f.d1) };
      g.sfx.thud(0.5);
      g.fx.pop(P.x, P.y - 80 * S(f.d1), 'カラン！', { color: '#ffe0a0', size: 34 });
      g.fx.burst(P.x, P.y - 30 * S(f.d1), { n: 8, colors: ['#ffe9b0', '#fff'], speed: [80, 200], size: [3, 5], life: [0.3, 0.5], g: 600 });
      const dist = rand(0.1, 0.22);
      this.flying = { ...f, x0: f.x1, d0: f.d1, x1: f.x1 + Math.cos(ang) * dist, d1: f.d1 + Math.sin(ang) * dist / 1.7, t: 0, dur: 0.38, H: 0.12, bounces: f.bounces + 1, h0: 0.05 };
      return;
    }
    // 床に落ちた
    this.landed.push({ x: f.x1, d: f.d1, col: f.col, t: 0, flat: true, rot: rand(-0.2, 0.2) });
    const P = { x: X(f.x1, f.d1), y: Y(f.d1) };
    g.sfx.thud(0.35);
    g.fx.burst(P.x, P.y, { n: 8, colors: ['#c9a27a', '#e8d4b8'], speed: [40, 140], size: [3, 6], life: [0.3, 0.6], g: 300 });
    if (bd < 0.25) g.fx.pop(P.x, P.y - 60, 'おしい！', { color: '#ffd0a0', size: 34 });
  }

  update(dt, playing) {
    const g = this.g;
    for (const p of this.pegs) p.wob = Math.max(0, p.wob - dt * 1.6);
    for (const l of this.landed) l.t += dt;
    const f = this.flying;
    if (f) {
      f.t += dt / f.dur;
      if (f.t >= 1) { this.flying = null; this.land(f); }
    }
    if (playing && this.rings <= 0 && !this.flying && !this.pull) {
      this.endT = (this.endT || 0) + dt;
      if (this.endT > 0.9) g.finish(0.3);
    }
    if (playing && this.pegs.every((p) => p.taken)) g.finish(1);
  }

  result() {
    return { line: this.hits ? `${this.hits}本 入った！` : 'ざんねん…また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    // 奥の壁と幕
    const wall = c.createLinearGradient(0, g.T, 0, 260);
    wall.addColorStop(0, '#1a0f1e'); wall.addColorStop(1, '#3a1e22');
    c.fillStyle = wall; c.fillRect(g.L, g.T, g.R - g.L, 262 - g.T);
    const sw = 56;
    for (let x = Math.floor(g.L / sw) * sw, i = 0; x < g.R; x += sw, i++) {
      c.fillStyle = (Math.round(x / sw) & 1) ? '#2c5fb0' : '#f0ebe0';
      c.beginPath(); c.moveTo(x, 70); c.lineTo(x + sw, 70); c.lineTo(x + sw, 255); c.quadraticCurveTo(x + sw / 2, 262, x, 255); c.fill();
    }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(g.L, 70, g.R - g.L, 10);
    // 看板
    rr(c, VW / 2 - 140, 10, 280, 56, 10); c.fillStyle = '#1f4f9e'; c.fill();
    text(c, '輪 投 げ', VW / 2, 39, { size: 40, font: FONT_BRUSH, color: '#fff', stroke: '#0a1a40' });
    // 電球
    for (let i = 0; i < 10; i++) {
      const x = 60 + i * 129, y = 84;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3;
      const gr = c.createRadialGradient(x, y, 0, x, y, 80); gr.addColorStop(0, '#ffd08a'); gr.addColorStop(1, 'rgba(255,160,60,0)');
      c.fillStyle = gr; c.fillRect(x - 80, y - 80, 160, 160);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill();
    }
    // 床（遠近の板）
    const top = Y(1.08), bot = g.B;
    const fl = c.createLinearGradient(0, top, 0, bot);
    fl.addColorStop(0, '#4a3020'); fl.addColorStop(1, '#a3744a');
    c.fillStyle = fl;
    c.beginPath(); c.moveTo(X(-1.4, 1.08), top); c.lineTo(X(1.4, 1.08), top); c.lineTo(g.R + 200, bot); c.lineTo(g.L - 200, bot); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(40,20,10,.35)'; c.lineWidth = 2;
    for (let i = -7; i <= 7; i++) { c.beginPath(); c.moveTo(X(i * 0.2, 1.08), top); c.lineTo(X(i * 0.2 * 1.0, -0.3), Y(-0.3)); c.stroke(); }
    for (const d of [0.1, 0.33, 0.58, 0.82]) { c.globalAlpha = 0.25; c.beginPath(); c.moveTo(X(-1.4, d), Y(d)); c.lineTo(X(1.4, d), Y(d)); c.stroke(); c.globalAlpha = 1; }
    // 点数の帯
    // 奥から順に：棒・景品・入った輪
    const items = [];
    for (const p of this.pegs) items.push({ d: p.d, f: () => this.drawPeg(c, p) });
    for (const l of this.landed) if (l.flat) items.push({ d: l.d + 0.001, f: () => this.drawRingFlat(c, l) });
    items.sort((a, b) => b.d - a.d).forEach((it) => it.f());
    // 風の旗
    this.drawWind(c);
    // 飛んでいる輪
    const f = this.flying;
    if (f) {
      const t = f.t, e = t;
      const x = lerp(f.x0, f.x1, e), d = lerp(f.d0, f.d1, e);
      const h = (f.h0 || 0) * (1 - t) + 4 * f.H * t * (1 - t);
      const s = S(d), sx = X(x, d), sy = Y(d) - h * 420 * s;
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(sx, Y(d), 44 * s, 14 * s, 0, 0, TAU); c.fill();
      this.ringShape(c, sx, sy, 48 * s, 0.32 + 0.25 * Math.abs(Math.sin(g.t * f.spin)), Math.sin(g.t * 5) * 0.4, f.col);
    }
    // ねらい
    if (this.pull) {
      const a = this.aimFrom(this.pull);
      if (a.len >= 30) {
        c.setLineDash([8, 12]); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4;
        c.beginPath();
        for (let i = 0; i <= 20; i++) {
          const t = i / 20, x = lerp(0, a.x, t), d = lerp(-0.28, a.d, t), h = 4 * (0.45 + a.d * 0.5) * t * (1 - t);
          const px = X(x, d), py = Y(d) - h * 420 * S(d);
          if (i) c.lineTo(px, py); else c.moveTo(px, py);
        }
        c.stroke(); c.setLineDash([]);
        const s = S(a.d), px = X(a.x, a.d), py = Y(a.d);
        c.strokeStyle = '#ffe14d'; c.lineWidth = 4; c.beginPath(); c.ellipse(px, py, 46 * s, 15 * s, 0, 0, TAU); c.stroke();
        if (this.wind) {
          const wx = X(a.x + this.wind, a.d);
          c.strokeStyle = 'rgba(160,220,255,.8)'; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(px, py); c.lineTo(wx, py); c.stroke(); c.setLineDash([]);
        }
      }
      // 引っぱっている手元
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(this.pull.x0, this.pull.y0); c.lineTo(this.pull.x, this.pull.y); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.arc(this.pull.x0, this.pull.y0, 10, 0, TAU); c.fill();
    }
    // 手元の輪の束
    for (let i = 0; i < this.rings - (this.flying ? 0 : 0); i++) {
      const col = i === this.rings - 1 ? this.nextColor : RING_COLORS[i % RING_COLORS.length];
      this.ringShape(c, 120 + i * 14, 670 - i * 3, 40, 0.3, 0, col);
    }
  }

  drawPeg(c, p) {
    const s = S(p.d), x = X(p.x, p.d), y = Y(p.d);
    const w = Math.sin(this.g.t * 30) * p.wob * 0.08;
    // 台
    c.fillStyle = '#5a3a22'; rr(c, x - 34 * s, y - 10 * s, 68 * s, 20 * s, 4 * s); c.fill();
    c.fillStyle = '#7a5232'; rr(c, x - 34 * s, y - 10 * s, 68 * s, 7 * s, 3 * s); c.fill();
    // 景品（棒の後ろ）
    if (!p.taken) {
      c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x, y - 34 * s, 40 * s, 10 * s, 0, 0, TAU); c.fill();
      emoji(c, p.icon, x, y - 86 * s, 92 * s);
      if (p.rank === '特賞') {
        const a = 0.5 + 0.5 * Math.sin(this.g.t * 4);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25 + a * 0.2;
        const gr = c.createRadialGradient(x, y - 80 * s, 0, x, y - 80 * s, 90 * s); gr.addColorStop(0, '#ffe680'); gr.addColorStop(1, 'rgba(255,200,60,0)');
        c.fillStyle = gr; c.fillRect(x - 90 * s, y - 170 * s, 180 * s, 180 * s);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      }
    }
    // 棒
    c.save(); c.translate(x, y); c.rotate(w);
    const pg = c.createLinearGradient(-6 * s, 0, 6 * s, 0); pg.addColorStop(0, '#e0b070'); pg.addColorStop(1, '#9a6a36');
    c.fillStyle = pg; c.fillRect(-6 * s, -110 * s, 12 * s, 110 * s);
    c.fillStyle = '#c4352a'; c.beginPath(); c.arc(0, -112 * s, 8 * s, 0, TAU); c.fill();
    c.restore();
    // 点数札
    rr(c, x - 24 * s, y + 12 * s, 48 * s, 24 * s, 5 * s); c.fillStyle = p.taken ? 'rgba(255,255,255,.3)' : '#fff8e6'; c.fill();
    c.fillStyle = p.rank === '特賞' ? '#c21d16' : '#2a160c'; c.font = `bold ${17 * s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(`${p.pts}点`, x, y + 25 * s);
    // 入った輪（棒の手前）
    for (const l of this.landed) {
      if (l.peg !== p) continue;
      const k = easeOutCubic(Math.min(1, l.t / 0.5));
      const yy = y - lerp(110, 6, k) * s + Math.sin(l.t * 30) * Math.max(0, 1 - l.t * 2) * 6 * s;
      this.ringShape(c, x, yy, 46 * s, 0.32, Math.sin(l.t * 24) * Math.max(0, 0.5 - l.t), l.col);
    }
  }

  drawRingFlat(c, l) {
    const s = S(l.d);
    this.ringShape(c, X(l.x, l.d), Y(l.d), 46 * s, 0.32, l.rot, l.col, 0.85);
  }

  ringShape(c, x, y, r, squash, rot, col, alpha = 1) {
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(rot); c.scale(1, squash);
    c.lineWidth = r * 0.28; c.strokeStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(0, r * 0.12, r, 0, TAU); c.stroke();
    c.strokeStyle = col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.lineWidth = r * 0.08; c.strokeStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(0, -r * 0.04, r * 0.98, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
    c.restore();
  }

  drawWind(c) {
    const x = VW - 150, y = 150, w = this.wind;
    c.fillStyle = 'rgba(10,6,20,.55)'; rr(c, x - 90, y - 46, 180, 92, 14); c.fill();
    text(c, '風', x - 58, y, { size: 30, font: FONT_BRUSH, stroke: null });
    c.fillStyle = '#ddd'; c.fillRect(x - 30, y - 34, 4, 70);
    const len = 20 + Math.abs(w) * 400, dir = Math.sign(w) || 0;
    if (!dir) { text(c, 'なし', x + 30, y, { size: 26, stroke: null, color: '#cfe8ff' }); return; }
    const t = this.g.t;
    c.fillStyle = '#ff5a5a';
    c.beginPath(); c.moveTo(x - 26, y - 32);
    for (let i = 0; i <= 8; i++) { const u = i / 8; c.lineTo(x - 26 + dir * len * u, y - 32 + 6 * u + Math.sin(t * 9 - u * 5) * 5 * u); }
    for (let i = 8; i >= 0; i--) { const u = i / 8; c.lineTo(x - 26 + dir * len * u, y - 8 - 6 * u + Math.sin(t * 9 - u * 5) * 5 * u); }
    c.closePath(); c.fill();
    text(c, `${dir > 0 ? '→' : '←'}${'・'.repeat(Math.min(3, Math.ceil(Math.abs(w) / 0.055)))}`, x + 20, y + 26, { size: 20, stroke: null, color: '#cfe8ff' });
  }
}
