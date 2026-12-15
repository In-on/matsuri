// スマートボール：ばねを引いて玉を打ち出し、くぎの間を転がって穴に入れば得点。
// 強さしだいで玉の通り道が変わる。真ん中の「ラッキー」穴に入ると玉が3個ふえる。玉は15個。
import { VW, VH, TAU, clamp, lerp, rand, rr, text, FONT_BRUSH } from './engine.js';

const BR = 11;                       // 玉の半径
const ARC = { x: 607, y: 300, r: 287 };
const LEFT = 320, SEP = 850, RIGHT = 895, BOTTOM = 700;
const LANE_X = 872, PLUNGER_Y = 672;
const G = 760;
const BALLS = 15;
const HOLES = [
  { x: 607, y: 250, v: 10, lucky: true },
  { x: 460, y: 330, v: 5 }, { x: 754, y: 330, v: 5 },
  { x: 390, y: 450, v: 3 }, { x: 607, y: 430, v: 5 }, { x: 815, y: 470, v: 3 },
  { x: 500, y: 540, v: 2 }, { x: 714, y: 540, v: 2 },
  { x: 380, y: 610, v: 1 }, { x: 607, y: 600, v: 3 }, { x: 815, y: 610, v: 1 },
];
const HR = 21;

function buildPins() {
  const pins = [];
  for (let row = 0; row < 10; row++) {
    const y = 210 + row * 44;
    const off = row % 2 ? 24 : 0;
    for (let x = LEFT + 26 + off; x < SEP - 14; x += 48) {
      if (Math.hypot(x - ARC.x, y - ARC.y) > ARC.r - 34 && y < ARC.y) continue;
      if (HOLES.some((h) => Math.hypot(h.x - x, h.y - y) < 40)) continue;
      pins.push({ x, y, hit: 0 });
    }
  }
  // 穴の上に、玉を受ける「ハの字」のくぎ
  const guards = [];
  for (const h of HOLES) for (const a of [-0.8, 0.8]) guards.push({ x: h.x + Math.sin(a) * 31, y: h.y - Math.cos(a) * 31, hit: 0 });
  // くぎどうしが近すぎると玉がはさまるので、近いものは間引く
  return [...pins.filter((p) => !guards.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 40)), ...guards];
}

const SEGS = [
  [LEFT, ARC.y, LEFT, BOTTOM], [SEP, 196, SEP, BOTTOM], [RIGHT, ARC.y, RIGHT, BOTTOM],
  [LEFT, 640, 560, BOTTOM - 2], [SEP, 640, 660, BOTTOM - 2],
];

export default {
  id: 'smartball', title: 'スマートボール',
  how: ['押しているあいだ、ばねが縮む。離すと玉が飛び出す。', '強さで玉の通り道が変わる。くぎに当たって転がり、穴に入れば得点！',
    '真ん中上の「ラッキー」穴に入ると、玉が3個ふえる。', '玉は15個。何度でも、ちょうどいい強さを探そう。'],
  controls: { touch: '画面を押して強さをためて、離して打つ', mouse: 'クリック（またはスペース）を押してためて、離して打つ' },
  ranks: [
    { min: 320, rank: '特賞', name: 'ビー玉の宝箱', icon: '💎' },
    { min: 230, rank: '1等', name: 'けん玉', icon: '🎯' },
    { min: 150, rank: '2等', name: 'ビー玉セット', icon: '🔮' },
    { min: 80, rank: '3等', name: 'おはじき', icon: '🔵' },
    { min: 0, rank: '参加賞', name: 'ラムネ菓子', icon: '🍭' },
  ],
  create(g) { return new Smartball(g); },
};

class Smartball {
  constructor(g) {
    this.g = g;
    this.pins = buildPins();
    this.holes = HOLES.map((h) => ({ ...h, flash: 0, count: 0 }));
    this.balls = BALLS;
    this.active = [];
    this.charge = 0; this.charging = false;
    this.ready = true;
    this.chase = 0;
    this.info();
  }

  info() { this.g.info(`のこり玉 ${this.balls}`); }

  get laneBall() { return this.active.find((b) => b.lane && b.y >= PLUNGER_Y - 1 && Math.abs(b.vy) < 5); }

  down() { if (this.balls > 0 || this.laneBall) { this.charging = true; this.charge = 0; } }
  up() { this.release(); }
  key(code, down) { if (code === 'Space' || code === 'Enter' || code === 'ArrowDown') { if (down) this.down(); else this.release(); } }

