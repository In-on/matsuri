// 型抜き：薄い板菓子に描かれた形の線を、針でなぞって削り、形をくり抜く。
// 線から外れて押したり、速く動かしすぎたりするとひびが入り、ひびがいっぱいになると割れておしまい。
// 「なめる」で板を少し湿らせると、しばらく割れにくくなる（2回まで）。4つの形をクリアすると特賞！
import { VW, VH, TAU, clamp, lerp, rand, rr, text, FONT_BRUSH, easeOutBack } from './engine.js';

const CX = 560, CY = 390;
const N = 260;
const TOL_MOUSE = 13, TOL_TOUCH = 19;   // 指は太いので、スマホは少し甘めに
const STAGES = [
  { name: 'ハート', time: 40, base: 50, prize: { name: 'ハートのあめ', icon: '🍭', rank: '3等' } },
  { name: '星', time: 45, base: 100, prize: { name: '星のペンダント', icon: '⭐', rank: '2等' } },
  { name: 'ひょうたん', time: 50, base: 150, prize: { name: 'ひょうたんのストラップ', icon: '🎐', rank: '1等' } },
  { name: '傘', time: 60, base: 220, prize: { name: '型抜き名人の賞状', icon: '📜', rank: '特賞' } },
];

function heart() {
  const p = [];
  for (let i = 0; i < 200; i++) {
    const t = (i / 200) * TAU;
    p.push([16 * Math.sin(t) ** 3 * 8, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 8 - 10]);
  }
  return p;
}
function star() {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 66 : 150; p.push([Math.cos(a) * r, Math.sin(a) * r + 12]); }
  return p;
}
function gourd() {
  const cs = [[0, -70, 64], [0, 48, 96]];
  const p = [];
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * TAU, dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (const [cx, cy, r] of cs) {
      const b = dx * -cx + dy * -cy, cc = cx * cx + cy * cy - r * r, disc = b * b - cc;
      if (disc >= 0) best = Math.max(best, -b + Math.sqrt(disc));
    }
    p.push([dx * best, dy * best + 10]);
  }
  return p;
}
function umbrella() {
  const p = [];
  const Y0 = -10;
  // 傘の丸い屋根（左 → 右）
  for (let i = 0; i <= 60; i++) { const a = Math.PI + (i / 60) * Math.PI; p.push([Math.cos(a) * 150, Y0 + Math.sin(a) * 120]); }
  // 右側の波（右 → 柄の右側）
  const sc = (x1, x2, n) => { for (let i = 1; i <= n * 12; i++) { const u = i / (n * 12); p.push([lerp(x1, x2, u), Y0 - Math.abs(Math.sin(u * n * Math.PI)) * 20]); } };
  sc(150, 9, 2.5);
  // 柄
  for (let y = Y0; y <= 112; y += 8) p.push([9, y]);
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; p.push([-22 + Math.cos(a) * 31, 112 + Math.sin(a) * 31]); }
  p.push([-53, 104]); p.push([-45, 100]); p.push([-37, 104]);
  for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI; p.push([-22 + Math.cos(a) * 15, 112 + Math.sin(a) * 15]); }
  for (let y = 112; y >= Y0; y -= 8) p.push([-9, y]);
  sc(-9, -150, 2.5);
  return p;
}
const SHAPES = [heart, star, gourd, umbrella];

function resample(pts, n) {
  const P = [...pts, pts[0]];
  const seg = []; let L = 0;
  for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); L += d; }
  const out = []; let si = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / n) * L;
    while (si < seg.length - 1 && acc + seg[si] < target) { acc += seg[si]; si++; }
    const u = seg[si] ? (target - acc) / seg[si] : 0;
    out.push({ x: CX + lerp(P[si][0], P[si + 1][0], u), y: CY + lerp(P[si][1], P[si + 1][1], u), done: false });
  }
  return out;
}

export default {
  id: 'katanuki', title: '型抜き',
  how: ['板に描かれた線を、針でなぞって削ろう。線をぜんぶ削ると、形がくり抜ける。', '線から外れて押したり、速く動かしすぎるとひびが入る。ひびがいっぱいになると割れる！',
    '「なめる」で板を湿らせると、しばらく割れにくくなる（2回まで）。', 'ハート → 星 → ひょうたん → 傘。全部できたら特賞！'],
  controls: { touch: '指でなぞると、指の少し上の針で削る', mouse: 'マウスを押したまま動かして削る' },
  top: { name: '型抜き名人の賞状', icon: '📜' },
  consolation: { name: 'ハッカ菓子', icon: '🍬', rank: '参加賞' },
  create(g) { return new Katanuki(g); },
};

