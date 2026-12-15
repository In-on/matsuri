// エントリーポイント：レンダラー・照明・ポストエフェクトを用意し、通り・屋台・プレイヤーを組み立てる。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { LAYOUT, STALLS, NOBORI_TEXTS } from './config.js';
import { STALL_TYPES } from './stalls/stallTypes.js';
import { Assets } from './assets.js';
import * as T from './textures.js';
import { LanternSystem } from './world/lanterns.js';
import { Street } from './world/street.js';
import { buildSky, MOON_DIR } from './world/sky.js';
import { StallManager } from './stalls/StallManager.js';
import { Colliders } from './systems/colliders.js';
import { FirstPersonController } from './player/FirstPersonController.js';
import { setupTouch } from './player/touch.js';
import { view, goFullscreenLandscape } from './viewport.js';
import { Hud } from './systems/hud.js';
import { Interaction } from './systems/interaction.js';
import { Audio } from './systems/audio.js';
import { GameHost } from './games/engine.js';
import { Sfx } from './games/sfx.js';
import { PrizeBag } from './games/prizes.js';
import { GAMES } from './games/index.js';

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');
const hud = new Hud();

async function loadFonts() {
  const words = [...Object.values(STALL_TYPES).flatMap((t) => [t.label, t.sign.sub || '', ...t.price]), ...NOBORI_TEXTS.map((n) => n.text),
    '夏祭り広場氷祭わたあめ0123456789円'].join('');
  const fams = ['800 64px "M PLUS 1p"', '64px "Dela Gothic One"', '64px "Yuji Syuku"', '700 64px "Zen Maru Gothic"'];
  await Promise.race([
    Promise.all(fams.map((f) => document.fonts.load(f, words).catch(() => {}))),
    new Promise((r) => setTimeout(r, 5000)),
  ]);
}

hud.setLoading('文字を読み込み中…');
await loadFonts();

// ---------------------------------------------------------------- renderer
// 軽さ優先：スマホは解像度 1 倍・影なし、PC も解像度は 1.25 倍まで。
// アンチエイリアスはポストエフェクトの描画先（下の composer）でかける。
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1 : 1.25));
renderer.setSize(view.w, view.h);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;   // 影は、プレイヤーがある程度動いたときだけ描き直す
document.getElementById('app').append(renderer.domElement);
T.setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0d0a1a, 0.02);
scene.background = new THREE.Color(0x05060f);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.1;

const camera = new THREE.PerspectiveCamera(isTouch ? 74 : 68, view.w / view.h, 0.05, 600);

// ---------------------------------------------------------------- assets & world
const assets = new Assets();
await assets.load((p) => hud.setLoading(`会場を準備中… ${Math.round(p * 100)}%`), Math.min(8, renderer.capabilities.getMaxAnisotropy()));
T.setWashi(assets.images.washi);
hud.setLoading('屋台を組み立て中…');
await new Promise((r) => setTimeout(r, 30));

scene.add(new THREE.HemisphereLight(0x3a4a80, 0x1a1008, 0.4));
const moon = new THREE.DirectionalLight(0xa8b8ff, 0.55);
moon.castShadow = !isTouch;
moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 120 });
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.03;
scene.add(moon, moon.target);

const sky = buildSky(scene);
const colliders = new Colliders();
const lanterns = new LanternSystem(assets);
const street = new Street(scene, assets, lanterns, colliders);
const stalls = new StallManager(scene, assets, colliders);
for (const def of STALLS) stalls.add(def);
lanterns.build(scene);

// ---------------------------------------------------------------- player
const { barrierZ, fenceX, entranceGateZ } = LAYOUT;
const controller = new FirstPersonController(camera, renderer.domElement, colliders, {
  bounds(p) {
    // 広場は準備中：鎖の手前までしか進めない
    p.x = THREE.MathUtils.clamp(p.x, -fenceX + 0.4, fenceX - 0.4);
    p.z = THREE.MathUtils.clamp(p.z, barrierZ + 1.3, 13.5);
  },
});
controller.setPose(0, LAYOUT.startZ, 0);

const audio = new Audio();
controller.onStep = (running) => audio.step(running);
const soundBtn = document.getElementById('sound');
const showSound = () => { soundBtn.textContent = audio.muted ? '×' : '♪'; soundBtn.style.opacity = audio.muted ? 0.6 : 1; };
showSound();
const toggleSound = () => { audio.start(); audio.setMuted(!audio.muted); showSound(); };
soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });
addEventListener('keydown', (e) => { if (e.code === 'KeyM') toggleSound(); });

// ---------------------------------------------------------------- minigames & prizes
const bag = new PrizeBag();
const sfx = new Sfx(audio);
let touchCtl = null;
const pausePlayer = () => {
  controller.enabled = false; controller.keys.clear(); controller.vel.set(0, 0, 0);
  controller.stick.x = controller.stick.y = 0; controller.stick.run = false;
  touchCtl?.reset();
  controller.unlock();
};
const resumePlayer = () => {
  controller.enabled = true;
  if (!isTouch && started) controller.lock();
};
const games = new GameHost({ audio, sfx, bag, onOpen: pausePlayer, onClose: () => { resumePlayer(); interaction.reset(); } });
bag.onOpen = () => { audio.start(); pausePlayer(); };
bag.onClose = () => { if (!games.active) resumePlayer(); };
// 屋台を調べる → ミニゲームを開く
const launcher = {
  launch(stall) {
    const def = GAMES[stall.minigame];
    if (def) games.open(def, stall.label);
    else hud.toast('この屋台は準備中です');
  },
};
const interaction = new Interaction(stalls, controller, hud, launcher);
const busy = () => games.active || bag.isOpen || hud.modalOpen;

