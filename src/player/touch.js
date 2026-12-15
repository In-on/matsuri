// スマホ横画面用のタッチ操作：画面左半分＝移動スティック、右半分＝視点ドラッグ、右下ボタン＝調べる。
export function setupTouch(controller, { onAct }) {
  const stick = document.getElementById('stick');
  const knob = document.getElementById('knob');
  const act = document.getElementById('act');
  const R = 58;
  let moveId = null, lookId = null, ox = 0, oy = 0, lx = 0, ly = 0;

  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };

  addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.target === act) continue;
      if (t.target.closest && t.target.closest('#modal, #start, #rotate, #sound')) continue;
      if (t.clientX < innerWidth * 0.45 && moveId === null) {
        moveId = t.identifier; ox = t.clientX; oy = t.clientY;
        stick.style.left = `${ox - 65}px`; stick.style.top = `${oy - 65}px`; stick.style.bottom = 'auto';
        stick.classList.add('on');
      } else if (lookId === null) {
        lookId = t.identifier; lx = t.clientX; ly = t.clientY;
      }
    }
  }, { passive: true });

  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveId) {
        let dx = t.clientX - ox, dy = t.clientY - oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx *= R / d; dy *= R / d; }
        setKnob(dx, dy);
        // 前に倒しているときの指の小さな横ぶれで、左右にふらつかないよう不感帯を付ける
        const dz = (v) => (Math.abs(v) < 0.28 ? 0 : (v - Math.sign(v) * 0.28) / 0.72);
        controller.stick.x = dz(dx / R); controller.stick.y = dz(dy / R);
      } else if (t.identifier === lookId) {
        if (controller.enabled) controller.look((t.clientX - lx) * 1.9, (t.clientY - ly) * 1.9);
        lx = t.clientX; ly = t.clientY;
      }
    }
  }, { passive: true });

  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === moveId) {
        moveId = null; controller.stick.x = controller.stick.y = 0; setKnob(0, 0);
        stick.classList.remove('on');
        stick.style.left = ''; stick.style.top = ''; stick.style.bottom = '';
      }
      if (t.identifier === lookId) lookId = null;
    }
  };
  addEventListener('touchend', end, { passive: true });
  addEventListener('touchcancel', end, { passive: true });

  act.addEventListener('touchstart', (e) => { e.preventDefault(); onAct(); });
  act.addEventListener('click', onAct);
}

/** 全画面＋横向き固定を試みる（対応していない端末では何もしない） */
export async function goFullscreenLandscape() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
  } catch (e) { /* iPhone の Safari などは非対応 */ }
  try { await screen.orientation?.lock?.('landscape'); } catch (e) { /* 非対応 */ }
}
