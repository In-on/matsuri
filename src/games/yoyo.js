// ヨーヨー釣り：紙のこよりの先の針で、水に浮かぶヨーヨーのゴムの輪を引っかけ、右のかごまで運ぶ。
// ゴムの輪は浮いたり沈んだりする。浮いている（光っている）ときにだけ引っかけられる。
// こよりは、ぬれたり重いヨーヨーを速く動かしたりすると弱っていき、切れたらおしまい。
import { VW, VH, TAU, clamp, lerp, rand, pick, rr, text, FONT_BRUSH } from './engine.js';

const POOL = { x: 70, y: 140, w: 930, h: 520 };
const BASKET = { x: 1040, y: 330, w: 200, h: 300 };
const COLORS = [
  { c: '#ff4a5a', n: '赤' }, { c: '#ffb020', n: 'だいだい' }, { c: '#ffe14d', n: '黄' }, { c: '#43c46a', n: 'みどり' },
  { c: '#2f8cff', n: '青' }, { c: '#9a5cff', n: 'むらさき' }, { c: '#ff7ac0', n: 'もも' }, { c: '#f4f4f4', n: '白' },
];

export default {
  id: 'yoyo', title: 'ヨーヨー釣り', duration: 60,
  how: ['こよりの先の針で、ヨーヨーのゴムの輪を引っかけよう。', 'ゴムの輪は浮いたり沈んだりする。浮いて光っているときがチャンス。',
    '引っかけたら、右のかごまで運べばゲット！', 'ぬれたり、重いヨーヨーを速く動かしたりすると、こよりが切れる。そっと運ぼう。'],
  controls: { touch: '指で押してヨーヨーのゴムに針をおろす。押したまま、かごまで運ぶ', mouse: 'クリックで針をおろす。押したまま、かごまで運ぶ' },
  top: { name: '金のヨーヨー', icon: '🌟' },
  consolation: { name: 'ラムネ菓子', icon: '🍭', rank: '参加賞' },
  create(g) { return new Yoyo(g); },
};

class Yoyo {
  constructor(g) {
    this.g = g;
    this.yoyos = [];
    for (let i = 0; i < 13; i++) this.spawn(i === 6);
    this.hook = { x: 540, y: 380, down: false, id: null, show: !g.touch };
    this.held = null;
    this.str = 100;      // こよりの強さ
    this.wet = 0;        // ぬれ具合
    this.broken = false;
    this.got = [];
    this.ripples = [];
    g.info('こより ●●●●●');
  }

