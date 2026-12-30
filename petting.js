// Viewers who pet him never wait for another scene: every one of them gets a hand at once, whatever he is doing.
// Only when all hands are busy somebody waits a few seconds. Many at once share the hands.
export class Petting {
  /** touch(people): a hand comes down. people: [{id, name, cost ...}], empty when it is only a test. most: hands at a time. lasts: seconds, the same as in MochaPets.cs */
  constructor({ touch, most = 6, lasts = 4.4, now = Date.now }) {
    Object.assign(this, { touch, most, lasts, now, waiting: [], hands: [], ready: false, unseen: false });
  }

  add(person = null) { this.waiting.push(person); this.next(); }

  /** Called every second too: a hand may be free again. */
  next() {
    const t = this.now();
    this.hands = this.hands.filter(end => end > t);
    const groups = this.ready && !this.unseen ? Math.min(this.most - this.hands.length, this.waiting.length) : 0;
    if (groups < 1) return;
    const all = this.waiting.splice(0);
    for (let i = 0; i < groups; i++) {
      this.hands.push(t + this.lasts * 1000);
      this.touch(all.filter((p, k) => p && k % groups === i));
    }
  }

  get busy() { return this.hands.some(end => end > this.now()); }

  /** Forgets everybody who is still waiting, and returns them. */
  clear() { return this.waiting.splice(0).filter(Boolean); }
}
