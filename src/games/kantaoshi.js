// 缶倒し：ボールを投げて、台に積んだ缶を全部倒す。3回戦、各3球。
// 下の段に当てると上の缶も崩れる。飛んだ缶がほかの缶に当たって連鎖することも。少ない球で全部倒すとボーナス！
// 3回戦目には、重い金色の缶が混じる。
import { VW, VH, TAU, clamp, lerp, rand, rr, text, FONT_BRUSH, easeOutCubic } from './engine.js';

const TABLE = { x0: 330, x1: 950, y: 520 };
const CW = 62, CH = 96;
const BALLS = 3;
const ORIGIN = { x: VW / 2, y: 780 };
const ROUNDS = [
  { rows: [3, 2, 1] },
  { rows: [4, 3, 2, 1] },
  { rows: [4, 3, 2, 1], heavy: [1, 2] },
];
const LABELS = [['#d8261c', '祭'], ['#1d5fb4', '★'], ['#1e9a4a', '夏'], ['#f0a020', '缶'], ['#8a3ac0', '◎']];

export default {
  id: 'kantaoshi', title: '缶倒し',
  how: ['画面を押したまま手前に引いて、離すとボールが飛ぶ。', '引く向きと長さで、ねらう場所が決まる。黄色の印が当たる場所。',
    '3球のうちに、缶を全部「台から落とそう」。台の上に倒れただけの缶は、もう一度当てて落とす。', '少ない球で全部落とすとボーナス！ 3回戦目には重い金色の缶がある。'],
  controls: { touch: '指で押したまま手前に引いて、離して投げる', mouse: 'クリックしたまま手前に引いて、離して投げる' },
  ranks: [
    { min: 320, rank: '特賞', name: 'ラジコンヘリ', icon: '🚁' },
    { min: 250, rank: '1等', name: 'サッカーボール', icon: '⚽' },
    { min: 170, rank: '2等', name: '水風船セット', icon: '🎈' },
    { min: 80, rank: '3等', name: 'スーパーボール', icon: '🔮' },
    { min: 0, rank: '参加賞', name: '駄菓子', icon: '🍘' },
  ],
  create(g) { return new Kantaoshi(g); },
};

class Kantaoshi {
  constructor(g) {
    this.g = g;
    this.round = 0;
    this.setup();
  }

