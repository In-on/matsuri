// 実行時に描くテクスチャ（布の縞・看板の文字・提灯・お面・袋の絵柄など）。
import * as THREE from 'three';

export const FONT_SIGN = '"M PLUS 1p", "Hiragino Sans", "Yu Gothic", sans-serif';
export const FONT_BRUSH = '"Yuji Syuku", "Hiragino Mincho ProN", "Yu Mincho", serif';
export const FONT_ROUND = '"Zen Maru Gothic", "Hiragino Sans", sans-serif';

let aniso = 4;
let washi = null;
const cache = new Map();

export function setAnisotropy(n) { aniso = n; }
export function setWashi(img) { washi = img; }

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;   // glTF の UV（左上原点）に合わせる
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function memo(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function hashStr(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

// 布の汚れ・ムラ（縞の上に重ねる）
function grime(x, w, h, seed, amount = 0.12) {
  const r = rng(seed);
  for (let i = 0; i < 40; i++) {
    const gx = r() * w, gy = r() * h, rad = 20 + r() * 80;
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, rad);
    g.addColorStop(0, `rgba(40,25,10,${amount * r()})`);
    g.addColorStop(1, 'rgba(40,25,10,0)');
    x.fillStyle = g;
    x.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }
}

/** 縦縞の布。count 本の縞が U=0..1 に並ぶ。 */
export function stripes(c1, c2, count = 12, seed = 1) {
  return memo(`st${c1}${c2}${count}${seed}`, () => {
    const [c, x] = canvas(512, 256);
    const w = 512 / count;
    for (let i = 0; i < count; i++) {
      x.fillStyle = i % 2 ? c2 : c1;
      x.fillRect(Math.floor(i * w), 0, Math.ceil(w) + 1, 256);
    }
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(0,0,0,0.18)');
    g.addColorStop(0.3, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    grime(x, 512, 256, seed, 0.1);
    return tex(c, { repeat: true });
  });
}

/** 無地の布 */
export function plain(color, seed = 1) {
  return memo(`pl${color}${seed}`, () => {
    const [c, x] = canvas(256, 256);
    x.fillStyle = color; x.fillRect(0, 0, 256, 256);
    grime(x, 256, 256, seed, 0.14);
    return tex(c, { repeat: true });
  });
}

function drawIcon(x, kind, cx, cy, r) {
  x.save();
  x.translate(cx, cy);
  x.lineWidth = r * 0.12;
  switch (kind) {
    case 'target':
      for (let i = 4; i > 0; i--) {
        x.fillStyle = i % 2 ? '#d3241b' : '#ffffff';
        x.beginPath(); x.arc(0, 0, (r * i) / 4, 0, Math.PI * 2); x.fill();
      }
      break;
    case 'snow':
      x.strokeStyle = '#ffffff'; x.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        x.rotate(Math.PI / 3);
        x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -r); x.moveTo(0, -r * 0.55); x.lineTo(r * 0.25, -r * 0.8);
        x.moveTo(0, -r * 0.55); x.lineTo(-r * 0.25, -r * 0.8); x.stroke();
      }
      break;
    case 'fish':
      x.fillStyle = '#ff6a1a';
      x.beginPath(); x.ellipse(-r * 0.1, 0, r * 0.65, r * 0.38, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.moveTo(r * 0.45, 0); x.lineTo(r, -r * 0.45); x.lineTo(r, r * 0.45); x.closePath(); x.fill();
      x.fillStyle = '#111'; x.beginPath(); x.arc(-r * 0.45, -r * 0.08, r * 0.07, 0, 7); x.fill();
      break;
    case 'apple':
      x.fillStyle = '#c40d1e'; x.beginPath(); x.arc(0, r * 0.1, r * 0.75, 0, 7); x.fill();
      x.fillStyle = '#2f8a2a'; x.beginPath(); x.ellipse(r * 0.25, -r * 0.7, r * 0.3, r * 0.14, -0.5, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,0.5)'; x.beginPath(); x.ellipse(-r * 0.3, -r * 0.15, r * 0.14, r * 0.25, 0.4, 0, 7); x.fill();
      break;
    default:
      x.fillStyle = '#ffffff';
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
        x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      x.fill();
  }
  x.restore();
}

/** 屋台の看板（ビニール幕風） */
export function sign(text, { bg, fg, stroke = '#1a0d06', border = '#f5efe2', icon, sub } = {}) {
  return memo(`sign${text}${bg}${fg}${icon}${sub}`, () => {
    const W = 1024, H = 224;
    const [c, x] = canvas(W, H);
    x.fillStyle = border; x.fillRect(0, 0, W, H);
    x.fillStyle = bg; x.fillRect(12, 12, W - 24, H - 24);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.14)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.2)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const iconW = icon ? 200 : 0;
    let size = 160;
    x.font = `800 ${size}px ${FONT_SIGN}`;
    while (x.measureText(text).width > W - 110 - iconW && size > 50) { size -= 6; x.font = `800 ${size}px ${FONT_SIGN}`; }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const cx = (W - iconW) / 2 + (icon ? 30 : 0), cy = H / 2 + 6;
    x.lineJoin = 'round';
    // 画数の多い漢字がつぶれないよう、縁取りは細めにして影で立体感を出す
    x.fillStyle = 'rgba(0,0,0,0.45)'; x.fillText(text, cx + 5, cy + 6);
    x.lineWidth = size * 0.07; x.strokeStyle = stroke; x.strokeText(text, cx, cy);
    x.fillStyle = fg; x.fillText(text, cx, cy);
    if (icon) drawIcon(x, icon, W - 140, H / 2, 72);
    if (sub) {
      x.font = `34px ${FONT_ROUND}`; x.fillStyle = '#ffffff'; x.textAlign = 'left';
      x.fillText(sub, 34, 40);
    }
    grime(x, W, H, hashStr(text), 0.12);
    return tex(c);
  });
}

