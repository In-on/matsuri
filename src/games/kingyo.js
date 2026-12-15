// 金魚すくい：ポイ（紙を張った輪）を水に入れ、金魚が上に来たら持ち上げてすくう。お椀に入った金魚がもらえる。
// ポイは水の中で速く動かすほど早く破れる。じっとしていると金魚が寄ってくる。重い金魚は紙に負担がかかる。
// ふちの近くで金魚をのせると破れにくい。ポイは 2 枚。
import { VW, VH, TAU, clamp, lerp, rand, pick, rr, text, FONT_BRUSH, easeOutCubic } from './engine.js';

const TUB = { x: 50, y: 120, w: 960, h: 560 };
const BOWL = { x: 1135, y: 470, r: 105 };
const KINDS = [
  { k: 'wakin', name: '金魚', len: 50, w: 1.0, pts: 10, rank: '3等', body: '#ff4a12', belly: '#ffb070', sp: 70, n: 6 },
  { k: 'kohaku', name: '紅白の金魚', len: 58, w: 1.3, pts: 20, rank: '2等', body: '#ffffff', spot: '#ff3a10', belly: '#ffe8d8', sp: 64, n: 3 },
  { k: 'demekin', name: '黒い出目金', len: 62, w: 1.7, pts: 30, rank: '2等', body: '#26222a', belly: '#4a4250', sp: 48, n: 3, eyes: true },
  { k: 'big', name: '大きな金魚', len: 84, w: 2.6, pts: 50, rank: '1等', body: '#ff3a0a', belly: '#ffa060', sp: 56, n: 1 },
  { k: 'gold', name: '黄金の金魚', len: 62, w: 1.5, pts: 100, rank: '特賞', body: '#ffd030', belly: '#fff2a0', sp: 95, n: 1, shy: true },
];
const POI_R = 64;

export default {
  id: 'kingyo', title: '金魚すくい', duration: 60,
  how: ['ポイを水に入れて、金魚が上に来たら持ち上げてすくおう。', '水の中で速く動かすと紙が破れやすい。じっと待つと金魚が寄ってくる。',
    'ポイのふちの近くでのせると破れにくい。大きな金魚は紙に重い。', 'ポイは 2 枚。お椀に入った金魚がもらえる！'],
  controls: { touch: '指で押すとポイが水に入る。指を離すと持ち上げる', mouse: 'クリックしたままでポイが水に入る。離すと持ち上げる' },
  top: { name: '黄金の金魚', icon: '🐠' },
  consolation: { name: '金魚のキーホルダー', icon: '🐟', rank: '参加賞' },
  create(g) { return new Kingyo(g); },
};

class Kingyo {
  constructor(g) {
    this.g = g;
    this.fish = [];
    for (const k of KINDS) for (let i = 0; i < k.n; i++) this.addFish(k);
    this.poi = { x: 520, y: 400, inWater: false, id: null, show: !g.touch, hp: 100, still: 0, sp: 0, holes: [] };
    this.pois = 2;
    this.bowl = [];
    this.flying = [];
    this.ripples = [];
    this.updateInfo();
  }

  addFish(k) {
    this.fish.push({ ...k, x: rand(TUB.x + 80, TUB.x + TUB.w - 80), y: rand(TUB.y + 80, TUB.y + TUB.h - 80), a: rand(0, TAU), ta: rand(0, TAU),
      v: k.sp * 0.6, ph: rand(0, TAU), turnT: rand(1, 3), flee: 0, state: 'swim' });
  }

  updateInfo() { this.g.info(`ポイ ${'◯'.repeat(this.pois)}${'✕'.repeat(2 - this.pois)}`); }

  inTub(x, y) { return x > TUB.x && x < TUB.x + TUB.w && y > TUB.y && y < TUB.y + TUB.h; }

  down(p) {
    const poi = this.poi;
    if (this.pois <= 0 || poi.id !== null || poi.lifting > 0) return;
    poi.id = p.id; poi.x = p.x; poi.y = p.y; poi.show = true;
    if (this.inTub(p.x, p.y)) this.enter();
  }

