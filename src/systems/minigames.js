// ミニゲームの登録と起動。屋台ごとに register(id, { start(ctx) }) で差し込める。
// ctx = { stall, body（ダイアログ本文の要素）, close(), hud }
// start が関数を返すと、閉じるときの後片付けとして呼ばれる。

export class Minigames {
  constructor(hud) {
    this.hud = hud;
    this.registry = new Map();
    this.cleanup = null;
  }

  register(id, impl) { this.registry.set(id, impl); }
  has(id) { return this.registry.has(id); }

  launch(stall) {
    const impl = this.registry.get(stall.minigame);
    const close = () => this.hud.closeModal();
    const body = this.hud.openModal(stall.label, [{ label: 'もどる', sub: !!impl, onClick: close }]);
    const prev = this.hud.onModalClose;
    this.hud.onModalClose = () => {
      try { this.cleanup?.(); } finally { this.cleanup = null; this.hud.onModalClose = prev; prev(); }
    };
    if (impl) {
      this.cleanup = impl.start({ stall, body, close, hud: this.hud }) || null;
    } else {
      const p = document.createElement('p');
      p.textContent = stall.type.game || '';
      const q = document.createElement('p');
      q.textContent = 'ミニゲームは準備中です。';
      q.style.opacity = '0.7';
      body.append(p, q);
    }
  }
}

/** 動作確認用：くじ引き */
export const kujibikiGame = {
  start({ body }) {
    const prizes = [
      { name: '特賞 大きなぬいぐるみ', w: 2 }, { name: '1等 おもちゃのロボット', w: 6 }, { name: '2等 水鉄砲', w: 14 },
      { name: '3等 ラムネ', w: 28 }, { name: '参加賞 光るブレスレット', w: 50 },
    ];
    const p = document.createElement('p');
    p.textContent = '26本の紐から1本選んで引いてください。';
    const out = document.createElement('div');
    out.className = 'prize';
    out.textContent = '？';
    const btn = document.createElement('button');
    btn.textContent = '紐を引く（500円）';
    let spent = 0;
    const log = document.createElement('p');
    btn.addEventListener('click', () => {
      spent += 500;
      let r = Math.random() * 100;
      const hit = prizes.find((x) => (r -= x.w) < 0) || prizes.at(-1);
      out.textContent = hit.name;
      log.textContent = `使った金額 ${spent.toLocaleString()}円`;
    });
    body.append(p, out, btn, log);
  },
};
