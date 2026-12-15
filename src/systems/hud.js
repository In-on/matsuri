// 画面上の表示（案内・トースト・ダイアログ・読み込み）
const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.prompt = $('prompt'); this.toastEl = $('toast'); this.modal = $('modal');
    this.act = $('act'); this.loading = $('loading'); this.ltext = $('ltext');
    this._toastTimer = 0;
    this.onModalClose = () => {};
  }

  setLoading(text) { if (text == null) this.loading.hidden = true; else { this.loading.hidden = false; this.ltext.textContent = text; } }

  showPrompt(text, key = 'E') {
    if (!text) { this.prompt.classList.remove('on'); this.act.classList.remove('on'); return; }
    this.prompt.replaceChildren();
    const k = document.createElement('kbd'); k.textContent = key;
    this.prompt.append(k, document.createTextNode(text));
    this.prompt.classList.add('on'); this.act.classList.add('on');
  }

  toast(text, ms = 2600) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('on');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('on'), ms);
  }

  get modalOpen() { return this.modal.classList.contains('on'); }

  /** buttons: [{ label, sub?, onClick }]。返り値の body に自由に要素を入れられる。 */
  openModal(title, buttons = []) {
    $('mtitle').textContent = title;
    const body = $('mbody'); body.replaceChildren();
    const row = $('mrow'); row.replaceChildren();
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.sub) el.className = 'sub';
      el.addEventListener('click', b.onClick);
      row.append(el);
    }
    this.modal.classList.add('on');
    row.lastChild?.focus();
    return body;
  }

  closeModal() {
    if (!this.modalOpen) return;
    this.modal.classList.remove('on');
    this.onModalClose();
  }
}