/** 門の扁額（木の板に墨文字） */
export function gateSign(text) {
  return memo(`gate${text}`, () => {
    const W = 1024, H = 236;
    const [c, x] = canvas(W, H);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5b3a22'); g.addColorStop(1, '#3b2314');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = rng(9);
    for (let i = 0; i < 60; i++) {
      x.strokeStyle = `rgba(20,10,4,${0.1 + r() * 0.2})`; x.lineWidth = 1 + r() * 3;
      const y = r() * H; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(300, y + r() * 10 - 5, 700, y + r() * 10 - 5, W, y); x.stroke();
    }
    x.strokeStyle = '#c9a25a'; x.lineWidth = 8; x.strokeRect(14, 14, W - 28, H - 28);
    x.font = `150px ${FONT_BRUSH}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#f3e1b6'; x.fillText(text, W / 2, H / 2 + 8);
    return tex(c);
  });
}

/** 提灯の和紙（祭の字入り）。kind: 'red' | 'white' */
export function lanternPaper(kind) {
  return memo(`lp${kind}`, () => {
    const W = 1024, H = 512;
    const [c, x] = canvas(W, H);
    x.fillStyle = kind === 'white' ? '#fff3dc' : '#e2391c';
    x.fillRect(0, 0, W, H);
    if (washi) { x.globalCompositeOperation = 'multiply'; x.drawImage(washi, 0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
    // 竹ひごの影
    for (let y = 0; y < H; y += 20) {
      x.fillStyle = 'rgba(60,20,0,0.18)'; x.fillRect(0, y, W, 3);
    }
    x.font = `260px ${FONT_BRUSH}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = kind === 'white' ? '#b81d14' : '#1d0c06';
    x.fillText('祭', W * 0.25, H * 0.52);
    x.fillText('祭', W * 0.75, H * 0.52);
    return tex(c);
  });
}

