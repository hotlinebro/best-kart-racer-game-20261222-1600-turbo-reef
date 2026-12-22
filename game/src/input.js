// Turbo Reef Grand Prix — input: WASD/arrows to drive, SHIFT to drift,
// SPACE/E for the item, plus on-screen touch buttons for phones.

export class Input {
  constructor(onAction) {
    this.keys = new Set();
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this.itemQueued = false;
    this.onAction = onAction;

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(code);
      if (code === 'Space' || code === 'KeyE') this.itemQueued = true;
      if (code === 'Enter') onAction('start');
      if (code === 'KeyP' || code === 'Escape') onAction('pause');
      if (code === 'KeyM') onAction('mute');
      if (code === 'KeyR') onAction('restart');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const bind = (id, prop, action) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => {
        e.preventDefault();
        el.classList.add('on');
        if (prop) this.touch[prop] = true;
        if (action) action();
      };
      const off = (e) => {
        e.preventDefault();
        el.classList.remove('on');
        if (prop) this.touch[prop] = false;
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
    };
    bind('t-left', 'left');
    bind('t-right', 'right');
    bind('t-gas', 'gas');
    bind('t-brake', 'brake');
    bind('t-drift', 'drift');
    bind('t-item', null, () => { this.itemQueued = true; });
  }

  read() {
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA') || this.touch.left;
    const right = k.has('ArrowRight') || k.has('KeyD') || this.touch.right;
    const input = {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      gas: k.has('ArrowUp') || k.has('KeyW') || this.touch.gas,
      brake: k.has('ArrowDown') || k.has('KeyS') || this.touch.brake,
      drift: k.has('ShiftLeft') || k.has('ShiftRight') || this.touch.drift,
      useItem: this.itemQueued,
    };
    this.itemQueued = false;
    return input;
  }
}