  enter() {
    const poi = this.poi;
    poi.inWater = true; poi.still = 0;
    poi.hp -= 2;
    this.ripple(poi.x, poi.y, 1);
    this.g.sfx.splash(0.6);
    // 驚いて逃げる
    for (const f of this.fish) if (Math.hypot(f.x - poi.x, f.y - poi.y) < 170) { f.flee = 1.2; f.ta = Math.atan2(f.y - poi.y, f.x - poi.x); }
  }

  move(p) {
    const poi = this.poi;
    if (poi.id === null) { if (!p.touch) { poi.x = p.x; poi.y = p.y; poi.show = true; } return; }
    if (p.id !== poi.id) return;
    const was = this.inTub(poi.x, poi.y);
    poi.x = p.x; poi.y = p.y;
    if (!was && this.inTub(p.x, p.y) && !poi.inWater) this.enter();
    if (!this.inTub(p.x, p.y)) poi.inWater = false;
  }

  up(p) {
    const poi = this.poi;
    if (p.id !== poi.id) return;
    poi.id = null;
    if (p.touch) poi.show = false;
    if (poi.inWater) this.lift();
  }

  lift() {
    const g = this.g, poi = this.poi;
    poi.inWater = false;
    poi.show = true; poi.lifting = 0.5;
    this.ripple(poi.x, poi.y, 0.7);
    // ポイの上にいる金魚
    const on = this.fish.filter((f) => f.state === 'swim' && Math.hypot(f.x - poi.x, f.y - poi.y) < POI_R * 0.8)
      .sort((a, b) => Math.hypot(a.x - poi.x, a.y - poi.y) - Math.hypot(b.x - poi.x, b.y - poi.y)).slice(0, 2);
    if (!on.length) { g.sfx.drip(); return; }
    let dmg = 0;
    for (const f of on) {
      const q = Math.hypot(f.x - poi.x, f.y - poi.y) / POI_R;
      dmg += f.w * 17 * (1.35 - 0.7 * q);   // ふちに近いほど紙への負担が少ない
    }
    poi.hp -= dmg;
    if (poi.hp <= 0) {
      this.tear(on);
      return;
    }
    // すくえた！
    for (const f of on) {
      f.state = 'fly'; f.t = 0; f.fx = f.x; f.fy = f.y;
      this.flying.push(f);
    }
    g.sfx.splash(0.9);
    g.fx.burst(poi.x, poi.y, { n: 18, colors: ['#d8f2ff', '#ffffff', '#9fd6ff'], speed: [80, 300], size: [3, 6], life: [0.3, 0.7], g: 900, shape: 'drop', dir: -Math.PI / 2, spread: 2.4 });
  }

  tear(on) {
    const g = this.g, poi = this.poi;
    poi.hp = 0; poi.torn = 1;
    g.sfx.tear();
    g.fx.shake(8);
    g.fx.pop(poi.x, poi.y - 80, 'やぶれた！', { color: '#ff9b8a', size: 52, life: 1.2 });
    g.fx.burst(poi.x, poi.y, { n: 16, colors: ['#ffffff', '#e8eef2'], speed: [80, 260], size: [5, 10], life: [0.5, 1.0], g: 600, shape: 'shard' });
    for (const f of on || []) { f.flee = 1.5; f.ta = rand(0, TAU); }
    this.ripple(poi.x, poi.y, 1.3);
    this.pois--;
    this.updateInfo();
    setTimeout(() => {
      if (!this.g.playing) return;
      if (this.pois <= 0) this.g.finish(0.4);
      else { poi.hp = 100; poi.torn = 0; poi.holes = []; poi.id = null; poi.inWater = false; this.g.fx.pop(VW / 2, VH / 2, '新しいポイ！', { size: 48 }); this.g.sfx.select(); }
    }, 1100);
  }