/** 立て看板・値札 */
export function card(text, sub = '') {
  return memo(`card${text}${sub}`, () => {
    const [c, x] = canvas(512, 288);
    x.fillStyle = '#fbf7ee'; x.fillRect(0, 0, 512, 288);
    x.strokeStyle = '#c8261c'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 264);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1a1410';
    let size = 96; x.font = `${size}px ${FONT_BRUSH}`;
    while (x.measureText(text).width > 450 && size > 30) { size -= 4; x.font = `${size}px ${FONT_BRUSH}`; }
    x.fillText(text, 256, sub ? 115 : 144);
    if (sub) { x.font = `62px ${FONT_BRUSH}`; x.fillStyle = '#c8261c'; x.fillText(sub, 256, 210); }
    return tex(c);
  });
}

/** のぼり旗（縦書き） */
export function nobori(text, bg, fg) {
  return memo(`nob${text}${bg}`, () => {
    const W = 160, H = 780;
    const [c, x] = canvas(W, H);
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = fg === '#fff8ec' ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.12)';
    x.fillRect(0, 0, W, 22); x.fillRect(0, H - 22, W, 22);
    const chars = [...text];
    const size = Math.min(120, (H - 90) / chars.length);
    x.font = `${size}px ${FONT_BRUSH}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg;
    chars.forEach((ch, i) => x.fillText(ch, W / 2, 60 + size / 2 + i * size));
    grime(x, W, H, hashStr(text), 0.1);
    return tex(c);
  });
}

/** かき氷の「氷」旗 */
export function kooriFlag() {
  return memo('koori', () => {
    const [c, x] = canvas(400, 512);
    x.fillStyle = '#f7f4ec'; x.fillRect(0, 0, 400, 512);
    x.fillStyle = '#c8261c'; x.fillRect(0, 0, 400, 40);
    x.fillStyle = '#1d5fb4';
    for (let k = 0; k < 3; k++) {
      x.beginPath(); x.moveTo(0, 512);
      for (let i = 0; i <= 400; i += 10) x.lineTo(i, 400 + k * 34 + Math.sin(i / 30 + k) * 14);
      x.lineTo(400, 512); x.closePath(); x.globalAlpha = 0.55 + k * 0.2; x.fill();
    }
    x.globalAlpha = 1;
    x.font = `260px ${FONT_BRUSH}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c8261c';
    x.fillText('氷', 200, 225);
    return tex(c);
  });
}

/** 射的の的 */
export function targetBoard() {
  return memo('target', () => {
    const [c, x] = canvas(256, 256);
    x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 256, 256);
    drawIcon(x, 'target', 128, 128, 110);
    return tex(c);
  });
}

/** 紅白幕（櫓の周り） */
export function kohaku() {
  return stripes('#c4161c', '#f4f1ea', 18, 77);
}