  release() {
    if (!this.charging) return;
    this.charging = false;
    let b = this.laneBall;
    if (!b) {
      if (this.balls <= 0 || this.active.some((x) => x.lane)) return;
      this.balls--; this.info();
      b = { x: LANE_X, y: PLUNGER_Y, vx: 0, vy: 0, lane: true, sink: null };
      this.active.push(b);
    }
    const p = clamp(this.charge, 0.08, 1);
    b.vy = -(780 + p * 1050);
    b.vx = 0;
    this.g.sfx.cork();
    this.g.fx.burst(LANE_X, PLUNGER_Y + 10, { n: 6, colors: ['#ffffff', '#e0e8f0'], speed: [40, 120], size: [3, 5], life: [0.2, 0.4], g: 200 });
    this.charge = 0;
  }

  update(dt, playing) {
    const g = this.g;
    if (this.charging) {
      const prev = this.charge;
      this.charge = Math.min(1, this.charge + dt / 1.1);
      if (Math.floor(this.charge * 6) !== Math.floor(prev * 6)) g.sfx.stretch(this.charge);
    }
    // 打つ前の玉をばねの上に置いておく
    if (playing && !this.active.some((b) => b.lane) && this.balls > 0 && !this.charging) {
      this.balls--; this.info();
      this.active.push({ x: LANE_X, y: PLUNGER_Y, vx: 0, vy: 0, lane: true, sink: null });
    }
    const sub = 4, h = dt / sub;
    for (let s = 0; s < sub; s++) for (const b of this.active) if (!b.sink) this.step(b, h);
    for (const b of this.active) if (b.sink) { b.sink.t += dt; }
    this.active = this.active.filter((b) => !(b.sink && b.sink.t > 0.5) && !b.out);
    for (const p of this.pins) p.hit = Math.max(0, p.hit - dt * 4);
    for (const hl of this.holes) hl.flash = Math.max(0, hl.flash - dt);
    this.chase += dt * (this.holes.some((hl) => hl.flash > 0) ? 18 : 4);
    if (playing && this.balls <= 0 && !this.active.length) g.finish(0.6);
  }