  setup() {
    const R = ROUNDS[this.round];
    this.cans = [];
    let y = TABLE.y, id = 0;
    R.rows.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const heavy = R.heavy && row === 0 && R.heavy.includes(i);
        const lab = LABELS[(id * 3 + row) % LABELS.length];
        this.cans.push({ id: id++, row, x: VW / 2 + (i - (n - 1) / 2) * (CW + 3), y, z: 0.35, a: 0, vx: 0, vy: 0, vz: 0, va: 0, state: 'stand', heavy,
          col: heavy ? '#d9a521' : lab[0], mark: heavy ? '重' : lab[1], rest: 0 });
      }
      y -= CH + 1;
    });
    // 支え：すぐ下の段で、横に重なっている缶
    for (const c of this.cans) c.under = this.cans.filter((o) => o.row === c.row - 1 && Math.abs(o.x - c.x) < CW);
    this.balls = BALLS;
    this.ball = null;
    this.pull = null;
    this.settle = 0;
    this.roundOver = false;
    this.g.info(`${this.round + 1}回戦 ・ ボール ${'●'.repeat(this.balls)}`);
  }

  aim(pull) {
    const dx = pull.x - pull.x0, dy = pull.y - pull.y0;
    const t = this.g.t, wob = Math.min(1, Math.hypot(dx, dy) / 300);
    return { x: clamp(VW / 2 - dx * 1.9, 120, VW - 120) + Math.sin(t * 2.3) * 8 * wob, y: clamp(640 - dy * 1.55, 90, 640) + Math.cos(t * 3.1) * 7 * wob, len: Math.hypot(dx, dy) };
  }

  down(p) { if (!this.ball && this.balls > 0 && !this.roundOver && !this.pull) { this.pull = { id: p.id, x0: p.x, y0: p.y, x: p.x, y: p.y }; this.g.sfx.tap(); } }
  move(p) {
    if (!this.pull || p.id !== this.pull.id) return;
    const prev = this.aim(this.pull).len;
    this.pull.x = p.x; this.pull.y = p.y;
    if (Math.floor(this.aim(this.pull).len / 45) !== Math.floor(prev / 45)) this.g.sfx.stretch(clamp(prev / 300, 0, 1));
  }
  up(p) {
    if (!this.pull || p.id !== this.pull.id) return;
    const a = this.aim(this.pull);
    this.pull = null;
    if (a.len < 30) return;
    this.balls--;
    this.ball = { x: a.x, y: a.y, t: 0, spin: rand(-10, 10) };
    this.g.sfx.whoosh(1.2);
    this.g.info(`${this.round + 1}回戦 ・ ボール ${'●'.repeat(this.balls)}${'○'.repeat(BALLS - this.balls)}`);
  }

  impact(tx, ty) {
    const g = this.g;
    let hit = false;
    for (const c of this.cans) {
      if (c.state !== 'stand') continue;
      if (tx > c.x - CW / 2 - 10 && tx < c.x + CW / 2 + 10 && ty < c.y + 10 && ty > c.y - CH - 10) {
        const u = clamp((c.x - tx) / (CW / 2 + 10), -1, 1);
        const p = c.heavy ? 0.55 : 1;
        this.knock(c, u * 340 * p + rand(-60, 60), -rand(260, 460) * p, u * 9 + rand(-4, 4), rand(1.6, 2.6) * p * (1 - Math.abs(u) * 0.5));
        hit = true;
      }
    }
    // 台の上に倒れている缶（横向き）
    for (const c of this.cans) {
      if (c.state !== 'lie') continue;
      if (Math.abs(tx - c.x) < CH / 2 + 14 && ty < c.y + 10 && ty > c.y - CW - 14) {
        const u = clamp((c.x - tx) / (CH / 2 + 14), -1, 1);
        c.state = 'fly'; c.vx = (u >= 0 ? 1 : -1) * rand(200, 460); c.vy = -rand(200, 360); c.va = rand(-10, 10); c.vz = rand(1.4, 2.2);
        hit = true;
      }
    }
    if (hit) {
      g.sfx.can(1.2);
      g.fx.shake(10);
      g.fx.sparks(tx, ty, '#fff3c0', 14);
      g.fx.ring(tx, ty, '#fff', 8, 70, 0.35, 6);
      g.freeze(0.06);
      this.ball.bx = tx; this.ball.by = ty; this.ball.bounce = 0;
    } else {
      g.sfx.puff();
      g.fx.burst(tx, ty, { n: 8, colors: ['#5a3a50', '#8a6a80'], speed: [40, 140], size: [3, 6], life: [0.3, 0.6], g: 400 });
      if (ty > TABLE.y - 60 && tx > TABLE.x0 && tx < TABLE.x1) g.fx.pop(tx, ty - 40, 'おしい！', { color: '#ffd0a0', size: 32 });
    }
  }

  knock(c, vx, vy, va, vz = 0.5) {
    if (c.state !== 'stand') return;
    c.state = 'fly'; c.vx = vx; c.vy = vy; c.va = va; c.vz = vz;
  }

  update(dt, playing) {
    const g = this.g;
    if (this.ball) {
      const b = this.ball;
      if (b.bx === undefined) {
        b.t += dt / 0.42;
        if (b.t >= 1) this.impact(b.x, b.y);
      } else {
        b.bounce += dt;
        if (b.bounce > 0.7) this.ball = null;
      }
    }
    for (const c of this.cans) {
      if (c.state === 'stand') {
        // 支えがなくなったら、崩れ落ちる
        if (c.under.length && c.under.some((o) => o.state !== 'stand')) {
          const away = c.under.find((o) => o.state !== 'stand');
          c.state = 'fly'; c.vx = (c.x - away.x) * 4 + rand(-60, 60); c.vy = -rand(20, 90); c.va = rand(-5, 5); c.vz = rand(-0.1, 0.6);
          g.sfx.can(0.7);
        }
        continue;
      }
      if (c.state === 'gone') continue;
      if (c.state === 'lie') {
        // 台の上を転がって止まる。端から出たら落ちる
        c.x += c.vx * dt; c.vx *= Math.exp(-2.5 * dt); c.a += c.vx * dt / 30;
        if (c.x < TABLE.x0 || c.x > TABLE.x1) { c.state = 'drop'; c.vy = 0; this.dropped(c); }
        continue;
      }
      c.vy += 1500 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; c.z += c.vz * dt;
      // 台の奥から落ちた
      if (c.state === 'fly' && c.z > 1 && c.y > TABLE.y) { c.state = 'behind'; this.dropped(c); }
      // 台の上で跳ねる
      if (c.state === 'fly' && c.z >= 0 && c.z <= 1 && c.x > TABLE.x0 && c.x < TABLE.x1 && c.y > TABLE.y && c.y - c.vy * dt <= TABLE.y + 2) {
        c.vz *= 0.3;
        c.y = TABLE.y; c.vy *= -0.32; c.vx *= 0.7; c.va *= 0.7;
        if (Math.abs(c.vy) > 80) g.sfx.can(0.4);
        if (Math.abs(c.vy) < 90) { c.vy = 0; c.state = 'lie'; c.y = TABLE.y; c.vx *= 0.8; c.a = Math.round(c.a / Math.PI - 0.5) * Math.PI + Math.PI / 2; }
      }
      if (c.y > TABLE.y + 10 && c.state === 'fly') { c.state = 'drop'; this.dropped(c); }
      if (c.y > VH + 40 || (c.state === 'behind' && c.y > TABLE.y + CH + 40)) { c.state = 'gone'; g.sfx.thud(0.3); }
      // 飛んでいる缶が、立っている缶に当たると連鎖
      if (Math.hypot(c.vx, c.vy) > 220) {
        for (const o of this.cans) {
          if (o.state !== 'stand' || o === c) continue;
          if (Math.abs(o.x - c.x) < CW * 0.85 && c.y > o.y - CH && c.y - CH < o.y) {
            if (o.heavy && Math.hypot(c.vx, c.vy) < 520) continue;
            this.knock(o, c.vx * 0.6 + rand(-40, 40), -rand(120, 280), rand(-6, 6), rand(0.4, 1.5));
            c.vx *= 0.5;
            g.sfx.can(0.8);
            g.fx.sparks(o.x, o.y - CH / 2, '#ffe9b0', 8);
            g.fx.pop(o.x, o.y - CH - 30, '連鎖！', { color: '#ffd34d', size: 30 });
          }
        }
      }
    }
    if (!playing || this.roundOver) return;
    const standing = this.cans.filter((c) => c.state === 'stand' || c.state === 'lie').length;
    const moving = this.ball || this.cans.some((c) => c.state === 'fly' || c.state === 'drop' || c.state === 'behind' || (c.state === 'lie' && Math.abs(c.vx) > 15));
    if (standing === 0 && !this.ball) this.endRound(true);
    else if (this.balls === 0 && !moving) { this.settle += dt; if (this.settle > 0.5) this.endRound(false); }
  }

  endRound(all) {
    const g = this.g;
    this.roundOver = true;
    if (all) {
      const used = BALLS - this.balls;
      const bonus = [0, 100, 50, 20][used];
      const label = ['', '一発！パーフェクト！', '2球でパーフェクト！', 'パーフェクト！'][used];
      g.add(bonus, VW / 2, 300, { label: `${label} +${bonus}`, color: '#ffd34d' });
      g.fx.confetti(used === 1 ? 160 : 80);
      g.sfx.good(used === 1 ? 7 : 5);
      if (used === 1) { g.fx.flash('#fff3c0', 0.4); g.sfx.fanfare(false); }
    } else {
      const left = this.cans.filter((c) => c.state === 'stand' || c.state === 'lie').length;
      g.fx.pop(VW / 2, 300, `のこり ${left} 本…`, { color: '#ffd0a0', size: 48 });
      g.sfx.miss();
    }
    setTimeout(() => {
      if (!this.g.playing) return;
      if (this.round >= ROUNDS.length - 1) { this.g.finish(0.3); return; }
      this.round++;
      this.setup();
      this.g.fx.pop(VW / 2, VH / 2 - 60, `${this.round + 1}回戦！`, { size: 72, life: 1.2 });
      this.g.sfx.select();
    }, 1800);
  }

  dropped(c) {
    this.g.add(10, clamp(c.x, TABLE.x0 + 20, TABLE.x1 - 20), TABLE.y + 60, { label: '落ちた！+10', color: '#fff' });
  }

  result() {
    return { line: this.g.score >= 250 ? 'すごい腕前！' : this.g.score >= 150 ? 'なかなかの命中率！' : 'また挑戦してね' };
  }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    const bg = c.createLinearGradient(0, g.T, 0, g.B);
    bg.addColorStop(0, '#1a1024'); bg.addColorStop(1, '#3a2030');
    c.fillStyle = bg; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    // 背面の幕（黒地に黄色の縁）
    c.fillStyle = '#26182e'; c.fillRect(TABLE.x0 - 140, 90, TABLE.x1 - TABLE.x0 + 280, TABLE.y - 60);
    c.strokeStyle = '#f0bd22'; c.lineWidth = 6; c.strokeRect(TABLE.x0 - 140, 90, TABLE.x1 - TABLE.x0 + 280, TABLE.y - 60);
    rr(c, VW / 2 - 150, 16, 300, 60, 12); c.fillStyle = '#f0bd22'; c.fill();
    text(c, '缶 倒 し', VW / 2, 47, { size: 40, font: FONT_BRUSH, color: '#3a160a', stroke: '#fff3c0' });
    // スポットライト
    c.globalCompositeOperation = 'lighter';
    const sp = c.createRadialGradient(VW / 2, TABLE.y - 120, 20, VW / 2, TABLE.y - 120, 420);
    sp.addColorStop(0, 'rgba(255,220,150,.22)'); sp.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = sp; c.fillRect(VW / 2 - 420, TABLE.y - 540, 840, 840);
    c.globalCompositeOperation = 'source-over';
    // 台の奥へ落ちていく缶（台の前面より後ろに描く）
    for (const k of this.cans) if (k.state === 'behind') this.drawCan(c, k);
    // 台
    c.fillStyle = '#a01e1e'; c.fillRect(TABLE.x0, TABLE.y, TABLE.x1 - TABLE.x0, 200);
    c.fillStyle = '#c42a24'; c.fillRect(TABLE.x0, TABLE.y, TABLE.x1 - TABLE.x0, 10);
    c.fillStyle = 'rgba(0,0,0,.25)';
    for (let x = TABLE.x0 + 30; x < TABLE.x1; x += 60) c.fillRect(x, TABLE.y + 12, 3, 190);
    // 缶の影
    for (const k of this.cans) if (k.state === 'stand' && k.row === 0) { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(k.x + 6, TABLE.y + 4, CW * 0.55, 7, 0, 0, TAU); c.fill(); }
    // 缶（後ろの段から）
    const order = [...this.cans].sort((a, b) => b.z - a.z || b.row - a.row);
    // 横に倒れた缶は、回転の中心を台の上に合わせて描く
    for (const k of order) if (k.state !== 'gone' && k.state !== 'behind') this.drawCan(c, k);
    // ボール
    const b = this.ball;
    if (b) {
      if (b.bx === undefined) {
        const t = b.t, x = lerp(ORIGIN.x, b.x, t), y = lerp(ORIGIN.y, b.y, t) - Math.sin(t * Math.PI) * 90, r = lerp(46, 22, easeOutCubic(t));
        this.drawBall(c, x, y, r, t * b.spin);
      } else {
        const k = b.bounce / 0.7;
        this.drawBall(c, b.bx + k * 60, b.by + k * k * 300, 22, b.bounce * 10, 1 - k);
      }
    }
    // ねらい
    if (this.pull) {
      const a = this.aim(this.pull);
      if (a.len >= 30) {
        c.setLineDash([8, 12]); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.beginPath();
        for (let i = 0; i <= 16; i++) { const t = i / 16, x = lerp(ORIGIN.x, a.x, t), y = lerp(ORIGIN.y, a.y, t) - Math.sin(t * Math.PI) * 90; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke(); c.setLineDash([]);
        c.strokeStyle = '#ffe14d'; c.lineWidth = 4; c.beginPath(); c.arc(a.x, a.y, 24, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(a.x - 34, a.y); c.lineTo(a.x + 34, a.y); c.moveTo(a.x, a.y - 34); c.lineTo(a.x, a.y + 34); c.stroke();
      }
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(this.pull.x0, this.pull.y0); c.lineTo(this.pull.x, this.pull.y); c.stroke();
    }
    // 手元のボール
    for (let i = 0; i < this.balls; i++) this.drawBall(c, 120 + i * 70, 660, 28, 0);
    text(c, `${this.round + 1}回戦`, VW - 130, 140, { size: 40, color: '#ffe14d' });
  }

  drawCan(c, k) {
    const zz = clamp(k.z, -0.3, 1.4) - 0.35, sc = 1 - zz * 0.12;
    c.save(); c.translate(k.x, k.y - zz * 30 - (k.state === 'lie' ? CW / 2 : CH / 2) * sc); c.rotate(k.a); c.scale(sc, sc);
    const w = CW, h = CH;
    const mg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    mg.addColorStop(0, '#8a8f96'); mg.addColorStop(0.25, '#f4f6f8'); mg.addColorStop(0.55, '#b8bec6'); mg.addColorStop(1, '#6a7078');
    c.fillStyle = mg; c.fillRect(-w / 2, -h / 2, w, h);
    // ラベル
    c.fillStyle = k.col; c.fillRect(-w / 2, -h * 0.3, w, h * 0.6);
    const lg = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    lg.addColorStop(0, 'rgba(0,0,0,.35)'); lg.addColorStop(0.3, 'rgba(255,255,255,.3)'); lg.addColorStop(0.6, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,.35)');
    c.fillStyle = lg; c.fillRect(-w / 2, -h * 0.3, w, h * 0.6);
    c.fillStyle = '#fff'; c.font = `${h * 0.32}px ${FONT_BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k.mark, 0, 2);
    // 上下のふち
    c.fillStyle = '#d8dce0'; c.beginPath(); c.ellipse(0, -h / 2, w / 2, 7, 0, 0, TAU); c.fill();
    c.fillStyle = '#9aa0a8'; c.beginPath(); c.ellipse(0, -h / 2, w / 2 - 6, 4, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-w / 2, h / 2 - 5, w, 5);
    if (k.heavy) { c.strokeStyle = '#fff3a0'; c.lineWidth = 3; c.strokeRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4); }
    c.restore();
  }

  drawBall(c, x, y, r, rot, alpha = 1) {
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(rot);
    const g = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c8c0b0');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = '#d0302a'; c.lineWidth = Math.max(1.5, r * 0.08);
    c.beginPath(); c.arc(-r * 1.2, 0, r * 0.9, -0.7, 0.7); c.stroke();
    c.beginPath(); c.arc(r * 1.2, 0, r * 0.9, Math.PI - 0.7, Math.PI + 0.7); c.stroke();
    c.restore();
  }
}
