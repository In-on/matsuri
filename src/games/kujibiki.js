// くじ引き（千本引き）：束ねたひもの先から1本選んで、下に引っぱる。どの景品につながっているかは、引くまでわからない。
// 3回引ける。はずれなし。引いているあいだ、いろんな景品がゆれてドキドキ…。
import { VW, VH, TAU, clamp, lerp, rand, pick, rr, text, emoji, FONT_BRUSH, easeOutBack, easeOutCubic } from './engine.js';

const SHELF = [
  { name: 'ゲーム機', icon: '🎮', rank: '特賞', n: 1 },
  { name: 'ロボット', icon: '🤖', rank: '1等', n: 1 },
  { name: 'ラジコンヘリ', icon: '🚁', rank: '1等', n: 1 },
  { name: '水鉄砲', icon: '🔫', rank: '2等', n: 2 },
  { name: 'パズル', icon: '🧩', rank: '2等', n: 1 },
  { name: '光るヨーヨー', icon: '🪀', rank: '2等', n: 2 },
  { name: 'ビー玉', icon: '🔮', rank: '3等', n: 3 },
  { name: 'おもちゃの指輪', icon: '💍', rank: '3等', n: 3 },
  { name: '風鈴', icon: '🎐', rank: '3等', n: 2 },
  { name: 'ラムネ菓子', icon: '🍭', rank: '参加賞', n: 4 },
  { name: 'キャラメル', icon: '🍬', rank: '参加賞', n: 3 },
  { name: 'スーパーボール', icon: '⚾', rank: '参加賞', n: 3 },
];
const PTS = { 特賞: 100, '1等': 60, '2等': 30, '3等': 15, 参加賞: 5 };
const KNOT = { x: VW / 2, y: 420 };
const TAG_Y = 640;
const TRIES = 3;
const PULL = 210;

export default {
  id: 'kujibiki', title: 'くじ引き',
  how: ['下にたれているひもの札を1本選んで、下に引っぱろう。', 'ひもは途中で束ねてあるので、どの景品につながっているかは引くまでわからない！',
    '最後まで引くと、つながった景品が持ち上がる。3回引ける。はずれなし！'],
  controls: { touch: '札を押したまま、下に引っぱる', mouse: '札をクリックしたまま、下に引っぱる' },
  top: { name: 'ゲーム機', icon: '🎮' },
  create(g) { return new Kujibiki(g); },
};

class Kujibiki {
  constructor(g) {
    this.g = g;
    // 棚の景品の位置
    this.prizes = SHELF.map((s, i) => {
      const row = i < 6 ? 0 : 1, col = row ? i - 6 : i;
      return { ...s, x: 330 + col * 124, y: row ? 290 : 168, wob: 0, lift: 0 };
    });
    // ひも（札）と、つながる景品をくじ用に混ぜる
    const pool = [];
    this.prizes.forEach((p, i) => { for (let k = 0; k < p.n; k++) pool.push(i); });
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    this.tags = pool.map((pi, i) => ({ x: 170 + (i / (pool.length - 1)) * (VW - 340), pi, used: false, sway: rand(0, TAU) }));
    this.tries = TRIES;
    this.sel = null;
    this.reveal = null;
    this.suspense = 0;
    g.info(`あと ${this.tries} 回`);
  }

