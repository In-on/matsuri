// 風船割り：ダーツを投げて、板に並んだ風船を割る。ダーツは10本。
// ねらいは呼吸でゆれる。押しているあいだは息を止めてゆれが小さくなるが、息が続かなくなると大きくゆれる。
// 離すと投げる。続けて割ると連続ボーナス。小さく動く金色の風船は高得点！
import { VW, VH, TAU, clamp, lerp, rand, pick, rr, text, FONT_BRUSH } from './engine.js';

const BOARD = { x: 300, y: 110, w: 680, h: 470 };
const DARTS = 10;
const COLORS = ['#ff4a5a', '#ffb020', '#ffe14d', '#43c46a', '#2f8cff', '#9a5cff', '#ff7ac0'];

export default {
  id: 'fusen', title: '風船割り',
  how: ['ねらいは呼吸でゆれる。押しているあいだは息を止めて、ゆれが小さくなる。', '離すとダーツを投げる。息が続かなくなると大きくゆれるので、手早く！',
    '続けて割ると連続ボーナス。同じ色を続けて割るとさらにボーナス！', '小さく動く金色の風船は 50 点。ダーツは 10 本。'],
  controls: { touch: '指でなぞってねらう（押しているあいだ息を止める）。指を離して投げる', mouse: 'マウスでねらい、押して息を止める。離して投げる' },
  ranks: [
    { min: 260, rank: '特賞', name: 'うさぎの大きなぬいぐるみ', icon: '🐰' },
    { min: 190, rank: '1等', name: '恐竜のフィギュア', icon: '🦖' },
    { min: 120, rank: '2等', name: '水鉄砲', icon: '🔫' },
    { min: 60, rank: '3等', name: '風鈴', icon: '🎐' },
    { min: 0, rank: '参加賞', name: '風船', icon: '🎈' },
  ],
  create(g) { return new Fusen(g); },
};

class Fusen {
  constructor(g) {
    this.g = g;
    this.balloons = [];
    this.fill();
    this.darts = DARTS;
    this.aim = { x: VW / 2, y: 340 };
    this.breath = 1;
    this.holding = null;
    this.flying = [];
    this.stuck = [];
    this.chain = 0;
    this.lastColor = null;
    this.slide = 0;
    g.info(`ダーツ ${this.darts} 本`);
  }

