// スマホ横画面用のタッチ操作：画面左側＝移動スティック、右側＝視点ドラッグ、右下ボタン＝調べる。
// 縦持ちで画面を回して表示しているときも、view.toStage() でゲーム内の座標に直して扱う。
import { view } from '../viewport.js';

export function setupTouch(controller, { onAct, isBlocked = () => false }) {
  const stick = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const act = document.getElementById('act');
  const R = 58;
  let moveId = null, lookId = null, ox = 0, oy = 0, lx = 0, ly = 0;

  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
  const reset = () => {
    moveId = null; lookId = null;
    controller.stick.x = controller.stick.y = 0; controller.stick.run = false; setKnob(0, 0);
    stick.classList.remove('on', 'run');
    stick.style.left = ''; stick.style.top = ''; stick.style.bottom = '';
  };

  addEventListener('touchstart', (e) => {
    if (isBlocked()) return;
    for (const t of e.changedTouches) {
      if (t.target === act) continue;
      if (t.target.closest && t.target.closest('#modal, #start, #sound, #bagbtn, #bag, #game')) continue;
      const p = view.toStage(t.clientX, t.clientY);
      if (p.x < view.w * 0.45 && moveId === null) {
        moveId = t.identifier; ox = p.x; oy = p.y;
        stick.style.left = `${ox - 65}px`; stick.style.top = `${oy - 65}px`; stick.style.bottom = 'auto';
        stick.classList.add('on');
      } else if (lookId === null) {
        lookId = t.identifier; lx = p.x; ly = p.y;
      }
    }
  }, { passive: true });

  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const p = view.toStage(t.clientX, t.clientY);
      if (t.identifier === moveId) {
        let dx = p.x - ox, dy = p.y - oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        setKnob(dx, dy);
        // 倒した量（半径）で判断する：小さいと止まる、中くらいで歩く、大きく倒すと走る。
        // 走り出したら少し戻しても走り続ける（指が少しぶれても急に遅くならない）
        const r = Math.min(d / R, 1);
        const st = controller.stick;
        st.run = st.run ? r > 0.55 : r > 0.75;
        const amt = r < 0.18 ? 0 : st.run ? 1 : Math.min(1, (r - 0.18) / 0.5);
        // ほぼ前後に倒しているときは横ぶれを消して、まっすぐ進む
        let ax = dx / (d || 1), ay = dy / (d || 1);
        if (Math.abs(ax) < 0.2) { ax = 0; ay = Math.sign(ay); }
        st.x = ax * amt; st.y = ay * amt;
        stick.classList.toggle('run', st.run);
      } else if (t.identifier === lookId) {
        if (controller.enabled) controller.look((p.x - lx) * 1.9, (p.y - ly) * 1.9);
        lx = p.x; ly = p.y;
      }
    }
  }, { passive: true });

  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveId) {
        moveId = null; controller.stick.x = controller.stick.y = 0; controller.stick.run = false; setKnob(0, 0);
        stick.classList.remove('on', 'run');
        stick.style.left = ''; stick.style.top = ''; stick.style.bottom = '';
      }
      if (t.identifier === lookId) lookId = null;
    }
  };
  addEventListener('touchend', end, { passive: true });
  addEventListener('touchcancel', end, { passive: true });

  act.addEventListener('touchstart', (e) => { e.preventDefault(); onAct(); });
  act.addEventListener('click', onAct);
  return { reset };
}