  spawn(gold = false) {
    const r = gold ? 46 : rand(32, 42);
    const col = gold ? { c: '#ffd34d', n: '金' } : pick(COLORS);
    let x, y, tries = 0;
    do { x = rand(POOL.x + 70, POOL.x + POOL.w - 70); y = rand(POOL.y + 70, POOL.y + POOL.h - 70); tries++; }
    while (tries < 40 && this.yoyos.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 20));
    this.yoyos.push({ x, y, vx: rand(-20, 20), vy: rand(-20, 20), r, col, gold, pat: gold ? 2 : Math.floor(rand(0, 3)),
      la: rand(0, TAU), ph: rand(0, TAU), fq: rand(0.9, 1.5), w: (r / 40) ** 2 * (gold ? 1.5 : 1), lift: 0, state: 'float' });
  }

  loopTip(o) { const L = o.r + 20; return { x: o.x + Math.cos(o.la) * L, y: o.y + Math.sin(o.la) * L }; }
  loopUp(o) { return Math.sin(this.g.t * o.fq + o.ph) > -0.25; }

  inPool(x, y) { return x > POOL.x && x < POOL.x + POOL.w && y > POOL.y && y < POOL.y + POOL.h; }
  inBasket(x, y) { return x > BASKET.x - 20 && x < BASKET.x + BASKET.w + 40 && y > BASKET.y - 30 && y < BASKET.y + BASKET.h + 40; }

  down(p) {
    if (this.broken || this.hook.down) return;
    const h = this.hook;
    h.down = true; h.id = p.id; h.x = p.x; h.y = p.y; h.show = true; h.vx = 0; h.vy = 0;
    // 近くの浮いているゴムを探す
    let best = null, bd = 34;
    for (const o of this.yoyos) {
      if (o.state !== 'float' || !this.loopUp(o)) continue;
      const t = this.loopTip(o), d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (best) {
      this.held = best; best.state = 'held';
      best.gx = this.loopTip(best).x - best.x; best.gy = this.loopTip(best).y - best.y;
      this.g.sfx.select();
      this.g.fx.ring(p.x, p.y, '#fff', 4, 50, 0.35, 4);
      this.splash(best.x, best.y, 0.5);
    } else if (this.inPool(p.x, p.y)) {
      this.wet = Math.min(100, this.wet + 8);
      this.str -= 3;
      this.splash(p.x, p.y, 0.4);
      this.g.sfx.drip();
      // ゴムの近くまで来ていたら、ひとこと
      for (const o of this.yoyos) {
        if (o.state !== 'float') continue;
        const t = this.loopTip(o);
        if (Math.hypot(t.x - p.x, t.y - p.y) < 50) {
          this.g.fx.pop(p.x, p.y - 30, this.loopUp(o) ? 'もうすこし！' : 'ゴムが沈んでる…', { color: '#d0ecff', size: 28 });
          break;
        }
      }
    }
  }

  move(p) {
    const h = this.hook;
    if (!h.down) { if (!p.touch) { h.x = p.x; h.y = p.y; h.show = true; } return; }
    if (p.id !== h.id) return;
    h.x = p.x; h.y = p.y;
  }

  up(p) {
    const h = this.hook;
    if (!h.down || p.id !== h.id) return;
    h.down = false;
    if (p.touch) h.show = false;
    const o = this.held;
    if (o) {
      this.held = null;
      if (this.inBasket(o.x, o.y)) this.bank(o);
      else { o.state = 'float'; this.wet = Math.min(100, this.wet + 10); this.splash(o.x, o.y, 1); this.g.sfx.splash(0.7); }
    }
  }

  bank(o) {
    const g = this.g;
    o.state = 'got';
    const n = this.got.length;
    o.bx = BASKET.x + 40 + (n % 4) * 42; o.by = BASKET.y + BASKET.h - 50 - Math.floor(n / 4) * 40;
    this.got.push(o);
    const pts = o.gold ? 50 : o.pat === 2 ? 15 : 10;
    const rank = o.gold ? '特賞' : o.pat === 2 ? '2等' : '3等';
    const name = o.gold ? '金のヨーヨー' : `ヨーヨー（${o.col.n}）`;
    g.add(pts, o.x, o.y - 50, { label: `ゲット！ +${pts}`, color: o.gold ? '#ffd34d' : '#fff' });
    g.win.push({ name, icon: o.gold ? '🌟' : '🪀', rank });
    g.sfx.good(Math.min(n + 1, 7));
    g.fx.stars(o.x, o.y, 12, [o.col.c, '#fff']);
    g.fx.burst(o.x, o.y, { n: 14, colors: ['#bfe6ff', '#fff'], speed: [80, 260], size: [3, 6], life: [0.3, 0.6], g: 800, shape: 'drop' });
    if (o.gold) { g.fx.confetti(160); g.fx.flash('#fff3c0', 0.5); g.sfx.fanfare(true); }
    // 新しいヨーヨーを補充
    setTimeout(() => { if (this.g.playing) this.spawn(Math.random() < 0.12); }, 900);
  }

  splash(x, y, v = 1) {
    this.ripples.push({ x, y, t: 0, max: 0.9 + v * 0.5, r: 30 + v * 60 });
    this.g.fx.burst(x, y, { n: Math.round(6 + v * 12), colors: ['#d8f2ff', '#ffffff', '#9fd6ff'], speed: [60, 200 + v * 150], size: [3, 6], life: [0.3, 0.6], g: 900, shape: 'drop', dir: -Math.PI / 2, spread: 2.6 });
  }

  snap() {
    const g = this.g;
    this.broken = true;
    g.sfx.tear();
    g.fx.shake(10);
    g.fx.pop(this.hook.x, this.hook.y - 60, 'プツン！', { color: '#ff9b8a', size: 56, life: 1.4 });
    const o = this.held;
    if (o) { this.held = null; o.state = this.inPool(o.x, o.y) ? 'float' : 'float'; o.x = clamp(o.x, POOL.x + 50, POOL.x + POOL.w - 50); o.y = clamp(o.y, POOL.y + 50, POOL.y + POOL.h - 50); this.splash(o.x, o.y, 1.4); g.sfx.splash(1); }
    g.finish(1.6);
  }

  timeUp() { this.g.finish(0.6); }

  update(dt) {
    const g = this.g, h = this.hook;
    // 水の流れ（ゆっくり右回り）とぶつかり合い
    const cx = POOL.x + POOL.w / 2, cy = POOL.y + POOL.h / 2;
    for (const o of this.yoyos) {
      if (o.state !== 'float') continue;
      const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy) + 1;
      o.vx += (-dy / d * 26 - o.vx) * dt * 0.6 + Math.sin(g.t * 0.7 + o.ph) * 6 * dt;
      o.vy += (dx / d * 18 - o.vy) * dt * 0.6 + Math.cos(g.t * 0.9 + o.ph) * 6 * dt;
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.la += Math.sin(g.t * 0.6 + o.ph) * dt * 0.5;
      if (o.x < POOL.x + o.r + 10) { o.x = POOL.x + o.r + 10; o.vx = Math.abs(o.vx); }
      if (o.x > POOL.x + POOL.w - o.r - 10) { o.x = POOL.x + POOL.w - o.r - 10; o.vx = -Math.abs(o.vx); }
      if (o.y < POOL.y + o.r + 10) { o.y = POOL.y + o.r + 10; o.vy = Math.abs(o.vy); }
      if (o.y > POOL.y + POOL.h - o.r - 10) { o.y = POOL.y + POOL.h - o.r - 10; o.vy = -Math.abs(o.vy); }
      o.lift = Math.max(0, o.lift - dt * 3);
    }
    const fl = this.yoyos.filter((o) => o.state === 'float' || o.state === 'held');
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      const a = fl[i], b = fl[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
      if (d < m && d > 0.01) {
        const nx = dx / d, ny = dy / d, push = (m - d) / 2;
        if (a.state === 'float') { a.x -= nx * push; a.y -= ny * push; a.vx -= nx * 20; a.vy -= ny * 20; }
        if (b.state === 'float') { b.x += nx * push; b.y += ny * push; b.vx += nx * 20; b.vy += ny * 20; }
      }
    }
    // 持ち上げているヨーヨー：針の先にぶら下がって、少し遅れてついてくる
    const o = this.held;
    if (o) {
      const tx = h.x - o.gx * 0.6, ty = h.y - o.gy * 0.6 + 30;
      const px = o.x, py = o.y;
      o.x += (tx - o.x) * Math.min(1, dt * 9); o.y += (ty - o.y) * Math.min(1, dt * 9);
      const sp = Math.hypot(o.x - px, o.y - py) / Math.max(dt, 1e-3);
      o.lift = Math.min(1, o.lift + dt * 4);
      const dmg = (2.2 + o.w * 3.2 + Math.max(0, sp - 150) * 0.03 * o.w) * (1 + this.wet / 60);
      if (g.playing) this.str -= dmg * dt;
      if (this.inPool(o.x, o.y) && Math.random() < dt * 6) { g.fx.burst(o.x + rand(-o.r, o.r) * 0.5, o.y + o.r * 0.7, { n: 1, colors: ['#bfe6ff'], speed: [10, 40], size: [3, 4], life: [0.3, 0.5], g: 900, shape: 'drop' }); }
      if (Math.random() < dt * 4) g.sfx.stretch(clamp(1 - this.str / 100, 0, 1));
      // かごの上まで運んだら、そのまま入る
      if (this.inBasket(o.x, o.y)) { this.held = null; h.down = false; if (g.touch) h.show = false; this.bank(o); }
    } else if (h.down && this.inPool(h.x, h.y)) {
      this.wet = Math.min(100, this.wet + dt * 9);
    }
    if (h.down && !o) this.wet = Math.min(100, this.wet + dt * 2);
    this.wet = Math.max(0, this.wet - dt * 1.5);
    if (!this.broken && this.str <= 0 && g.playing) { this.str = 0; this.snap(); }
    const dots = Math.ceil(this.str / 20);
    g.info(`こより ${'●'.repeat(Math.max(0, dots))}${'○'.repeat(5 - Math.max(0, dots))}`);
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < r.max);
    for (const y of this.got) { y.x += (y.bx - y.x) * Math.min(1, dt * 8); y.y += (y.by - y.y) * Math.min(1, dt * 8); }
  }

  result() {
    const n = this.got.length;
    return { line: n ? `${n}個 釣れた！` : 'ざんねん…また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    // 地面（ござ）
    const bg = c.createLinearGradient(0, g.T, 0, g.B);
    bg.addColorStop(0, '#3a2a1a'); bg.addColorStop(1, '#2a1c10');
    c.fillStyle = bg; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    c.strokeStyle = 'rgba(255,220,160,.06)'; c.lineWidth = 2;
    for (let y = Math.floor(g.T / 14) * 14; y < g.B; y += 14) { c.beginPath(); c.moveTo(g.L, y); c.lineTo(g.R, y); c.stroke(); }
    // 看板
    rr(c, 300, 18, 470, 60, 12); c.fillStyle = '#ff6fa8'; c.fill();
    text(c, 'ヨーヨー釣り', 535, 49, { size: 40, font: FONT_BRUSH, color: '#fff', stroke: '#7a1040' });
    // プール（青いビニールの水槽）
    rr(c, POOL.x - 26, POOL.y - 26, POOL.w + 52, POOL.h + 52, 30); c.fillStyle = '#1d5fb4'; c.fill();
    rr(c, POOL.x - 26, POOL.y - 26, POOL.w + 52, 14, 8); c.fillStyle = 'rgba(255,255,255,.25)'; c.fill();
    c.save();
    rr(c, POOL.x, POOL.y, POOL.w, POOL.h, 16); c.clip();
    const wg = c.createLinearGradient(0, POOL.y, 0, POOL.y + POOL.h);
    wg.addColorStop(0, '#3fa6d8'); wg.addColorStop(1, '#1f78b8');
    c.fillStyle = wg; c.fillRect(POOL.x, POOL.y, POOL.w, POOL.h);
    // ゆらめく光の模様
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(180,230,255,.12)'; c.lineWidth = 3;
    for (let k = 0; k < 9; k++) {
      c.beginPath();
      for (let x = POOL.x; x <= POOL.x + POOL.w; x += 20) {
        const y = POOL.y + 30 + k * 60 + Math.sin(x / 70 + g.t * 1.3 + k) * 14 + Math.sin(x / 31 - g.t * 0.8) * 6;
        if (x === POOL.x) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    for (const r of this.ripples) {
      const k = r.t / r.max;
      c.globalAlpha = (1 - k) * 0.6; c.strokeStyle = '#e6f7ff'; c.lineWidth = 3;
      c.beginPath(); c.ellipse(r.x, r.y, r.r * k + 8, (r.r * k + 8) * 0.8, 0, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    for (const o of this.yoyos) if (o.state === 'float') this.drawYoyo(c, o);
    c.restore();
    // かご
    this.drawBasket(c);
    for (const o of this.got) this.drawYoyo(c, o, 0.7);
    // 持ち上げたヨーヨー
    if (this.held) this.drawYoyo(c, this.held);
    // 針とこより
    this.drawHook(c);
    // こよりの強さのゲージ
    const bx = 1040, by = 150;
    rr(c, bx, by, 200, 120, 14); c.fillStyle = 'rgba(10,6,20,.55)'; c.fill();
    text(c, 'こより', bx + 100, by + 26, { size: 26, font: FONT_BRUSH, stroke: null });
    rr(c, bx + 18, by + 52, 164, 22, 11); c.fillStyle = 'rgba(255,255,255,.15)'; c.fill();
    const k = clamp(this.str / 100, 0, 1);
    rr(c, bx + 18, by + 52, Math.max(22, 164 * k), 22, 11); c.fillStyle = k > 0.5 ? '#7ee08a' : k > 0.25 ? '#ffd34d' : '#ff6b5a'; c.fill();
    text(c, this.wet > 40 ? 'ぬれている…' : 'まだ大丈夫', bx + 100, by + 96, { size: 18, stroke: null, color: this.wet > 40 ? '#9fd6ff' : '#e8e0d0', font: '"Zen Maru Gothic",sans-serif' });
  }

  drawYoyo(c, o, scale = 1) {
    const g = this.g, lifted = o.state === 'held' ? o.lift : 0;
    const r = o.r * scale * (1 + lifted * 0.15);
    const x = o.x, y = o.y - lifted * 26;
    // 影
    c.fillStyle = `rgba(0,30,60,${0.25 + lifted * 0.15})`;
    c.beginPath(); c.ellipse(o.x + 6 + lifted * 18, o.y + 8 + lifted * 22, r * 0.95, r * 0.8, 0, 0, TAU); c.fill();
    // ゴムの輪
    if (o.state !== 'got') {
      const tip = this.loopTip(o), up = this.loopUp(o) || o.state === 'held';
      const tx = o.state === 'held' ? this.hook.x : tip.x, ty = o.state === 'held' ? this.hook.y + 6 : tip.y;
      c.strokeStyle = up ? (o.state === 'held' ? '#fff' : '#fffbe0') : 'rgba(200,230,255,.35)';
      c.lineWidth = up ? 3 : 2;
      c.beginPath(); c.moveTo(x + Math.cos(o.la) * r * 0.8, y + Math.sin(o.la) * r * 0.8); c.lineTo(tx, ty); c.stroke();
      c.beginPath(); c.arc(tx, ty, 7, 0, TAU); c.stroke();
      if (up && o.state === 'float') {
        const a = 0.4 + 0.3 * Math.sin(g.t * 6 + o.ph);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
        const gr = c.createRadialGradient(tx, ty, 0, tx, ty, 26); gr.addColorStop(0, '#fff6c0'); gr.addColorStop(1, 'rgba(255,240,150,0)');
        c.fillStyle = gr; c.fillRect(tx - 26, ty - 26, 52, 52);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      }
    }
    // 風船
    const gr = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, o.col.c); gr.addColorStop(1, shade(o.col.c));
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    // 柄
    c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    c.globalAlpha = 0.75;
    if (o.pat === 0) {
      c.strokeStyle = '#fff'; c.lineWidth = r * 0.12;
      for (const k of [-0.45, 0, 0.45]) { c.beginPath(); c.ellipse(x, y, r * 1.1, r * 0.2 + Math.abs(k) * r, k * 2, 0, TAU); c.stroke(); }
    } else if (o.pat === 1) {
      const cols = ['#fff', '#ffe14d', '#2f8cff'];
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + o.ph, d = (i % 3) * r * 0.32 + r * 0.2; c.fillStyle = cols[i % 3]; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.11, 0, TAU); c.fill(); }
    } else {
      c.strokeStyle = o.gold ? '#fff8c0' : '#ffffff'; c.lineWidth = r * 0.09;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + g.t * (o.gold ? 0.6 : 0); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.6, y + Math.sin(a + 0.5) * r * 0.6, x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
    }
    c.restore();
    // つや
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.12, -0.7, 0, TAU); c.fill();
    if (o.gold && o.state === 'float') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3 + 0.15 * Math.sin(g.t * 5);
      const gg = c.createRadialGradient(x, y, r * 0.5, x, y, r * 1.8); gg.addColorStop(0, '#ffe680'); gg.addColorStop(1, 'rgba(255,200,60,0)');
      c.fillStyle = gg; c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
  }

  drawBasket(c) {
    const b = BASKET;
    const hot = !!this.held && Math.hypot(this.held.x - (BASKET.x + BASKET.w / 2), this.held.y - (BASKET.y + BASKET.h / 2)) < 320;
    rr(c, b.x, b.y, b.w, b.h, 20); c.fillStyle = hot ? '#b07a40' : '#8a5a2c'; c.fill();
    c.save(); rr(c, b.x, b.y, b.w, b.h, 20); c.clip();
    c.strokeStyle = 'rgba(40,20,5,.45)'; c.lineWidth = 4;
    for (let i = -10; i < 20; i++) { c.beginPath(); c.moveTo(b.x + i * 26, b.y); c.lineTo(b.x + i * 26 + b.h * 0.6, b.y + b.h); c.stroke(); c.beginPath(); c.moveTo(b.x + i * 26, b.y + b.h); c.lineTo(b.x + i * 26 + b.h * 0.6, b.y); c.stroke(); }
    c.restore();
    c.lineWidth = 6; c.strokeStyle = hot ? '#ffe14d' : '#c8955a'; rr(c, b.x, b.y, b.w, b.h, 20); c.stroke();
    text(c, 'かご', b.x + b.w / 2, b.y - 26, { size: 30, font: FONT_BRUSH, color: hot ? '#ffe14d' : '#fff' });
    
  }

  drawHook(c) {
    const h = this.hook;
    if (!h.show || this.broken) return;
    const x = h.x, y = h.y - (h.down ? 0 : 18);
    // こより（上から垂れる紙の糸）
    const wetc = this.wet / 100;
    c.strokeStyle = `rgb(${255 - wetc * 80},${250 - wetc * 60},${235 - wetc * 20})`; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x + 120, this.g.T); c.quadraticCurveTo(x + 60, y - 160, x, y - 10); c.stroke();
    // 針
    c.strokeStyle = '#d8dde4'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x, y + 4); c.arc(x - 6, y + 4, 6, 0, Math.PI); c.stroke();
    if (!h.down) {
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.setLineDash([4, 6]); c.beginPath(); c.arc(h.x, h.y, 26, 0, TAU); c.stroke(); c.setLineDash([]);
    }
  }
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${r * 0.55 | 0},${g * 0.55 | 0},${b * 0.6 | 0})`;
}