  ripple(x, y, v) { this.ripples.push({ x, y, t: 0, max: 0.8 + v * 0.5, r: 40 + v * 70 }); }

  timeUp() { this.g.finish(0.6); }

  update(dt) {
    const g = this.g, poi = this.poi;
    // ポイ
    if (poi.lifting > 0) poi.lifting -= dt;
    const pvx = poi.x - (poi.px ?? poi.x), pvy = poi.y - (poi.py ?? poi.y);
    poi.px = poi.x; poi.py = poi.y;
    poi.sp = lerp(poi.sp, Math.hypot(pvx, pvy) / Math.max(dt, 1e-3), 0.25);
    if (poi.inWater && !poi.torn) {
      poi.hp -= (1.4 + Math.max(0, poi.sp - 60) * 0.022) * dt;
      poi.still = poi.sp < 45 ? poi.still + dt : Math.max(0, poi.still - dt * 3);
      if (poi.sp > 380) for (const f of this.fish) if (Math.hypot(f.x - poi.x, f.y - poi.y) < 160) { f.flee = 0.8; f.ta = Math.atan2(f.y - poi.y, f.x - poi.x); }
      if (poi.sp > 250 && Math.random() < dt * 10) this.ripple(poi.x + rand(-40, 40), poi.y + rand(-40, 40), 0.3);
      if (poi.hp < 35 && poi.holes.length < 4 && Math.random() < dt * 0.8) poi.holes.push({ a: rand(0, TAU), d: rand(0, 0.6), r: rand(5, 12) });
      if (poi.hp <= 0 && g.playing) this.tear([]);
    }
    // 金魚
    for (const f of this.fish) {
      if (f.state !== 'swim') continue;
      f.turnT -= dt;
      if (f.turnT <= 0) { f.ta = f.a + rand(-1.4, 1.4); f.turnT = rand(1, 3.5); }
      // じっとしているポイに寄ってくる（ただし黄金の金魚はなかなか来ない）
      if (poi.inWater && poi.still > 0.5 && !f.flee) {
        const d = Math.hypot(poi.x - f.x, poi.y - f.y);
        if (d < 260 && d > 18 && (!f.shy || poi.still > 2.2)) f.ta = Math.atan2(poi.y - f.y, poi.x - f.x) + Math.sin(g.t + f.ph) * 0.5;
      }
      // 壁を避ける
      const cx = TUB.x + TUB.w / 2, cy = TUB.y + TUB.h / 2;
      if (f.x < TUB.x + 70 || f.x > TUB.x + TUB.w - 70 || f.y < TUB.y + 70 || f.y > TUB.y + TUB.h - 70) f.ta = Math.atan2(cy - f.y, cx - f.x) + rand(-0.4, 0.4);
      let da = ((f.ta - f.a + Math.PI) % TAU + TAU) % TAU - Math.PI;
      f.a += clamp(da, -3 * dt, 3 * dt) * (f.flee ? 2.5 : 1);
      const near = poi.inWater && poi.still > 0.5 && Math.hypot(poi.x - f.x, poi.y - f.y) < 60;
      const target = f.flee ? f.sp * 3.2 : near ? f.sp * 0.25 : f.sp * (0.55 + 0.35 * Math.sin(g.t * 0.8 + f.ph));
      f.v = lerp(f.v, target, dt * 3);
      f.flee = Math.max(0, f.flee - dt);
      f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
      f.x = clamp(f.x, TUB.x + 30, TUB.x + TUB.w - 30); f.y = clamp(f.y, TUB.y + 30, TUB.y + TUB.h - 30);
      f.ph += dt * (4 + f.v * 0.08);
    }
    // お椀へ飛んでいく金魚
    for (const f of this.flying) {
      f.t += dt / 0.65;
      if (f.t >= 1 && f.state === 'fly') {
        f.state = 'bowl';
        f.x = BOWL.x + rand(-40, 40); f.y = BOWL.y + rand(-40, 40); f.a = rand(0, TAU);
        this.bowl.push(f);
        g.add(f.pts, BOWL.x, BOWL.y - 130, { label: `${f.name} +${f.pts}`, color: f.rank === '特賞' ? '#ffd34d' : '#fff' });
        g.win.push({ name: f.name, icon: f.k === 'demekin' ? '🐟' : '🐠', rank: f.rank });
        g.sfx.good(Math.min(this.bowl.length, 7));
        g.fx.stars(BOWL.x, BOWL.y - 40, 10);
        g.fx.ring(BOWL.x, BOWL.y, '#bfe6ff', 20, 140, 0.5, 6);
        if (f.rank === '特賞') { g.fx.confetti(180); g.fx.flash('#fff3c0', 0.6); g.sfx.fanfare(true); }
        // 水槽に新しい金魚を足す
        setTimeout(() => { if (this.g.playing) this.addFish(Math.random() < 0.06 ? KINDS[4] : pick(KINDS.slice(0, 3))); }, 1200);
      }
    }
    this.flying = this.flying.filter((f) => f.state === 'fly');
    for (const f of this.bowl) {
      f.a += Math.sin(g.t * 0.7 + f.ph) * dt;
      f.x += Math.cos(f.a) * 18 * dt; f.y += Math.sin(f.a) * 18 * dt;
      const d = Math.hypot(f.x - BOWL.x, f.y - BOWL.y);
      if (d > BOWL.r - 40) { f.a = Math.atan2(BOWL.y - f.y, BOWL.x - f.x); f.x = BOWL.x + (f.x - BOWL.x) * (BOWL.r - 41) / d; f.y = BOWL.y + (f.y - BOWL.y) * (BOWL.r - 41) / d; }
      f.ph += dt * 5;
    }
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < r.max);
  }

  result() {
    const n = this.bowl.length;
    return { line: n ? `${n}匹 すくえた！` : 'ざんねん…また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    c.fillStyle = '#2a1e16'; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    // 看板
    rr(c, 330, 16, 400, 60, 12); c.fillStyle = '#1b86b8'; c.fill();
    text(c, '金魚すくい', 530, 47, { size: 40, font: FONT_BRUSH, color: '#fff', stroke: '#06304a' });
    // 水槽
    rr(c, TUB.x - 24, TUB.y - 24, TUB.w + 48, TUB.h + 48, 26); c.fillStyle = '#2f7fd0'; c.fill();
    rr(c, TUB.x - 24, TUB.y - 24, TUB.w + 48, 12, 6); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
    c.save(); rr(c, TUB.x, TUB.y, TUB.w, TUB.h, 14); c.clip();
    const wg = c.createRadialGradient(TUB.x + TUB.w / 2, TUB.y + TUB.h / 2, 100, TUB.x + TUB.w / 2, TUB.y + TUB.h / 2, 620);
    wg.addColorStop(0, '#8fd0ec'); wg.addColorStop(1, '#4aa0cc');
    c.fillStyle = wg; c.fillRect(TUB.x, TUB.y, TUB.w, TUB.h);
    // 底の小石
    c.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 40; i++) { const x = TUB.x + ((i * 137) % TUB.w), y = TUB.y + ((i * 263) % TUB.h); c.beginPath(); c.ellipse(x, y, 7, 4, i, 0, TAU); c.fill(); }
    // 金魚の影 → 金魚
    for (const f of this.fish) if (f.state === 'swim') this.drawFish(c, f.x + 10, f.y + 12, f.a, f, 1, true);
    for (const f of this.fish) if (f.state === 'swim') this.drawFish(c, f.x, f.y, f.a, f);
    // 光のゆらめき
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(220,245,255,.1)'; c.lineWidth = 3;
    for (let k = 0; k < 10; k++) {
      c.beginPath();
      for (let x = TUB.x; x <= TUB.x + TUB.w; x += 24) {
        const y = TUB.y + 20 + k * 58 + Math.sin(x / 60 + g.t * 1.1 + k * 2) * 12 + Math.sin(x / 23 - g.t * 0.9) * 5;
        if (x === TUB.x) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    for (const r of this.ripples) {
      const k = r.t / r.max;
      c.globalAlpha = (1 - k) * 0.7; c.strokeStyle = '#ffffff'; c.lineWidth = 3;
      c.beginPath(); c.arc(r.x, r.y, r.r * easeOutCubic(k) + 10, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    c.restore();
    // お椀
    this.drawBowl(c);
    // 飛んでいる金魚
    for (const f of this.flying) {
      const t = f.t, x = lerp(f.fx, BOWL.x, t), y = lerp(f.fy, BOWL.y, t) - Math.sin(t * Math.PI) * 180;
      this.drawFish(c, x, y, f.a + t * 8, f, 1 + Math.sin(t * Math.PI) * 0.3);
    }
    this.drawPoi(c);
  }

  drawFish(c, x, y, a, f, s = 1, shadow = false) {
    const L = f.len * 1.25 * s, wig = Math.sin(f.ph) * 0.35;
    c.save(); c.translate(x, y); c.rotate(a);
    if (shadow) { c.fillStyle = 'rgba(20,60,90,.22)'; c.beginPath(); c.ellipse(-L * 0.1, 0, L * 0.5, L * 0.2, 0, 0, TAU); c.fill(); c.restore(); return; }
    // 尾びれ（2枚、ひらひら）
    c.save(); c.translate(-L * 0.42, 0); c.rotate(wig);
    c.fillStyle = f.k === 'demekin' ? 'rgba(40,36,48,.85)' : f.k === 'gold' ? 'rgba(255,220,90,.85)' : 'rgba(255,90,40,.8)';
    if (f.k === 'kohaku') c.fillStyle = 'rgba(255,255,255,.85)';
    for (const sgn of [-1, 1]) {
      const fl = Math.sin(f.ph * 1.3 + sgn) * L * 0.05;
      c.beginPath(); c.moveTo(L * 0.04, 0);
      c.quadraticCurveTo(-L * 0.12, sgn * L * 0.34, -L * 0.52, sgn * L * 0.36 + fl);
      c.quadraticCurveTo(-L * 0.4, sgn * L * 0.12, -L * 0.46, sgn * L * 0.02);
      c.quadraticCurveTo(-L * 0.2, 0, L * 0.04, 0); c.fill();
    }
    c.restore();
    // 胸びれ
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (const sgn of [-1, 1]) { c.beginPath(); c.ellipse(L * 0.08, sgn * L * 0.17, L * 0.12, L * 0.05, sgn * (0.6 + wig * 0.5), 0, TAU); c.fill(); }
    // 体
    const bg = c.createLinearGradient(0, -L * 0.2, 0, L * 0.2);
    bg.addColorStop(0, f.body); bg.addColorStop(0.5, f.belly); bg.addColorStop(1, f.body);
    c.fillStyle = bg;
    c.beginPath(); c.ellipse(0, 0, L * 0.45, L * 0.2, 0, 0, TAU); c.fill();
    if (f.spot) { c.fillStyle = f.spot; c.beginPath(); c.ellipse(L * 0.12, -L * 0.03, L * 0.18, L * 0.13, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-L * 0.2, L * 0.04, L * 0.1, L * 0.08, 0, 0, TAU); c.fill(); }
    // 目
    if (f.eyes) { c.fillStyle = '#3a3444'; for (const sgn of [-1, 1]) { c.beginPath(); c.arc(L * 0.3, sgn * L * 0.17, L * 0.09, 0, TAU); c.fill(); } }
    c.fillStyle = '#111';
    for (const sgn of [-1, 1]) { c.beginPath(); c.arc(L * 0.32, sgn * L * (f.eyes ? 0.19 : 0.1), L * 0.035, 0, TAU); c.fill(); }
    // つや
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(L * 0.05, -L * 0.06, L * 0.22, L * 0.05, 0, 0, TAU); c.fill();
    if (f.k === 'gold') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 + 0.2 * Math.sin(f.ph);
      const gg = c.createRadialGradient(0, 0, 0, 0, 0, L * 0.8); gg.addColorStop(0, '#fff2a0'); gg.addColorStop(1, 'rgba(255,200,40,0)');
      c.fillStyle = gg; c.fillRect(-L, -L, L * 2, L * 2);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    c.restore();
  }

  drawBowl(c) {
    const b = BOWL;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(b.x + 10, b.y + 14, b.r + 8, b.r + 4, 0, 0, TAU); c.fill();
    const rim = c.createLinearGradient(b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r);
    rim.addColorStop(0, '#f4f6f8'); rim.addColorStop(0.5, '#9aa4ae'); rim.addColorStop(1, '#e0e4e8');
    c.fillStyle = rim; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
    c.fillStyle = '#7cc4e4'; c.beginPath(); c.arc(b.x, b.y, b.r - 12, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(b.x, b.y, b.r - 12, 0, TAU); c.clip();
    for (const f of this.bowl) this.drawFish(c, f.x, f.y, f.a, f, 0.62);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(b.x - 30, b.y - 40, 40, 12, -0.6, 0, TAU); c.fill();
    text(c, 'お椀', b.x, b.y - b.r - 24, { size: 28, font: FONT_BRUSH });
    text(c, `${this.bowl.length} 匹`, b.x, b.y + b.r + 30, { size: 30 });
  }

  drawPoi(c) {
    const poi = this.poi;
    if (!poi.show && !(poi.lifting > 0)) return;
    if (this.pois <= 0 && !poi.torn) return;
    const lift = poi.inWater ? 0 : 1;
    const x = poi.x - lift * 8, y = poi.y - lift * 14;
    // 影
    if (!poi.inWater) { c.fillStyle = 'rgba(0,30,60,.25)'; c.beginPath(); c.ellipse(poi.x + 14, poi.y + 16, POI_R, POI_R * 0.92, 0, 0, TAU); c.fill(); }
    // 持ち手
    c.save(); c.translate(x, y); c.rotate(0.75);
    rr(c, POI_R - 6, -10, 150, 20, 8); c.fillStyle = '#ff8fb8'; c.fill();
    c.restore();
    // 紙
    const wet = clamp(1 - poi.hp / 100, 0, 1);
    c.save(); c.beginPath(); c.arc(x, y, POI_R - 4, 0, TAU);
    if (!poi.torn) {
      c.fillStyle = poi.inWater ? `rgba(240,248,255,${0.32 - wet * 0.1})` : `rgba(255,255,255,${0.7 - wet * 0.3})`;
      c.fill();
      c.clip();
      for (const h of poi.holes) {
        c.fillStyle = 'rgba(70,140,190,.55)';
        c.beginPath(); c.arc(x + Math.cos(h.a) * h.d * POI_R, y + Math.sin(h.a) * h.d * POI_R, h.r, 0, TAU); c.fill();
      }
    } else {
      c.clip();
      c.fillStyle = 'rgba(255,255,255,.6)';
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * POI_R, y + Math.sin(a) * POI_R); c.lineTo(x + Math.cos(a + 0.3) * POI_R, y + Math.sin(a + 0.3) * POI_R); c.lineTo(x + Math.cos(a + 0.15) * POI_R * 0.6, y + Math.sin(a + 0.15) * POI_R * 0.6); c.fill(); }
    }
    c.restore();
    // 輪
    c.lineWidth = 9; c.strokeStyle = '#ff6fa8'; c.beginPath(); c.arc(x, y, POI_R, 0, TAU); c.stroke();
    c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x, y, POI_R + 1, Math.PI * 1.1, Math.PI * 1.6); c.stroke();
    if (poi.inWater && poi.still > 0.5) text(c, 'じっと…', x, y - POI_R - 20, { size: 22, color: '#d8f2ff' });
  }
}
