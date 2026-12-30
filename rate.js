// How many pictures a second Mocha gets. Highest and lowest never change. Automatic goes up while viewers play with him, and down again
// afterwards or when the computer is busy.
// A page cannot see how another game is doing. It does notice when its own pictures come late, or when the graphics card lets it wait.
// All numbers divide 30 and 60, or the pictures would come unevenly.
export const RATES = {
  smooth: 30,
  auto: { high: 30, low: 15 },
  light: 15,
};
const CALM_AGAIN = 15;                       // seconds without trouble before he comes back: a fight has short breaks

export class Rate {
  constructor() { Object.assign(this, { fps: 30, busy: false, bad: [], usual: 20, quiet: 0, fresh: 0 }); }

  /** Once a second, but not while a box is in play: the picture is bigger then, and slower pictures do not mean that somebody else needs the computer. frames: pictures drawn in this second. wait: milliseconds until the graphics card had finished one, or null. */
  feel(frames, wait) {
    if (this.fresh > 0) { this.fresh--; return; }                                  // the rate has just changed: this second is a mix
    if (wait !== null) this.usual = Math.min(wait, this.usual * 1.002);             // a slow graphics card is not a busy one
    const trouble = frames < this.fps * 0.8 || wait !== null && wait > Math.max(8, this.usual * 2.5);
    this.bad = [...this.bad.slice(-2), trouble];
    this.quiet = trouble ? 0 : this.quiet + 1;
    if (this.bad.filter(Boolean).length > 1) this.busy = true;
    else if (this.quiet >= CALM_AGAIN) this.busy = false;
  }

  /** The rate for now. scene: somebody plays with him. box: it is the streamer, so for these few seconds he does not step back. */
  pick(mode, { scene, box = false }) {
    const { high, low } = RATES.auto, fps = Number(RATES[mode]) || (scene && (box || !this.busy) ? high : low);
    if (fps !== this.fps) { this.fps = fps; this.fresh = 1; }
    return fps;
  }
}