const LICK = { x: 1120, y: 560, r: 72 };

class Katanuki {
  constructor(g) {
    this.g = g;
    this.stage = 0;
    this.tol = g.touch ? TOL_TOUCH : TOL_MOUSE;
    this.licks = 2;
    this.cleared = 0;
    this.setup();
  }

  setup() {
    this.path = resample(SHAPES[this.stage](), N);
    this.crack = 0;
    this.cracks = [];
    this.wetT = 0;
    this.time = STAGES[this.stage].time;
    this.state = 'carve';
    this.popT = 0;
    this.shards = [];
    this.pen = null;
    this.dust = [];
    this.g.info(`${this.stage + 1}/4「${STAGES[this.stage].name}」`);
  }

  get progress() { return this.path.reduce((n, p) => n + (p.done ? 1 : 0), 0) / N; }

  needle(p) { return p.touch ? { x: p.x - 18, y: p.y - 74 } : { x: p.x, y: p.y }; }

  down(p) {
    if (this.state !== 'carve') return;
    if (Math.hypot(p.x - LICK.x, p.y - LICK.y) < LICK.r + 10) { this.lick(); return; }
    if (this.pen) return;
    const n = this.needle(p);
    this.pen = { id: p.id, x: n.x, y: n.y, t: performance.now() };
    this.carveAt(n.x, n.y, 0);
  }
  move(p) {
    const n = this.needle(p);
    this.hover = n;
    if (!this.pen || p.id !== this.pen.id || this.state !== 'carve') return;
    const now = performance.now();
    const dx = n.x - this.pen.x, dy = n.y - this.pen.y, len = Math.hypot(dx, dy);
    const sp = len / Math.max(0.008, (now - this.pen.t) / 1000);
    const steps = Math.max(1, Math.ceil(len / 4));
    for (let i = 1; i <= steps; i++) this.carveAt(this.pen.x + (dx * i) / steps, this.pen.y + (dy * i) / steps, sp, len / steps);
    this.pen.x = n.x; this.pen.y = n.y; this.pen.t = now;
  }
  up(p) { if (this.pen && p.id === this.pen.id) this.pen = null; }
  key(code, down) { if (down && code === 'KeyL') this.lick(); }

  lick() {
    if (this.licks <= 0 || this.state !== 'carve') return;
    this.licks--;
    this.wetT = 6;
    this.crack = Math.max(0, this.crack - 18);
    this.g.sfx.splash(0.4);
    this.g.fx.pop(CX, CY - 230, 'ぺろっ', { color: '#ffd0e8', size: 44 });
    this.g.fx.burst(CX, CY, { n: 20, colors: ['#ffffff', '#ffe0f0'], speed: [40, 180], size: [8, 16], life: [0.5, 1], g: -40, shape: 'glow' });
  }

