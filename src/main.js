// エントリーポイント：レンダラー・照明・ポストエフェクトを用意し、通り・屋台・プレイヤーを組み立てる。
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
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
import { setupTouch, goFullscreenLandscape } from './player/touch.js';
import { Hud } from './systems/hud.js';
import { Minigames, kujibikiGame } from './systems/minigames.js';
import { Interaction } from './systems/interaction.js';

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
const renderer = new THREE.WebGLRenderer({ antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('app').append(renderer.domElement);
T.setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0d0a1a, 0.02);
scene.background = new THREE.Color(0x05060f);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.1;

const camera = new THREE.PerspectiveCamera(isTouch ? 74 : 68, innerWidth / innerHeight, 0.05, 600);

// ---------------------------------------------------------------- assets & world
const assets = new Assets();
await assets.load((p) => hud.setLoading(`会場を準備中… ${Math.round(p * 100)}%`), Math.min(8, renderer.capabilities.getMaxAnisotropy()));
T.setWashi(assets.images.washi);
hud.setLoading('屋台を組み立て中…');
await new Promise((r) => setTimeout(r, 30));

scene.add(new THREE.HemisphereLight(0x3a4a80, 0x1a1008, 0.4));
const moon = new THREE.DirectionalLight(0xa8b8ff, 0.55);
moon.castShadow = true;
moon.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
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
const { plazaGateZ, plazaCenterZ, plazaRadius, fenceX } = LAYOUT;
const controller = new FirstPersonController(camera, renderer.domElement, colliders, {
  bounds(p) {
    if (p.z > plazaGateZ - 1) {
      p.x = THREE.MathUtils.clamp(p.x, -fenceX + 0.4, fenceX - 0.4);
      p.z = Math.min(p.z, 13.5);
    } else {
      const dx = p.x, dz = p.z - plazaCenterZ, d = Math.hypot(dx, dz), max = plazaRadius - 0.5;
      if (d > max) { p.x = (dx / d) * max; p.z = plazaCenterZ + (dz / d) * max; }
    }
  },
});
controller.setPose(0, LAYOUT.startZ, 0);

const minigames = new Minigames(hud);
minigames.register('kujibiki', kujibikiGame);
const interaction = new Interaction(stalls, controller, hud, minigames);

const act = () => {
  if (hud.modalOpen || !interaction.current) return;
  controller.enabled = false;
  controller.unlock();
  interaction.trigger();
};
hud.onModalClose = () => {
  controller.enabled = true;
  if (!isTouch) controller.lock();
};
addEventListener('keydown', (e) => {
  if (e.code === 'KeyE' || e.code === 'Enter') { if (!hud.modalOpen && started) act(); }
  if (e.code === 'Escape' && hud.modalOpen) hud.closeModal();
});
if (isTouch) setupTouch(controller, { onAct: act });

// ---------------------------------------------------------------- post processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
let gtao = null;
if (!isTouch) {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 });
  gtao.blendIntensity = 0.85;
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.55, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

// ---------------------------------------------------------------- start
const start = document.getElementById('start');
let started = false;
if (isTouch) {
  document.getElementById('keys').innerHTML =
    '<b>左側をなぞる</b><span>歩く（大きく倒すと走る）</span><b>右側をなぞる</b><span>見まわす</span><b>調べる</b><span>屋台をのぞく</span>';
  start.querySelector('.go').textContent = 'タップで入場';
}
hud.setLoading(null);
start.hidden = false;
start.addEventListener('click', () => {
  start.hidden = true;
  started = true;
  if (isTouch) goFullscreenLandscape(); else controller.lock();
});
controller.onLockChange = (locked) => {
  if (!locked && started && !hud.modalOpen && !isTouch) {
    start.querySelector('.go').textContent = 'クリックで再開';
    start.hidden = false;
  }
};

// ---------------------------------------------------------------- loop
let inPlaza = false;
let t = 0;
const clock = new THREE.Clock();
const moonOffset = MOON_DIR.clone().multiplyScalar(50);
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;
  if (started) controller.update(dt); else controller._apply(0);
  interaction.update();
  stalls.update(dt, t, controller.pos);
  lanterns.update(t);
  sky.position.copy(camera.position);
  moon.target.position.set(controller.pos.x, 0, controller.pos.z - 8);
  moon.position.copy(moon.target.position).add(moonOffset);

  const z = controller.pos.z;
  if (!inPlaza && z < plazaGateZ - 1.2) {
    inPlaza = true;
    hud.toast('メイン広場に到着しました（広場は別シーンとして制作予定）');
    window.dispatchEvent(new CustomEvent('festival:enter-plaza'));
  } else if (inPlaza && z > plazaGateZ + 1) inPlaza = false;

  composer.render();
});

// 開発用：コンソールから屋台を操作できるように公開
window.festival = { scene, camera, renderer, stalls, minigames, controller, colliders, LAYOUT, street, toggleAO: () => gtao && (gtao.enabled = !gtao.enabled) };