  pickTag(p) {
    let best = null, bd = 46;
    for (const t of this.tags) {
      if (t.used) continue;
      const d = Math.hypot(t.x - p.x, (TAG_Y + 20 - p.y) * 0.6);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  down(p) {
    if (this.reveal || this.tries <= 0 || this.sel) return;
    const t = this.pickTag(p);
    if (!t) return;
    this.sel = { tag: t, id: p.id, y0: p.y, pull: 0, done: false };
    this.g.sfx.select();
  }
  move(p) {
    this.hover = this.reveal || this.sel ? null : this.pickTag(p);
    const s = this.sel;
    if (!s || p.id !== s.id || s.done) return;
    const prev = s.pull;
    s.pull = clamp((p.y - s.y0) / PULL, 0, 1);
    if (Math.floor(s.pull * 8) > Math.floor(prev * 8)) {
      this.g.sfx.stretch(s.pull);
      // ドキドキ：ランダムな景品がゆれる（本物も混ぜる）
      for (let k = 0; k < 3; k++) pick(this.prizes).wob = 1;
      if (Math.random() < 0.5) this.prizes[s.tag.pi].wob = 1;
      if (Math.random() < 0.25) this.prizes[0].wob = 1;
    }
    if (s.pull >= 1) this.complete();
  }
  up(p) {
    const s = this.sel;
    if (!s || p.id !== s.id || s.done) return;
    this.sel = null;   // 途中で離したら、ひもは戻る（回数は減らない）
  }

  complete() {
    const g = this.g, s = this.sel;
    s.done = true;
    s.tag.used = true;
    this.tries--;
    const pr = this.prizes[s.tag.pi];
    this.reveal = { p: pr, t: 0, tag: s.tag };
    this.sel = null;
    g.sfx.sparkle();
    g.info(`あと ${this.tries} 回`);
  }

  finishReveal() {
    const g = this.g, r = this.reveal, pr = r.p;
    g.add(PTS[pr.rank]);
    g.win.push({ name: pr.name, icon: pr.icon, rank: pr.rank });
    const big = pr.rank === '特賞' || pr.rank === '1等';
    g.sfx.fanfare(big);
    g.fx.confetti(big ? 220 : 60);
    if (big) { g.fx.flash('#fff3c0', 0.6); g.fx.firework(300, 200); g.fx.firework(980, 220); }
  }

  update(dt, playing) {
    const g = this.g;
    for (const p of this.prizes) { p.wob = Math.max(0, p.wob - dt * 2.5); p.lift = Math.max(0, p.lift - dt); }
    const r = this.reveal;
    if (r) {
      const prev = r.t;
      r.t += dt;
      // 0〜0.7秒：つながった景品が棚から持ち上がる → 0.7〜1.3秒：真ん中へ → 2.8秒：おしまい
      if (prev < 0.7 && r.t >= 0.7) { g.sfx.good(4); g.fx.sparks(r.p.x, r.p.y, '#ffd34d', 20); }
      if (prev < 1.3 && r.t >= 1.3) { this.finishReveal(); g.fx.ring(VW / 2, 330, '#fff3c0', 40, 300, 0.6, 10); }
      if (r.t > 3.0) {
        this.reveal = null;
        if (this.tries <= 0 && playing) g.finish(0.4);
      }
    }
  }

  result() { return { line: 'はずれなし！ また引きにきてね' }; }

  // ------------------------------------------------------------ 描画
  draw(c) {
    const g = this.g;
    const bg = c.createLinearGradient(0, g.T, 0, g.B);
    bg.addColorStop(0, '#2a1e3a'); bg.addColorStop(1, '#140c1e');
    c.fillStyle = bg; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T);
    rr(c, VW / 2 - 150, 8, 300, 56, 12); c.fillStyle = '#f0bd22'; c.fill();
    text(c, 'くじ引き', VW / 2, 37, { size: 40, font: FONT_BRUSH, color: '#3a160a', stroke: '#fff3c0' });
    text(c, 'はずれなし', VW / 2 + 230, 38, { size: 26, color: '#ffe14d' });
    // 棚
    for (const y of [214, 336]) {
      c.fillStyle = '#7a4a24'; c.fillRect(260, y, VW - 520, 16);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(260, y + 16, VW - 520, 6);
    }
    // 景品
    const r = this.reveal;
    for (const p of this.prizes) {
      if (r && r.p === p && r.t > 0.2) continue;
      this.drawPrize(c, p, p.x + Math.sin(g.t * 40) * p.wob * 5, p.y - p.wob * 6, 1);
    }
    // 結び目より上のひも（どれがどれかはわからない）
    const s = this.sel, pull = s ? s.pull : 0;
    c.lineWidth = 1.5;
    for (const t of this.tags) {
      if (t.used) continue;
      const p = this.prizes[t.pi];
      const jig = Math.sin(g.t * 30 + t.sway) * pull * 4;
      c.strokeStyle = 'rgba(255,248,230,.35)';
      c.beginPath(); c.moveTo(p.x, p.y + 36); c.quadraticCurveTo(lerp(p.x, KNOT.x, 0.6) + jig, lerp(p.y, KNOT.y, 0.75), KNOT.x + (t.x - VW / 2) * 0.05, KNOT.y);
      c.stroke();
    }
    // 結び目
    c.fillStyle = '#c8261c'; c.beginPath(); c.ellipse(KNOT.x, KNOT.y, 46, 18, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffe14d'; c.font = `22px ${FONT_BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', KNOT.x, KNOT.y + 1);
    // 結び目より下のひもと札
    for (const t of this.tags) {
      if (t.used) continue;
      const sel = s && s.tag === t, hov = this.hover === t;
      const dy = sel ? pull * PULL * 0.6 : 0;
      const sway = Math.sin(g.t * 1.3 + t.sway) * 3;
      c.strokeStyle = sel ? '#fff6c0' : 'rgba(255,248,230,.55)'; c.lineWidth = sel ? 3 : 1.5;
      c.beginPath(); c.moveTo(KNOT.x + (t.x - VW / 2) * 0.05, KNOT.y + 10);
      if (sel) c.lineTo(t.x, TAG_Y + dy);
      else c.quadraticCurveTo(lerp(KNOT.x, t.x, 0.5), TAG_Y - 60, t.x + sway, TAG_Y);
      c.stroke();
      const tx = sel ? t.x : t.x + sway, ty = TAG_Y + dy;
      c.save(); c.translate(tx, ty); c.rotate(sel ? 0 : sway * 0.02);
      rr(c, -12, 0, 24, 44, 4); c.fillStyle = sel || hov ? '#ffe680' : '#f2e2a8'; c.fill();
      c.strokeStyle = '#b08a3a'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#c8261c'; c.font = `16px ${FONT_BRUSH}`; c.fillText('吉', 0, 22);
      c.restore();
    }
    if (s) {
      // 引っぱる量
      rr(c, VW - 120, 420, 30, 220, 15); c.fillStyle = 'rgba(10,6,20,.6)'; c.fill();
      rr(c, VW - 120, 420, 30, Math.max(30, 220 * pull), 15); c.fillStyle = '#ffd34d'; c.fill();
      text(c, '↓ 引いて！', s.tag.x, TAG_Y + 90 + pull * PULL * 0.6, { size: 24, color: '#ffe14d' });
    } else if (!r && g.playing) {
      text(c, '札を選んで、下に引っぱろう', VW / 2, 700, { size: 24, color: '#fff', alpha: 0.6 + 0.4 * Math.sin(g.t * 4) });
    }
    // 当たりの発表
    if (r) {
      const p = r.p;
      let x = p.x, y = p.y, sc = 1;
      if (r.t < 0.7) { y = p.y - easeOutCubic(r.t / 0.7) * 50; }
      else { const k = easeOutBack(Math.min(1, (r.t - 0.7) / 0.6)); x = lerp(p.x, VW / 2, k); y = lerp(p.y - 50, 330, k); sc = 1 + k * 1.6; }
      if (r.t > 1.3) {
        c.globalAlpha = Math.min(1, (r.t - 1.3) * 3) * 0.6; c.fillStyle = '#000'; c.fillRect(g.L, g.T, g.R - g.L, g.B - g.T); c.globalAlpha = 1;
        // 後光
        c.save(); c.translate(VW / 2, 330); c.rotate(g.t * 0.6);
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillStyle = `rgba(255,220,120,${0.12})`; c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -420); c.lineTo(40, -420); c.closePath(); c.fill(); }
        c.globalCompositeOperation = 'source-over'; c.restore();
      }
      this.drawPrize(c, p, x, y, sc, true);
      if (r.t > 1.3) {
        const k = easeOutBack(Math.min(1, (r.t - 1.3) / 0.4));
        c.save(); c.translate(VW / 2, 520); c.scale(k, k);
        text(c, p.rank, 0, 0, { size: 72, color: { 特賞: '#ffd34d', '1等': '#ff6b5a', '2等': '#6cb6ff', '3等': '#7ee08a', 参加賞: '#e0d8f0' }[p.rank] });
        text(c, `${p.name} ゲット！`, 0, 70, { size: 40 });
        c.restore();
      }
    }
  }

  drawPrize(c, p, x, y, sc, glow = false) {
    c.save(); c.translate(x, y); c.scale(sc, sc);
    if (glow) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5;
      const gr = c.createRadialGradient(0, 0, 10, 0, 0, 90); gr.addColorStop(0, '#fff0a0'); gr.addColorStop(1, 'rgba(255,200,60,0)');
      c.fillStyle = gr; c.fillRect(-90, -90, 180, 180);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    emoji(c, p.icon, 0, 0, 62);
    const col = { 特賞: '#ffd34d', '1等': '#ff6b5a', '2等': '#6cb6ff', '3等': '#7ee08a', 参加賞: '#c9bfd8' }[p.rank];
    rr(c, -30, 30, 60, 20, 6); c.fillStyle = col; c.fill();
    c.fillStyle = '#1a0d06'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.rank, 0, 41);
    c.restore();
  }
}