  step(b, h) {
    const g = this.g;
    b.vy += G * h;
    b.x += b.vx * h; b.y += b.vy * h;
    // 発射レーン
    if (b.lane) {
      b.x = LANE_X;
      if (b.y >= PLUNGER_Y) { b.y = PLUNGER_Y; b.vy = 0; }
      if (b.y < ARC.y - Math.sqrt(ARC.r ** 2 - (LANE_X - ARC.x) ** 2) + 30) b.lane = false;
      else return;
    }
    // 上の弧
    if (b.y < ARC.y) {
      const dx = b.x - ARC.x, dy = b.y - ARC.y, d = Math.hypot(dx, dy);
      if (d > ARC.r - BR) {
        const nx = dx / d, ny = dy / d;
        b.x = ARC.x + nx * (ARC.r - BR); b.y = ARC.y + ny * (ARC.r - BR);
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) { b.vx -= 1.25 * vn * nx; b.vy -= 1.25 * vn * ny; }
      }
    }
    // 壁
    for (const [x1, y1, x2, y2] of SEGS) {
      const ex = x2 - x1, ey = y2 - y1, L2 = ex * ex + ey * ey;
      const t = clamp(((b.x - x1) * ex + (b.y - y1) * ey) / L2, 0, 1);
      const px = x1 + ex * t, py = y1 + ey * t;
      const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
      if (d < BR && d > 1e-4) {
        const nx = dx / d, ny = dy / d;
        b.x = px + nx * BR; b.y = py + ny * BR;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; }
      }
    }
    // くぎ
    for (const p of this.pins) {
      const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy, m = BR + 4;
      if (d2 < m * m) {
        const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
        b.x = p.x + nx * m; b.y = p.y + ny * m;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny;
          b.vx += rand(-14, 14);
          if (-vn > 120) { p.hit = 1; if (Math.random() < 0.5) g.sfx.tone(520 + rand(-60, 60), { vol: 0.03, a: 0.006, d: 0.08, lp: 900 }); }
        }
      }
    }
    // 穴
    for (const hl of this.holes) {
      const d = Math.hypot(b.x - hl.x, b.y - hl.y);
      if (d < HR - 6 && Math.hypot(b.vx, b.vy) < 520) { this.sink(b, hl); return; }
      if (d < HR + BR) { // 穴のふちで少し吸い込まれる
        b.vx += (hl.x - b.x) * 2.2 * h * 60 * 0.02; b.vy += (hl.y - b.y) * 2.2 * h * 60 * 0.02;
      }
    }
    if (b.y > BOTTOM + 20) { b.out = true; g.sfx.thud(0.25); }
    // 万一くぎの間で止まったら、台を軽くゆらして転がす
    if (Math.hypot(b.vx, b.vy) < 25) { b.still = (b.still || 0) + h; if (b.still > 0.8) { b.vx += rand(-120, 120); b.vy -= 80; b.still = 0; g.fx.shake(2); } } else b.still = 0;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 1500) { b.vx *= 1500 / sp; b.vy *= 1500 / sp; }
  }

  sink(b, hl) {
    const g = this.g;
    b.sink = { x: hl.x, y: hl.y, t: 0 };
    hl.flash = 1.2; hl.count++;
    const pts = hl.v * 10;
    g.add(pts, hl.x, hl.y - 40, { label: hl.lucky ? 'ラッキー！ +3玉' : `+${pts}`, color: hl.lucky ? '#ffd34d' : '#fff' });
    if (hl.lucky) { this.balls += 3; this.info(); g.fx.confetti(70); g.sfx.fanfare(false); g.fx.flash('#fff3c0', 0.3); }
    g.sfx.good(Math.min(hl.v, 7));
    g.fx.sparks(hl.x, hl.y, hl.lucky ? '#ffd34d' : '#9fe0ff', 16);
    g.fx.ring(hl.x, hl.y, '#fff', 10, 70, 0.4, 5);
    g.fx.shake(hl.v >= 5 ? 6 : 3);
  }

  result() { return { line: `穴に ${this.holes.reduce((n, h) => n + h.count, 0)} 回入った！` }; }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    c.fillStyle = '#1a1220'; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    // 台の枠
    rr(c, LEFT - 46, 0, RIGHT - LEFT + 92, 720, 30); c.fillStyle = '#8a4a1e'; c.fill();
    rr(c, LEFT - 34, 10, RIGHT - LEFT + 68, 700, 24); c.fillStyle = '#5a2e12'; c.fill();
    // 盤面
    c.save();
    c.beginPath(); c.moveTo(LEFT, BOTTOM); c.lineTo(LEFT, ARC.y); c.arc(ARC.x, ARC.y, ARC.r, Math.PI, 0); c.lineTo(RIGHT, BOTTOM); c.closePath(); c.clip();
    const bg = c.createLinearGradient(0, 0, 0, VH);
    bg.addColorStop(0, '#3a86c8'); bg.addColorStop(1, '#1e4f8a');
    c.fillStyle = bg; c.fillRect(LEFT, 0, RIGHT - LEFT, VH);
    // 模様（星）
    c.fillStyle = 'rgba(255,255,255,.06)';
    for (let i = 0; i < 30; i++) { const x = LEFT + ((i * 131) % 540), y = 60 + ((i * 89) % 620); c.beginPath(); c.arc(x, y, 3 + (i % 3), 0, TAU); c.fill(); }
    // 発射レーン
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(SEP, 196, RIGHT - SEP, BOTTOM);
    c.restore();
    // 弧のふち
    c.strokeStyle = '#d8dde4'; c.lineWidth = 5;
    c.beginPath(); c.arc(ARC.x, ARC.y, ARC.r, Math.PI, 0); c.stroke();
    // 壁
    c.lineWidth = 5; c.lineCap = 'round';
    for (const [x1, y1, x2, y2] of SEGS) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    // 周りの電球
    for (let i = 0; i < 26; i++) {
      const a = Math.PI + (i / 25) * Math.PI, x = ARC.x + Math.cos(a) * (ARC.r + 22), y = ARC.y + Math.sin(a) * (ARC.r + 22);
      const on = (Math.floor(this.chase) + i) % 4 === 0;
      c.fillStyle = on ? '#fff2a0' : '#7a5a2a'; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
      if (on) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.drawImage(glow(), x - 20, y - 20, 40, 40); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    }
    // 穴
    for (const hl of this.holes) {
      const f = hl.flash > 0 ? 0.5 + 0.5 * Math.sin(hl.flash * 30) : 0;
      c.fillStyle = hl.lucky ? '#ffcf2a' : ['#ff6a5a', '#ffd34d', '#7ee08a', '#9fd0ff'][hl.v % 4];
      c.beginPath(); c.arc(hl.x, hl.y, HR + 9, 0, TAU); c.fill();
      if (f) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; c.drawImage(glow(), hl.x - 60, hl.y - 60, 120, 120); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
      c.fillStyle = '#10141c'; c.beginPath(); c.arc(hl.x, hl.y, HR - 3, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(hl.x, hl.y - 4, HR - 8, Math.PI * 1.1, Math.PI * 1.9); c.fill();
      text(c, hl.lucky ? 'ラッキー' : `${hl.v}`, hl.x, hl.y + HR + 22, { size: hl.lucky ? 18 : 22, color: '#fff' });
    }
    // くぎ
    for (const p of this.pins) {
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(p.x + 2, p.y + 3, 4.5, 0, TAU); c.fill();
      c.fillStyle = p.hit > 0 ? '#ffffff' : '#c8d0da'; c.beginPath(); c.arc(p.x, p.y, 4.2, 0, TAU); c.fill();
    }
    // 玉
    for (const b of this.active) {
      let x = b.x, y = b.y, r = BR, a = 1;
      if (b.sink) { const k = b.sink.t / 0.5; x = lerp(b.x, b.sink.x, Math.min(1, k * 3)); y = lerp(b.y, b.sink.y, Math.min(1, k * 3)); r = BR * (1 - k * 0.7); a = 1 - k; }
      c.globalAlpha = a;
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(x + 3, y + 4, r, 0, TAU); c.fill();
      const gg = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
      gg.addColorStop(0, '#ffffff'); gg.addColorStop(0.6, '#e8eef4'); gg.addColorStop(1, '#a8b4c0');
      c.fillStyle = gg; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.globalAlpha = 1;
    }
    // ばね
    const comp = this.charge * 40;
    c.strokeStyle = '#d8dde4'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i <= 10; i++) { const y = PLUNGER_Y + BR + 4 + comp * (i / 10) + i * (24 - comp * 0.6) / 10 * 1.2; c.lineTo(LANE_X + (i % 2 ? 10 : -10), y); }
    c.stroke();
    rr(c, LANE_X - 14, PLUNGER_Y + BR + comp, 28, 10, 4); c.fillStyle = '#e0372a'; c.fill();
    // ガラスの反射
    c.save();
    c.beginPath(); c.moveTo(LEFT, BOTTOM); c.lineTo(LEFT, ARC.y); c.arc(ARC.x, ARC.y, ARC.r, Math.PI, 0); c.lineTo(RIGHT, BOTTOM); c.closePath(); c.clip();
    const gl = c.createLinearGradient(LEFT, 0, RIGHT, VH);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.35, 'rgba(255,255,255,.08)'); gl.addColorStop(0.4, 'rgba(255,255,255,0)');
    c.fillStyle = gl; c.fillRect(LEFT, 0, RIGHT - LEFT, VH);
    c.restore();
    // 横の表示
    text(c, 'スマート', 160, 120, { size: 40, font: FONT_BRUSH, color: '#ffe14d' });
    text(c, 'ボール', 160, 172, { size: 40, font: FONT_BRUSH, color: '#ffe14d' });
    rr(c, 60, 230, 200, 340, 18); c.fillStyle = 'rgba(10,6,20,.55)'; c.fill();
    text(c, 'のこり玉', 160, 262, { size: 24 });
    for (let i = 0; i < Math.min(this.balls, 18); i++) {
      const x = 95 + (i % 4) * 44, y = 310 + Math.floor(i / 4) * 44;
      const gg = c.createRadialGradient(x - 5, y - 5, 1, x, y, 14); gg.addColorStop(0, '#fff'); gg.addColorStop(1, '#a8b4c0');
      c.fillStyle = gg; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fill();
    }
    // 強さのメーター
    const mx = 1000, my = 200;
    rr(c, mx, my, 64, 380, 20); c.fillStyle = 'rgba(10,6,20,.55)'; c.fill();
    const k = this.charge;
    rr(c, mx + 12, my + 12 + 356 * (1 - k), 40, 356 * k, 12);
    c.fillStyle = `hsl(${lerp(120, 0, k)},85%,55%)`; c.fill();
    text(c, 'つよさ', mx + 32, my + 405, { size: 22 });
    if (!this.charging && g.playing) text(c, g.touch ? '押してためる' : '押してためる', mx + 32, my - 26, { size: 20, color: '#ffe14d', alpha: 0.6 + 0.4 * Math.sin(g.t * 5) });
  }
}

let _glow = null;
function glow() {
  if (_glow) return _glow;
  _glow = document.createElement('canvas'); _glow.width = _glow.height = 64;
  const x = _glow.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return _glow;
}
