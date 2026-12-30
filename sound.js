// The clicks of the streamer's buttons. Only where the menu is large: in the big window, or next to Mocha in a normal browser.
// The bar in OBS is always silent, and so is Mocha himself.
import SOUNDS from './sounds.js';

/** The types of buttons: the first one that fits. '' has no click. */
const TYPES = [['#tabs button', 'tab'], ['.tip', ''], ['.switch', 'switch'], ['.box', 'box'], ['.danger', 'danger'], ['.pick button, .item', 'choice'], ['.main', 'main'], ['*', 'button']];
/** What was clicked, or '' if it was no button. */
export function typeOf(target) {
  const b = target.closest('button, a.button, summary');
  return b && !b.disabled ? TYPES.find(([where]) => b.matches(where))[1] : '';
}

export class Clicks {
  /** make: a new AudioContext. get: fetches a file. */
  constructor({ sounds = SOUNDS, make = () => new AudioContext({ latencyHint: 'interactive' }), get = f => fetch(f).then(r => r.arrayBuffer()) } = {}) {
    Object.assign(this, { sounds, make, get, tape: {} });
  }
  get any() { return Object.keys(this.sounds).length > 0; }

  /** The pointer is here, so a click may come: loads the files the first time, and lets go of the sound of the computer when nothing happens for a while. */
  wake() {
    if (!this.any) return;
    if (!this.ctx) {
      this.ctx = this.make();
      const files = new Set(Object.values(this.sounds).map(([file]) => file));
      this.loading = Promise.all([...files].map(async f => { this.tape[f] = await this.ctx.decodeAudioData(await this.get(f)); })).catch(e => console.warn('No clicks:', e));
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    clearTimeout(this.sleep);
    this.sleep = setTimeout(() => this.ctx.suspend(), 8000);
  }

  /** loud: 0 to 1, from Settings. */
  play(type, loud) {
    const [file, much] = this.sounds[type] ?? [];
    if (!file || !(loud > 0)) return false;
    this.wake();
    const buffer = this.tape[file];
    if (!buffer) return false;                              // still loading: too late is worse than not at all
    const from = this.ctx.createBufferSource(), level = this.ctx.createGain();
    from.buffer = buffer;
    level.gain.value = much * loud * loud;                  // the ear hears it that way: half on the slider is about half as loud
    from.connect(level).connect(this.ctx.destination);
    from.onended = () => level.disconnect();
    from.start();
    return true;
  }
}