/** お面（輪郭の外は透明） */
export function mask(kind) {
  return memo(`mask${kind}`, () => {
    const S = 256;
    const [c, x] = canvas(S, S);
    const face = (fill, ears = false) => {
      x.fillStyle = fill;
      x.beginPath(); x.ellipse(128, 132, 104, 118, 0, 0, Math.PI * 2); x.fill();
      if (ears) {
        x.beginPath(); x.moveTo(40, 80); x.lineTo(60, 4); x.lineTo(108, 40); x.fill();
        x.beginPath(); x.moveTo(216, 80); x.lineTo(196, 4); x.lineTo(148, 40); x.fill();
      }
    };
    const shade = () => {
      const g = x.createRadialGradient(110, 100, 20, 128, 132, 130);
      g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'source-over';
    };
    const eye = (ex, ey, rx, ry, col = '#111') => { x.fillStyle = col; x.beginPath(); x.ellipse(ex, ey, rx, ry, 0, 0, 7); x.fill(); };
    switch (kind % 8) {
      case 0: // 狐
        face('#f8f4ec', true);
        x.strokeStyle = '#c8161c'; x.lineWidth = 7;
        x.beginPath(); x.moveTo(70, 112); x.quadraticCurveTo(95, 85, 118, 110); x.stroke();
        x.beginPath(); x.moveTo(186, 112); x.quadraticCurveTo(161, 85, 138, 110); x.stroke();
        eye(96, 118, 16, 5); eye(160, 118, 16, 5);
        x.fillStyle = '#c8161c'; x.beginPath(); x.moveTo(116, 200); x.lineTo(140, 200); x.lineTo(128, 214); x.fill();
        x.fillStyle = '#d4a017'; x.fillRect(108, 60, 40, 8);
        break;
      case 1: // おかめ
        face('#fbf1e6');
        x.fillStyle = '#111'; x.fillRect(40, 18, 176, 30);
        eye(96, 120, 14, 4); eye(160, 120, 14, 4);
        x.fillStyle = 'rgba(230,80,90,0.6)'; x.beginPath(); x.arc(78, 168, 22, 0, 7); x.arc(178, 168, 22, 0, 7); x.fill();
        x.fillStyle = '#c8161c'; x.beginPath(); x.ellipse(128, 196, 12, 7, 0, 0, 7); x.fill();
        break;
      case 2: // ひょっとこ
        face('#f0cfa4');
        x.fillStyle = '#2d55a0'; x.fillRect(30, 20, 196, 36);
        x.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(48 + i * 32, 38, 6, 0, 7); x.fill(); }
        eye(92, 118, 16, 14, '#fff'); eye(92, 118, 7, 7); eye(166, 122, 11, 9, '#fff'); eye(166, 122, 5, 5);
        x.fillStyle = '#7a2a18'; x.beginPath(); x.arc(170, 196, 16, 0, 7); x.fill();
        x.fillStyle = '#222'; x.beginPath(); x.arc(170, 196, 7, 0, 7); x.fill();
        break;
      case 3: // 鬼
        face('#c0261a');
        x.fillStyle = '#e8c357';
        x.beginPath(); x.moveTo(62, 60); x.lineTo(50, 0); x.lineTo(88, 44); x.fill();
        x.beginPath(); x.moveTo(194, 60); x.lineTo(206, 0); x.lineTo(168, 44); x.fill();
        x.strokeStyle = '#111'; x.lineWidth = 10;
        x.beginPath(); x.moveTo(66, 90); x.lineTo(116, 108); x.moveTo(190, 90); x.lineTo(140, 108); x.stroke();
        eye(96, 124, 16, 10, '#f4d23a'); eye(160, 124, 16, 10, '#f4d23a'); eye(96, 124, 5, 8); eye(160, 124, 5, 8);
        x.fillStyle = '#3a0a06'; x.fillRect(84, 186, 88, 26);
        x.fillStyle = '#fff'; x.beginPath(); x.moveTo(92, 186); x.lineTo(102, 210); x.lineTo(110, 186); x.moveTo(146, 186); x.lineTo(154, 210); x.lineTo(164, 186); x.fill();
        break;
      case 4: // 天狗
        face('#b5241b');
        x.fillStyle = '#eee'; x.fillRect(64, 86, 50, 10); x.fillRect(142, 86, 50, 10);
        eye(92, 116, 14, 8, '#f4d23a'); eye(164, 116, 14, 8, '#f4d23a'); eye(92, 116, 5, 6); eye(164, 116, 5, 6);
        x.fillStyle = '#d33a2c'; x.beginPath(); x.ellipse(128, 150, 20, 44, 0, 0, 7); x.fill();
        x.fillStyle = '#eee'; x.beginPath(); x.ellipse(128, 222, 40, 18, 0, 0, Math.PI); x.fill();
        break;
      case 5: // 猫
        face('#f6f2ea', true);
        x.fillStyle = '#f2a1b0'; x.beginPath(); x.moveTo(56, 70); x.lineTo(64, 22); x.lineTo(96, 48); x.fill();
        x.beginPath(); x.moveTo(200, 70); x.lineTo(192, 22); x.lineTo(160, 48); x.fill();
        eye(96, 128, 13, 16); eye(160, 128, 13, 16);
        x.fillStyle = '#e07a8a'; x.beginPath(); x.moveTo(120, 160); x.lineTo(136, 160); x.lineTo(128, 170); x.fill();
        x.strokeStyle = '#333'; x.lineWidth = 3;
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(128 + s * 30, 168 + i * 8); x.lineTo(128 + s * 90, 160 + i * 14); x.stroke(); }
        break;
      case 6: // ヒーロー風（特定の作品ではない）
        face('#2b62c6');
        x.fillStyle = '#c8161c'; x.fillRect(118, 14, 20, 110);
        x.fillStyle = '#111'; x.beginPath(); x.ellipse(128, 132, 84, 34, 0, 0, 7); x.fill();
        x.fillStyle = 'rgba(120,200,255,0.8)'; x.beginPath(); x.ellipse(100, 126, 22, 10, 0, 0, 7); x.ellipse(156, 126, 22, 10, 0, 0, 7); x.fill();
        x.fillStyle = '#d9dde4'; x.fillRect(96, 186, 64, 20);
        break;
      default: // うさぎ
        face('#fbfbfb');
        x.beginPath(); x.ellipse(88, 30, 18, 46, -0.2, 0, 7); x.ellipse(168, 30, 18, 46, 0.2, 0, 7); x.fill();
        x.fillStyle = '#f5a7c0'; x.beginPath(); x.ellipse(88, 34, 8, 30, -0.2, 0, 7); x.ellipse(168, 34, 8, 30, 0.2, 0, 7); x.fill();
        eye(98, 128, 10, 13, '#c8161c'); eye(158, 128, 10, 13, '#c8161c');
        x.fillStyle = 'rgba(240,120,150,0.5)'; x.beginPath(); x.arc(80, 168, 16, 0, 7); x.arc(176, 168, 16, 0, 7); x.fill();
    }
    shade();
    const t = tex(c);
    return t;
  });
}

