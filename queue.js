// One scene at a time. Unity says "done", then the next one starts.
export class Queue {
  /** play(job) starts a scene. drop(people): their turn will not come, give the points back.
   *  joins(job): may one more viewer join this waiting job? Ten viewers who pet him at once are petted for together. */
  constructor({ play, drop = () => {}, joins = () => true, max = 25 }) {
    Object.assign(this, { play, drop, joins, max });
    this.jobs = [];
    this.now = null;
    this.ready = false;
    this.held = false;
    this.unseen = false;                              // he is not on screen: the running scene may end, but no new one starts
  }

  /** person: {id, name, cost, reward, redemption}, or nobody when it is a test or his own idea. */
  add(id, person) {
    const twin = person && this.jobs.find(j => j.id === id && j.people.length && this.joins(j));
    if (twin) twin.people.push(person);
    else if (this.jobs.length < this.max) this.jobs.push({ id, people: person ? [person] : [] });
    else if (person) this.drop([person]);
    this.next();
  }

  /** Boxes: the streamer is waiting for it. */
  first(job) { this.jobs.unshift({ people: [], ...job }); this.next(); }

  /** While the streamer carries a box, viewers wait a moment. */
  hold(on) { this.held = on; if (!on) this.next(); }

  next() {
    if (!this.ready || this.held || this.unseen || this.now || !this.jobs.length) return;
    this.now = this.jobs.shift();
    this.play(this.now);
  }

  get idle() { return !this.now && !this.jobs.length && !this.held; }

  /** Forgets every viewer who is waiting, and the running scene too if asked. Returns them. Boxes stay. */
  clear(running = false) {
    const gone = this.jobs.filter(j => !j.box);
    this.jobs = this.jobs.filter(j => j.box);
    if (running && this.now) { gone.push(this.now); this.now = null; }
    return gone.flatMap(j => j.people);
  }

  /** Nobody waits for this one any more. Returns them. */
  leave(id) {
    const gone = this.jobs.filter(j => j.id === id);
    this.jobs = this.jobs.filter(j => j.id !== id);
    return gone.flatMap(j => j.people);
  }

  /** Call when Unity has loaded, and each time a scene has ended. */
  done() { this.ready = true; this.now = null; this.next(); }
}