const act = () => {
  if (busy() || !interaction.current) return;
  audio.start();
  audio.pop();
  interaction.trigger();
};
hud.onModalClose = resumePlayer;
addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' || e.code === 'Enter') { if (!busy() && started) act(); }
  if (e.code === 'KeyB' && started && !games.active) { if (bag.isOpen) bag.close(); else bag.open(); }
  if (e.code === 'Escape') { if (bag.isOpen) bag.close(); else if (hud.modalOpen) hud.closeModal(); }
});
if (isTouch) touchCtl = setupTouch(controller, { onAct: act, isBlocked: busy });

// ---------------------------------------------------------------- post processing
// 描画先：PC だけ MSAA でふちのギザギザを取る。スマホは負荷を優先してなし。
const rt = new THREE.WebGLRenderTarget(view.w, view.h, { type: THREE.HalfFloatType, samples: isTouch ? 0 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
// 提灯の光のにじみ。スマホは 1/4 の解像度で計算する
const bloomDiv = isTouch ? 4 : 2;
const bloom = new UnrealBloomPass(new THREE.Vector2(view.w / bloomDiv, view.h / bloomDiv), 0.55, 0.55, 0.85);
const bloomSetSize = bloom.setSize.bind(bloom);   // 自前で 1/2 にするので、残りの分だけ縮める
bloom.setSize = (w, h) => bloomSetSize(Math.round(w * 2 / bloomDiv), Math.round(h * 2 / bloomDiv));
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = view.w / view.h;
  camera.updateProjectionMatrix();
  renderer.setSize(view.w, view.h);
  composer.setSize(view.w, view.h);
}
view.onChange(resize);

// ---------------------------------------------------------------- start
const start = document.getElementById('start');
let started = false;
if (isTouch) {
  document.getElementById('keys').innerHTML =
    '<b>左側をなぞる</b><span>歩く（大きく倒すと走る）</span><b>右側をなぞる</b><span>見まわす</span><b>調べる</b><span>屋台のミニゲームで遊ぶ</span><b>🎁 景品</b><span>集めた景品を見る</span>';
  start.querySelector('.go').textContent = 'タップで入場';
}
hud.setLoading(null);
start.hidden = false;
start.addEventListener('click', () => {
  start.hidden = true;
  started = true;
  audio.start();
  goFullscreenLandscape();
  if (!isTouch) controller.lock();
});
controller.onLockChange = (locked) => {
  if (!locked && started && !busy() && !isTouch) {
    start.querySelector('.go').textContent = 'クリックで再開';
    start.hidden = false;
  }
};

// ---------------------------------------------------------------- loop
let nearBarrier = false;
const shadowAt = new THREE.Vector2(Infinity, Infinity);
let t = 0;
const clock = new THREE.Clock();
const moonOffset = MOON_DIR.clone().multiplyScalar(50);
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  // ミニゲーム中は 3D の通りを描かない（電池と処理を節約）
  if (games.active) return;
  t += dt;
  if (started) controller.update(dt); else controller._apply(0);
  interaction.update();
  stalls.update(dt, t, controller.pos);
  lanterns.update(t);
  sky.position.copy(camera.position);
  // 月の影：影の範囲をプレイヤーに追従させるが、2m 単位でしか動かさない。
  // 毎フレーム少しずつずらすと影のふちがチラついて見えるうえ、毎回描き直すと重いため。
  if (renderer.shadowMap.enabled) {
    const sx = Math.round(controller.pos.x / 2) * 2, sz = Math.round((controller.pos.z - 8) / 2) * 2;
    if (sx !== shadowAt.x || sz !== shadowAt.y) {
      shadowAt.set(sx, sz);
      moon.target.position.set(sx, 0, sz);
      moon.position.copy(moon.target.position).add(moonOffset);
      renderer.shadowMap.needsUpdate = true;
    }
  }

  const z = controller.pos.z;
  if (!nearBarrier && z < barrierZ + 1.9) {
    nearBarrier = true;
    hud.toast('この先のメイン広場は、ただいま準備中です');
    audio.chain();
  } else if (nearBarrier && z > barrierZ + 3) nearBarrier = false;
  // 広場に近づくほど祭囃子がはっきり聞こえる
  audio.update(THREE.MathUtils.clamp((entranceGateZ - z) / (entranceGateZ - barrierZ), 0, 1));

  composer.render();
}
renderer.setAnimationLoop(frame);

// 開発用：コンソールから屋台を操作できるように公開
window.festival = { frame, scene, camera, renderer, stalls, games, bag, GAMES, controller, colliders, LAYOUT, street, audio, interaction };