  carveAt(x, y, sp, stepLen = 0) {
    const g = this.g;
    let bi = 0, bd = 1e9;
    for (let i = 0; i < N; i++) { const q = this.path[i], d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; bi = i; } }
    bd = Math.sqrt(bd);
    const soft = this.wetT > 0 ? 0.45 : 1;
    if (bd < this.tol) {
      for (let k = -2; k <= 2; k++) {
        const q = this.path[(bi + k + N) % N];
        if (!q.done) {
          q.done = true;
          if (Math.random() < 0.35) this.dust.push({ x: q.x + rand(-4, 4), y: q.y + rand(-4, 4), vx: rand(-40, 40), vy: rand(-60, 10), t: 0 });
        }
      }
      if (Math.random() < 0.08) g.sfx.noise({ vol: 0.05, a: 0.005, d: 0.06, bp: 1600, q: 2, lp: 2400 });
    } else if (this.onPlate(x, y)) {
      // 線の外を押すと、ひびが入る
      this.addCrack((bd - this.tol) * 0.03 * soft * Math.max(1, stepLen / 4), x, y);
    }
    // 速すぎ
    if (sp > 1100) this.addCrack((sp - 1100) * 0.00035 * stepLen * soft, x, y, true);
  }

  onPlate(x, y) { return Math.abs(x - CX) < 205 && Math.abs(y - CY) < 205; }

  addCrack(v, x, y, fast = false) {
    if (v <= 0) return;
    const prev = this.crack;
    this.crack = Math.min(100, this.crack + v);
    // 目に見えるひびを伸ばす
    if (Math.floor(this.crack / 12) > Math.floor(prev / 12)) {
      const a = Math.atan2(y - CY, x - CX) + rand(-0.8, 0.8);
      const pts = [{ x, y }];
      let cx = x, cy = y;
      for (let i = 0; i < 6; i++) { cx += Math.cos(a + rand(-0.6, 0.6)) * rand(14, 30); cy += Math.sin(a + rand(-0.6, 0.6)) * rand(14, 30); pts.push({ x: cx, y: cy }); }
      this.cracks.push(pts);
      this.g.sfx.crack();
      this.g.fx.shake(5);
      this.g.fx.pop(x, y - 40, fast ? '速すぎ！' : 'ピシッ', { color: '#ffb0a0', size: 32 });
    }
    if (this.crack >= 100) this.breakPlate();
  }

  breakPlate() {
    const g = this.g;
    this.state = 'broken';
    this.pen = null;
    g.sfx.crack(); g.sfx.thud(1.2);
    g.fx.shake(16);
    g.fx.flash('#ffffff', 0.4);
    for (let i = 0; i < 26; i++) {
      this.shards.push({ x: CX + rand(-180, 180), y: CY + rand(-180, 180), vx: rand(-260, 260), vy: rand(-420, -80), r: rand(0, TAU), vr: rand(-8, 8), s: rand(26, 60), t: 0 });
    }
    g.fx.pop(CX, CY - 40, 'パキッ！割れた…', { color: '#ff9b8a', size: 56, life: 1.6 });
    g.finish(1.8);
  }

  clear() {
    const g = this.g, st = STAGES[this.stage];
    this.state = 'pop'; this.popT = 0; this.pen = null;
    for (const q of this.path) q.done = true;
    const bonus = Math.round(this.time * 2 + (100 - this.crack));
    g.add(st.base + bonus, CX, CY - 250, { label: `「${st.name}」くり抜き成功！ +${st.base + bonus}`, color: '#ffe14d' });
    g.win.push({ ...st.prize });
    this.cleared++;
    g.sfx.good(this.stage * 2 + 2);
    g.sfx.sparkle();
    g.fx.confetti(this.stage === 3 ? 200 : 90);
    for (let i = 0; i < 12; i++) { const q = this.path[i * Math.floor(N / 12)]; g.fx.sparks(q.x, q.y, '#ffd34d', 6); }
    for (let i = 0; i < 16; i++) {
      // 外側の板が割れて落ちる
      const a = (i / 16) * TAU;
      this.shards.push({ x: CX + Math.cos(a) * 190, y: CY + Math.sin(a) * 190, vx: Math.cos(a) * rand(60, 200), vy: Math.sin(a) * 120 - 160, r: a, vr: rand(-5, 5), s: rand(30, 56), t: 0 });
    }
    if (this.stage === 3) { g.fx.flash('#fff3c0', 0.6); g.sfx.fanfare(true); }
    setTimeout(() => {
      if (!this.g.playing) return;
      if (this.stage >= 3) { this.g.finish(0.6); return; }
      this.stage++;
      this.setup();
      this.g.fx.pop(VW / 2, VH / 2, `つぎは「${STAGES[this.stage].name}」`, { size: 60, life: 1.4 });
      this.g.sfx.select();
    }, 2200);
  }

  update(dt, playing) {
    const g = this.g;
    if (playing && this.state === 'carve') {
      this.time -= dt;
      this.wetT = Math.max(0, this.wetT - dt);
      if (this.progress >= 0.97) this.clear();
      else if (this.time <= 0) {
        this.state = 'broken'; this.time = 0;
        g.fx.pop(CX, CY - 40, '時間切れ…', { color: '#ff9b8a', size: 56, life: 1.6 });
        g.sfx.miss();
        g.finish(1.5);
      }
      const tl = Math.ceil(this.time);
      g.info(`${this.stage + 1}/4「${STAGES[this.stage].name}」 ⏱${tl}`);
    }
    this.popT += dt;
    for (const s of this.shards) { s.t += dt; s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt; }
    this.shards = this.shards.filter((s) => s.t < 2);
    for (const d of this.dust) { d.t += dt; d.vy += 400 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.dust = this.dust.filter((d) => d.t < 0.6);
  }

  result() {
    return { line: this.cleared === 4 ? '全部くり抜いた！名人！' : this.cleared ? `${this.cleared}個 くり抜いた！` : 'ざんねん…また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    // 机（布を敷いた台）
    const bg = c.createRadialGradient(CX, CY, 100, CX, CY, 900);
    bg.addColorStop(0, '#3a6a4a'); bg.addColorStop(1, '#16281c');
    c.fillStyle = bg; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    rr(c, 40, 16, 300, 60, 12); c.fillStyle = '#f2c230'; c.fill();
    text(c, '型 抜 き', 190, 47, { size: 40, font: FONT_BRUSH, color: '#3a160a', stroke: '#fff3c0' });
    // 見本と進み具合
    this.drawSide(c);
    if (this.state === 'broken') { this.drawShards(c); return; }
    const pop = this.state === 'pop' ? this.popT : 0;
    // 板
    if (this.state !== 'pop' || pop < 0.15) {
      c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, CX - 205 + 10, CY - 205 + 14, 410, 410, 26); c.fill();
      const pg = c.createLinearGradient(CX - 200, CY - 200, CX + 200, CY + 200);
      pg.addColorStop(0, '#fbe3ea'); pg.addColorStop(1, '#f1c8d4');
      c.fillStyle = pg; rr(c, CX - 205, CY - 205, 410, 410, 26); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)';
      for (let i = 0; i < 70; i++) { const x = CX - 190 + ((i * 97) % 380), y = CY - 190 + ((i * 151) % 380); c.beginPath(); c.arc(x, y, 1.6, 0, TAU); c.fill(); }
      c.strokeStyle = 'rgba(160,80,100,.25)'; c.lineWidth = 3; rr(c, CX - 205, CY - 205, 410, 410, 26); c.stroke();
    }
    // 外側の板が落ちていく
    this.drawShards(c);
    // 形
    c.save();
    if (this.state === 'pop') {
      const s = 1 + easeOutBack(Math.min(1, pop / 0.5)) * 0.18;
      c.translate(CX, CY - Math.min(1, pop / 0.5) * 20); c.scale(s, s); c.translate(-CX, -CY);
      c.shadowColor = 'rgba(255,220,120,.9)'; c.shadowBlur = 30;
      c.fillStyle = '#ffd6e2'; this.shapePath(c); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = '#c86a86'; c.lineWidth = 4; this.shapePath(c); c.stroke();
    } else {
      // 印刷の線
      c.strokeStyle = 'rgba(190,90,120,.55)'; c.lineWidth = 3; c.setLineDash([2, 5]); this.shapePath(c); c.stroke(); c.setLineDash([]);
      // 削ったみぞ
      // つながった区間ごとに 1 本の線として描く（みぞの影 → 底 → 光）
      c.lineCap = 'round'; c.lineJoin = 'round';
      const runs = [];
      let cur = null;
      for (let i = 0; i <= N; i++) {
        const a = this.path[i % N];
        if (a.done) { if (!cur) { cur = []; runs.push(cur); } cur.push(a); } else cur = null;
      }
      for (const [col, w, o] of [['rgba(255,255,255,.55)', 9, 1.5], ['#6e2e40', 8, 0], ['#b06a80', 3, -0.5]]) {
        c.strokeStyle = col; c.lineWidth = w; c.beginPath();
        for (const r of runs) r.forEach((p, i) => (i ? c.lineTo(p.x + o, p.y + o) : c.moveTo(p.x + o, p.y + o)));
        c.stroke();
      }
    }
    c.restore();
    // ひび
    c.strokeStyle = 'rgba(90,30,40,.75)'; c.lineWidth = 2.5;
    for (const pts of this.cracks) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke(); }
    // 湿らせた光沢
    if (this.wetT > 0) {
      c.globalAlpha = Math.min(1, this.wetT) * 0.35;
      const wg = c.createLinearGradient(CX - 200, CY - 200, CX + 200, CY + 200);
      wg.addColorStop(0, 'rgba(255,255,255,0)'); wg.addColorStop(0.45, '#ffffff'); wg.addColorStop(0.55, 'rgba(255,255,255,0)');
      c.fillStyle = wg; rr(c, CX - 205, CY - 205, 410, 410, 26); c.fill(); c.globalAlpha = 1;
    }
    // 削りかす
    c.fillStyle = '#f6d6e0';
    for (const d of this.dust) { c.globalAlpha = 1 - d.t / 0.6; c.fillRect(d.x - 2, d.y - 2, 4, 4); }
    c.globalAlpha = 1;
    // 針
    const h = this.pen || this.hover;
    if (h && this.state === 'carve') {
      c.strokeStyle = '#d8dde4'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(h.x + 34, h.y + 60); c.stroke();
      c.fillStyle = '#e0372a'; c.beginPath(); c.arc(h.x + 36, h.y + 64, 9, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(h.x, h.y, 2.5, 0, TAU); c.fill();
      if (this.pen) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(h.x, h.y, this.tol, 0, TAU); c.stroke(); }
    }
  }

  shapePath(c) {
    c.beginPath();
    this.path.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
  }

  drawShards(c) {
    for (const s of this.shards) {
      c.save(); c.translate(s.x, s.y); c.rotate(s.r); c.globalAlpha = Math.max(0, 1 - s.t / 2);
      c.fillStyle = '#f4d0dc';
      c.beginPath(); c.moveTo(-s.s / 2, -s.s / 3); c.lineTo(s.s / 2, -s.s / 4); c.lineTo(s.s / 4, s.s / 2); c.lineTo(-s.s / 3, s.s / 3); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(160,80,100,.4)'; c.lineWidth = 2; c.stroke();
      c.restore();
    }
    c.globalAlpha = 1;
  }

  drawSide(c) {
    const x = 920, y = 120;
    rr(c, x, y, 300, 330, 18); c.fillStyle = 'rgba(10,6,20,.55)'; c.fill();
    text(c, `${this.stage + 1}/4「${STAGES[this.stage].name}」`, x + 150, y + 34, { size: 28 });
    // 進み具合
    const pr = this.progress;
    text(c, 'けずった', x + 70, y + 84, { size: 20, stroke: null, font: '"Zen Maru Gothic",sans-serif' });
    rr(c, x + 130, y + 72, 150, 24, 12); c.fillStyle = 'rgba(255,255,255,.15)'; c.fill();
    rr(c, x + 130, y + 72, Math.max(24, 150 * pr), 24, 12); c.fillStyle = '#7ee08a'; c.fill();
    text(c, `${Math.floor(pr * 100)}%`, x + 205, y + 84, { size: 18 });
    // ひび
    text(c, 'ひび', x + 70, y + 128, { size: 20, stroke: null, font: '"Zen Maru Gothic",sans-serif' });
    rr(c, x + 130, y + 116, 150, 24, 12); c.fillStyle = 'rgba(255,255,255,.15)'; c.fill();
    const ck = this.crack / 100;
    rr(c, x + 130, y + 116, Math.max(24, 150 * ck), 24, 12); c.fillStyle = ck > 0.7 ? '#ff4a3a' : ck > 0.4 ? '#ffb020' : '#ffd34d'; c.fill();
    // 時間
    text(c, `のこり ${Math.max(0, Math.ceil(this.time))} 秒`, x + 150, y + 176, { size: 28, color: this.time < 10 ? '#ff6b5a' : '#fff' });
    // 景品
    const pz = STAGES[this.stage].prize;
    text(c, `成功で：${pz.icon} ${pz.name}`, x + 150, y + 226, { size: 17, stroke: null, font: '"Zen Maru Gothic",sans-serif', color: '#ffe680' });
    text(c, `（${pz.rank}）`, x + 150, y + 252, { size: 16, stroke: null, font: '"Zen Maru Gothic",sans-serif', color: '#ffe680' });
    // なめるボタン
    const a = this.licks > 0 && this.state === 'carve';
    c.globalAlpha = a ? 1 : 0.4;
    c.fillStyle = this.wetT > 0 ? '#ff9bd2' : '#d0508a'; c.beginPath(); c.arc(LICK.x, LICK.y, LICK.r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.stroke();
    text(c, 'なめる', LICK.x, LICK.y - 8, { size: 28, stroke: null });
    text(c, `あと${this.licks}回${this.g.touch ? '' : '（L）'}`, LICK.x, LICK.y + 26, { size: 16, stroke: null, font: '"Zen Maru Gothic",sans-serif' });
    c.globalAlpha = 1;
  }
}
