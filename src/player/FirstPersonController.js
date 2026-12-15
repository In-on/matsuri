// 一人称の移動と視点操作（キーボード＋マウス、ポインターロック不可ならドラッグ、タッチは touch.js から）。
import * as THREE from 'three';

export class FirstPersonController {
  constructor(camera, dom, colliders, { height = 1.62, radius = 0.32, bounds } = {}) {
    this.camera = camera; this.dom = dom; this.colliders = colliders; this.bounds = bounds;
    this.height = height; this.radius = radius;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = -0.04;
    this.keys = new Set();
    this.enabled = true;
    this.locked = false;
    this.dragging = false;
    this.stick = { x: 0, y: 0 };      // タッチのスティック入力（-1..1）
    this.walk = 2.6; this.run = 5.0;
    this.bob = 0;
    this.sensitivity = 0.0022;
    this.onLockChange = () => {};
    this._bind();
  }

  setPose(x, z, yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.vel.set(0, 0, 0); this._apply(0); }

  look(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * this.sensitivity, -1.3, 1.3);
  }

  lock() {
    try {
      const p = this.dom.requestPointerLock?.();
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* 埋め込み表示などでは失敗することがある：ドラッグで代用 */ }
  }

  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  _bind() {
    addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.dom;
      this.onLockChange(this.locked);
    });
    this.dom.addEventListener('mousedown', () => { this.dragging = true; });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) this.look(e.movementX, e.movementY);
      else if (this.dragging) this.look(e.movementX * 1.4, e.movementY * 1.4);
    });
  }

  update(dt) {
    let f = 0, s = 0, running = false;
    if (this.enabled) {
      const k = this.keys;
      f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
      s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      running = k.has('ShiftLeft') || k.has('ShiftRight');
      f += -this.stick.y; s += this.stick.x;
      if (Math.hypot(this.stick.x, this.stick.y) > 0.92) running = true;
    }
    const mag = Math.hypot(f, s);
    if (mag > 1) { f /= mag; s /= mag; }
    const speed = running ? this.run : this.walk;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const tx = (-sin * f + cos * s) * speed, tz = (-cos * f - sin * s) * speed;
    const a = 1 - Math.exp(-10 * dt);
    this.vel.x += (tx - this.vel.x) * a;
    this.vel.z += (tz - this.vel.z) * a;
    this.pos.x += this.vel.x * dt;
    this.pos.z += this.vel.z * dt;
    this.colliders.resolve(this.pos, this.radius);
    if (this.bounds) this.bounds(this.pos);
    this._apply(dt);
  }

  _apply(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.bob += dt * sp * 2.3;
    const amp = Math.min(sp / this.walk, 1.4) * 0.028;
    this.camera.position.set(this.pos.x, this.height + Math.sin(this.bob * 2) * amp, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, Math.sin(this.bob) * amp * 0.25, 'YXZ');
  }

  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
}