/** わたあめの袋の絵柄 */
export function bag(kind) {
  return memo(`bag${kind}`, () => {
    const [c, x] = canvas(256, 384);
    const cols = [['#ff8fc0', '#ffe3f0'], ['#6ec6ff', '#e0f4ff'], ['#ffd34d', '#fff6d6'], ['#9be37b', '#eafbe0'], ['#c49bff', '#f1e7ff']][kind % 5];
    const g = x.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, cols[1]); g.addColorStop(1, cols[0]);
    x.fillStyle = g; x.fillRect(0, 0, 256, 384);
    x.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 18; i++) { x.beginPath(); x.arc((i * 53) % 256, (i * 97) % 384, 6 + (i % 3) * 4, 0, 7); x.fill(); }
    x.save(); x.translate(128, 210);
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(0, 0, 78, 0, 7); x.fill();
    const face = ['#f6c89a', '#ffffff', '#ffe27a', '#b98a5c', '#ffffff'][kind % 5];
    x.fillStyle = face; x.beginPath(); x.arc(0, 0, 64, 0, 7); x.fill();
    x.beginPath(); x.arc(-48, -48, 22, 0, 7); x.arc(48, -48, 22, 0, 7); x.fill();
    x.fillStyle = '#222'; x.beginPath(); x.arc(-22, -6, 8, 0, 7); x.arc(22, -6, 8, 0, 7); x.fill();
    x.fillStyle = '#f08aa0'; x.beginPath(); x.arc(-38, 18, 10, 0, 7); x.arc(38, 18, 10, 0, 7); x.fill();
    x.strokeStyle = '#222'; x.lineWidth = 4; x.beginPath(); x.arc(0, 14, 12, 0.2, Math.PI - 0.2); x.stroke();
    x.restore();
    x.font = `800 44px ${FONT_SIGN}`; x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.strokeStyle = cols[0]; x.lineWidth = 8;
    x.strokeText('わたあめ', 128, 66); x.fillText('わたあめ', 128, 66);
    // 透明ビニールのハイライト
    const h = x.createLinearGradient(0, 0, 256, 0);
    h.addColorStop(0, 'rgba(255,255,255,0.0)'); h.addColorStop(0.2, 'rgba(255,255,255,0.35)'); h.addColorStop(0.3, 'rgba(255,255,255,0)');
    x.fillStyle = h; x.fillRect(0, 0, 256, 384);
    return tex(c);
  });
}

/** 湯気のやわらかい粒 */
export function soft() {
  return memo('soft', () => {
    const [c, x] = canvas(64, 64);
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return tex(c);
  });
}