  fill() {
    this.balloons = [];
    const cols = 8, rows = 5;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      this.balloons.push({ bx: BOARD.x + 50 + c * 83 + (r % 2) * 40, by: BOARD.y + 60 + r * 88, r: 34, col: pick(COLORS), ph: rand(0, TAU), alive: true });
    }
    for (let i = 0; i < 2; i++) {
      const b = pick(this.balloons.filter((o) => !o.gold));
      b.gold = true; b.r = 26; b.col = '#ffd34d'; b.orbit = rand(26, 36); b.os = rand(1.4, 2.2) * (Math.random() < 0.5 ? 1 : -1);
    }
  }

  pos(b) {
    const t = this.g.t;
    let x = b.bx + Math.sin(t * 1.2 + b.ph) * 4 + this.slideX(), y = b.by + Math.sin(t * 1.7 + b.ph) * 5;
    if (b.gold) { x += Math.cos(t * b.os + b.ph) * b.orbit; y += Math.sin(t * b.os + b.ph) * b.orbit * 0.6; }
    return { x, y };
  }

  slideX() { return Math.sin(this.slide) * (this.darts <= 5 ? 60 : 0); }

  sway() {
    const t = this.g.t;
    const steady = this.holding ? (this.breath > 0 ? 0.18 : 1.6) : 1;
    const A = 26 * steady;
    return { x: (Math.sin(t * 1.1) * 0.7 + Math.sin(t * 2.3 + 1) * 0.3) * A, y: (Math.sin(t * 1.6 + 2) * 0.7 + Math.cos(t * 2.9) * 0.3) * A };
  }

  get target() { const s = this.sway(); return { x: this.aim.x + s.x, y: this.aim.y + s.y }; }

  down(p) {
    if (this.darts <= 0 || this.holding) return;
    this.holding = { id: p.id, lx: p.x, ly: p.y, touch: p.touch };
    if (!p.touch) { this.aim.x = p.x; this.aim.y = p.y; }
    this.g.sfx.tap();
  }
  move(p) {
    if (!p.touch) { this.aim.x = clamp(p.x, 120, VW - 120); this.aim.y = clamp(p.y, 80, 640); return; }
    if (this.holding && p.id === this.holding.id) {
      this.aim.x = clamp(this.aim.x + (p.x - this.holding.lx) * 1.1, 120, VW - 120);
      this.aim.y = clamp(this.aim.y + (p.y - this.holding.ly) * 1.1, 80, 640);
      this.holding.lx = p.x; this.holding.ly = p.y;
    }
  }
  up(p) {
    if (!this.holding || p.id !== this.holding.id) return;
    this.holding = null;
    this.throwDart();
  }

  throwDart() {
    if (this.darts <= 0) return;
    this.darts--;
    const t = this.target;
    this.flying.push({ x: t.x, y: t.y, t: 0, x0: VW / 2 + 120, y0: VH + 40 });
    this.g.sfx.whoosh(0.9);
    this.g.info(`ダーツ ${this.darts} 本`);
  }

  land(d) {
    const g = this.g;
    for (const b of this.balloons) {
      if (!b.alive) continue;
      const p = this.pos(b);
      if (Math.hypot(p.x - d.x, (p.y - d.y) * 0.9) < b.r + 4) { this.pop(b, p); return; }
    }
    // 板に刺さった
    this.stuck.push({ x: d.x - this.slideX(), y: d.y, a: rand(-0.2, 0.2) });
    g.sfx.thud(0.4);
    this.chain = 0;
    g.fx.burst(d.x, d.y, { n: 6, colors: ['#c9a27a', '#e8d4b8'], speed: [40, 120], size: [2, 4], life: [0.2, 0.4], g: 500 });
  }

  pop(b, p) {
    const g = this.g;
    b.alive = false;
    this.chain++;
    const same = this.lastColor === b.col && !b.gold;
    this.lastColor = b.col;
    const base = b.gold ? 50 : 10;
    const bonus = (this.chain - 1) * 5 + (same ? 10 : 0);
    g.add(base + bonus, p.x, p.y - 40, { label: `${b.gold ? '金！' : ''}+${base + bonus}${this.chain > 1 ? ` ${this.chain}連続` : ''}${same ? ' 同じ色！' : ''}`, color: b.gold ? '#ffd34d' : '#fff' });
    g.sfx.balloon();
    g.sfx.good(Math.min(this.chain + 1, 8));
    g.fx.burst(p.x, p.y, { n: 16, colors: [b.col], speed: [200, 520], size: [6, 12], life: [0.4, 0.9], g: 900, shape: 'shard' });
    g.fx.burst(p.x, p.y, { n: 18, colors: ['#ffffff', b.col], speed: [100, 300], size: [5, 9], life: [0.6, 1.2], g: 300, shape: 'rect' });
    g.fx.ring(p.x, p.y, '#ffffff', 10, 90, 0.3, 6);
    g.fx.shake(b.gold ? 10 : 5);
    if (b.gold) { g.fx.stars(p.x, p.y, 14); g.fx.flash('#fff3c0', 0.35); g.sfx.sparkle(); }
    g.freeze(0.04);
    if (this.balloons.every((o) => !o.alive)) { g.add(100, VW / 2, 300, { label: '全部割った！ +100', color: '#ffd34d' }); g.fx.confetti(150); this.fill(); }
  }

  update(dt, playing) {
    const g = this.g;
    if (this.darts <= 5) this.slide += dt * 0.9;
    if (this.holding) this.breath = Math.max(0, this.breath - dt / 2.4);
    else this.breath = Math.min(1, this.breath + dt / 1.6);
    if (this.holding && this.breath <= 0 && Math.random() < dt * 2) g.fx.pop(this.aim.x, this.aim.y - 70, 'くるしい…', { color: '#ffb0a0', size: 26, life: 0.6 });
    for (const d of this.flying) { d.t += dt / 0.24; if (d.t >= 1 && !d.done) { d.done = true; this.land(d); } }
    this.flying = this.flying.filter((d) => !d.done);
    if (playing && this.darts <= 0 && !this.flying.length) { this.endT = (this.endT || 0) + dt; if (this.endT > 0.8) g.finish(0.2); }
  }

  result() { return { line: `${this.balloons.filter((b) => !b.alive).length} 個 割った！` }; }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    const bg = c.createLinearGradient(0, g.T, 0, g.B);
    bg.addColorStop(0, '#2a1030'); bg.addColorStop(1, '#14081a');
    c.fillStyle = bg; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    // 屋台の幕
    const sw = 60;
    for (let x = Math.floor(g.L / sw) * sw; x < g.R; x += sw) { c.fillStyle = (Math.round(x / sw) & 1) ? '#f0ebe0' : '#9a3ac0'; c.fillRect(x, g.T, sw, 70 - g.T); }
    rr(c, VW / 2 - 150, 12, 300, 58, 12); c.fillStyle = '#9a3ac0'; c.fill();
    text(c, '風船割り', VW / 2, 42, { size: 40, font: FONT_BRUSH, color: '#fff', stroke: '#3a0a50' });
    // 板
    const sx = this.slideX();
    c.save(); c.translate(sx, 0);
    rr(c, BOARD.x - 20, BOARD.y - 20, BOARD.w + 40, BOARD.h + 40, 16); c.fillStyle = '#6a4024'; c.fill();
    const wg = c.createLinearGradient(BOARD.x, 0, BOARD.x + BOARD.w, 0);
    wg.addColorStop(0, '#c89a62'); wg.addColorStop(0.5, '#ddb07a'); wg.addColorStop(1, '#c08e58');
    c.fillStyle = wg; c.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
    c.strokeStyle = 'rgba(90,50,20,.2)'; c.lineWidth = 2;
    for (let y = BOARD.y + 12; y < BOARD.y + BOARD.h; y += 26) { c.beginPath(); c.moveTo(BOARD.x, y); c.bezierCurveTo(BOARD.x + 200, y + 6, BOARD.x + 450, y - 6, BOARD.x + BOARD.w, y + 3); c.stroke(); }
    // 刺さったダーツ
    for (const s of this.stuck) this.drawDart(c, s.x, s.y, 1, s.a);
    c.restore();
    // 風船
    for (const b of this.balloons) if (b.alive) this.drawBalloon(c, b);
    // 飛んでいるダーツ
    for (const d of this.flying) {
      const t = d.t, x = lerp(d.x0, d.x, t), y = lerp(d.y0, d.y, t) - Math.sin(t * Math.PI) * 60;
      this.drawDart(c, x, y, lerp(2.4, 1, t), -0.3 * (1 - t));
    }
    // 照準
    if (g.playing || g.host.state === 'count') {
      const t = this.target, h = !!this.holding;
      c.strokeStyle = h ? (this.breath > 0 ? '#7ee08a' : '#ff6b5a') : '#fff'; c.lineWidth = 3;
      c.beginPath(); c.arc(t.x, t.y, 20, 0, TAU); c.stroke();
      c.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(t.x + dx * 10, t.y + dy * 10); c.lineTo(t.x + dx * 30, t.y + dy * 30); } c.stroke();
      // 息のゲージ
      rr(c, 60, 600, 220, 24, 12); c.fillStyle = 'rgba(10,6,20,.6)'; c.fill();
      rr(c, 60, 600, Math.max(24, 220 * this.breath), 24, 12); c.fillStyle = this.breath > 0.3 ? '#7ee08a' : '#ff6b5a'; c.fill();
      text(c, h ? '息を止めている…' : '息', 170, 580, { size: 22 });
    }
    // 手元のダーツ
    for (let i = 0; i < this.darts; i++) this.drawDart(c, VW - 80 - i * 26, 660, 1.4, -0.5);
  }

  drawBalloon(c, b) {
    const p = this.pos(b), r = b.r;
    // ひも
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(p.x, p.y + r * 1.15); c.quadraticCurveTo(p.x + 6, p.y + r * 1.5, p.x, p.y + r * 1.9); c.stroke();
    const gr = c.createRadialGradient(p.x - r * 0.35, p.y - r * 0.45, r * 0.1, p.x, p.y, r * 1.2);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, b.col); gr.addColorStop(1, darken(b.col));
    c.fillStyle = gr;
    c.beginPath(); c.ellipse(p.x, p.y, r, r * 1.15, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(p.x - 5, p.y + r * 1.2); c.lineTo(p.x + 5, p.y + r * 1.2); c.lineTo(p.x, p.y + r * 1.08); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(p.x - r * 0.38, p.y - r * 0.45, r * 0.2, r * 0.3, -0.5, 0, TAU); c.fill();
    if (b.gold) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 + 0.2 * Math.sin(this.g.t * 6);
      const gg = c.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 2.2); gg.addColorStop(0, '#fff2a0'); gg.addColorStop(1, 'rgba(255,200,40,0)');
      c.fillStyle = gg; c.fillRect(p.x - r * 2.2, p.y - r * 2.2, r * 4.4, r * 4.4);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      text(c, '50', p.x, p.y + 2, { size: 20, color: '#7a4a00', stroke: null });
    }
  }

  drawDart(c, x, y, s, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    c.fillStyle = '#555'; c.fillRect(-1.5, 0, 3, 10);
    c.fillStyle = '#d0302a'; c.fillRect(-3, 10, 6, 22);
    c.fillStyle = '#ffe14d';
    c.beginPath(); c.moveTo(0, 28); c.lineTo(-10, 44); c.lineTo(0, 40); c.lineTo(10, 44); c.closePath(); c.fill();
    c.restore();
  }
}

function darken(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${((n >> 16) & 255) * 0.55 | 0},${((n >> 8) & 255) * 0.5 | 0},${(n & 255) * 0.6 | 0})`;
}
