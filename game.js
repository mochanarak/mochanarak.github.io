// The rules of the game. No page, no Twitch and no Unity in here, so it can be tested and simulated.
// Nothing in here ever takes anything away: hearts, levels, bones and items only go up.
import B from './balance.js';
import BOARDS from './boards.js';
import { eventAt, plan } from './events.js';
import { modern, sound } from './floor.js';
import { say } from './lang.js';
import ITEMS, { ALL, BUILD, GREW, ONE, RARE, SETS, UPGRADES, mending, pieces } from './items.js';
import QUESTS from './quests.js';
import REWARDS, { AFTER, REACTIONS } from './rewards.js';
import { tidy } from './things.js';

const MINUTE = 60e3;
const TITLES = [[1, say('New Puppy', 'มอคมือใหม่')], [3, say('Good Boy', 'มอคแสนดี')], [6, say('Very Good Boy', 'มอคดีเด่น')],
  [10, say('Best Boy', 'มอคเบอร์หนึ่ง')], [15, say("Chat's Darling", 'ขวัญใจชาวแชต')], [20, say('Local Celebrity', 'หมาดังประจำซอย')],
  [30, say('Fluffy Legend', 'ตำนานขนฟู')], [40, say('Fluff Master', 'เจ้าแห่งความฟู')], [50, say('King of Treats', 'ราชาขนม')],
  [65, say('Cloud of Joy', 'ก้อนเมฆแห่งสุข')], [80, say('Cosmic Good Boy', 'มอคจักรวาล')], [100, say('The Goodest Boy', 'ที่สุดของเด็กดี')]];
const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
export const REWARD = byId(REWARDS), ITEM = byId(ALL), QUEST = byId(QUESTS);
export const titleOf = level => TITLES.findLast?.(t => level >= t[0])[1] ?? [...TITLES].reverse().find(t => level >= t[0])[1];
export const questText = q => QUEST[q.id].text(q.n);

const OLD_FLOOR = JSON.stringify({ tilt: 18, size: 0.19, corners: [[0, 0.9], [1, 0.9], [1, 1], [0, 1]] });      // the first default. Who never moved it gets the new one

/** What viewers fill, what he does with it, and how many minutes it lasts. */
export const BOWLS = { feed: { act: 'eat', every: B.eatEvery }, water: { act: 'drink', every: B.drinkEvery } };
const CALM = ['clean', 'build', 'fix', ...Object.keys(BOWLS)];                                          // he can sleep through these

const NOBODY = () => ({ s: {}, day: '', today: 0 });
const COUNTED = new Set(BOARDS.map(b => b.stat));

/** A brand new save. set: what the streamer chose; a reset keeps it. Places are parts of the screen, 0 to 1. */
export const fresh = () => ({
  v: 1, level: 1, hearts: 0, need: 20, total: 0, pace: 6, rate: 0.3, crowd: 6,
  bones: B.startBones, tickets: 0,
  items: {}, worn: [], sets: [],                                                        // worn: all that is in use, in the order it was put on
  stuff: B.startLoot,                                                                   // material for building
  built: {}, plan: '', helpers: {},                                                     // built: how many pieces are in each big thing already. plan: the one that stands on his floor and is being built. helpers: which viewers have helped, for each thing
  grown: true,                                                                          // saved since the big things need more pieces, see GREW
  pulls: 0, sinceItem: B.itemWithin - 1, sinceEpic: 0, sinceLegend: 0,
  salt: 0, salted: false,                                                               // from boxes with nothing in them. salted: there is some on the next box
  broken: {}, clumsy: '', tame: B.breakFirst,                                            // id: pieces of its repair so far. The last thing he broke, and the minutes until the next one
  poop: 0, day: '', days: 0, gift: false, quests: [], allDone: false,
  today: { kinds: [], people: 0 },
  bowls: { feed: [''], water: [''] },                                                   // who filled them, the oldest first: one name for each portion
  berry: false,                                                                         // a blueberry floats in his water
  belly: { feed: 0.55, water: 0.45 },                                                   // how full he is, 0 to 1
  weight: B.weight.start, tired: 0,                                                     // kilos, and 0 to 1
  viewers: {}, hidden: [],
  set: {
    poop: true, breaks: true, boards: true, names: true, card: true,                       // the streamer's switches. Wishes, naps, quests, boxes and rate-up events are the game itself: always on
    cheat: false,                                                                       // for trying things out: the streamer counts like a viewer, quests and the gift also count without a stream, and the panel has tools for everything
    loud: 0.6,                                                                          // the clicks of the streamer's own buttons, 0 to 1, see sound.js
    motion: 'smooth',                                                                   // how smoothly he moves: auto, light or smooth, see rate.js
    ground: 'islands',                                                                  // how much floor one sees: islands, paws or off
    floor: { view: 32, size: 0.114, corners: [[0, 0.932], [1, 0.932], [1, 0.985], [0, 0.985]] },     // see floor.js
    info: { x: 0.765, y: 0.44, size: 1 },                                               // the card with his level and the quests
    things: {},                                                                         // his bed, decoration and bowls, where the streamer has put them. See things.js
  },
});

export class Game {
  /** waiting(id): how many viewers are in the queue with this reward. using(): how much material is in the queue, on its way into what is being built.
   *  live: is the stream on? The page says so, see twitch.js.
   *  tell(what, detail): act (Mocha wants to do something himself), change, played, wish, need (his bowl is empty, or not any more), level, quest, quests, set (a collection is complete), built (something is finished, or repaired), broke (he has broken something), tidy (the messes are gone), event (another rate-up), day */
  constructor({ data, now = Date.now, random = Math.random, tell = () => {}, waiting = () => 0, using = () => 0, live = true } = {}) {
    Object.assign(this, { now, random, tell, waiting, using, live });
    this.load(data);
  }

  load(data) {
    const f = fresh();
    this.data = { ...f, ...data, set: { ...f.set, ...data?.set }, today: { ...f.today, ...data?.today } };
    const t = this.now(), { set } = this.data;
    delete this.data.row;                                                                   // numbers of leaderboards that are gone
    for (const v of Object.values(this.data.viewers)) { delete v.kinds; v.s = Object.fromEntries(Object.entries(v.s).filter(([stat]) => COUNTED.has(stat))); }
    if (this.data.dust) this.data.bones += Math.ceil(this.data.dust / 5);                    // there used to be a store with its own currency, a saved game may still have some
    delete this.data.dust;
    const sum = x => (typeof x === 'object' ? Object.values(x).reduce((a, b) => a + b, 0) : x);        // there used to be wood, bolts and cloth: now all of it is the same material
    this.data.stuff = sum(data?.stuff ?? f.stuff);
    this.data.built = Object.fromEntries(Object.entries(data?.built ?? {}).map(([id, x]) => [id, Math.min(Math.ceil(sum(x) * (data.grown ? 1 : GREW)), pieces(id))]));
    if (Array.isArray(this.data.helpers)) this.data.helpers = {};
    delete this.data.later;
    if (data && !data.built) this.data.built = Object.fromEntries(Object.keys(BUILD).filter(id => this.data.items[id]).map(id => [id, BUILD[id]]));      // found before there was building: it stays as it was
    delete this.data.wants;                                                                 // minutes until his next meal, from when he had no belly
    this.data.belly = { ...f.belly, ...data?.belly };
    if (set.smooth === 'light' && !data?.set?.motion) set.motion = 'light';                 // the old name of this choice. Its default was automatic, so only the lightest one was surely chosen
    for (const was of ['quests', 'presents', 'events', 'naps', 'smooth', 'scale', 'wishes', 'you']) delete set[was];  // there used to be switches for these, a saved game may still have them off. And a box for the streamer's camera
    set.info = { ...f.set.info, ...set.info };
    set.floor = JSON.stringify(set.floor) === OLD_FLOOR || !sound(set.floor?.corners) ? f.set.floor : modern(set.floor);
    const { worn, plan } = this.data;
    if (!Array.isArray(worn)) {                                                             // there used to be one of each kind at a time, and a place for each kind
      const were = { ...worn, ...(ITEM[plan] && { [ITEM[plan].slot]: plan }) };
      set.things = { ...Object.fromEntries(Object.entries(were).filter(([slot]) => set.things?.[slot]).map(([slot, id]) => [id, set.things[slot]])), ...set.things };
      this.data.worn = Object.values(worn ?? {});
    }
    this.data.worn = [...new Set(this.data.worn)].filter(id => ITEM[id]);
    this.data.broken = Object.fromEntries(Object.entries(this.data.broken ?? {}).filter(([id, n]) => mending(id) && this.made(id) && Number.isInteger(n)).map(([id, n]) => [id, Math.min(Math.max(n, 0), mending(id) - 1)]));
    if (!Number.isFinite(this.data.tame)) this.data.tame = B.breakFirst;
    set.things = tidy(set.things);
    this.event = eventAt(t);
    Object.assign(this, { asleep: false, playing: false, wish: null, lastWish: '', drip: 0, gained: 0, plays: 0, minute: t, lastPlay: t, needed: '', sadAt: t, lately: [], woken: false, sulked: false });      // woken: by a viewer just now. sulked: he went to bed hungry
    this.lasts = Object.fromEntries(Object.entries(BOWLS).map(([id, b]) => [id, this.lasting(id)]));
    this.feedAt = t + B.feederEvery * MINUTE;
    this.wishAt = t + this.between(1, 2) * MINUTE;
    this.poopAt = t + this.between(...B.poopEvery) * MINUTE;
    this.napAt = t + this.between(...B.napAfter) * MINUTE;
    this.wakeAt = 0;
    this.offered ??= new Set(REWARDS.map(r => r.id));
    this.data.quests = this.data.quests.map(q => (QUEST[q.id] ? q : !q.done && this.makeQuest())).filter(Boolean);       // a quest that is not in the game any more
  }

  /** Back to level 1. What the streamer chose stays, also who must not be shown. */
  reset() {
    const { set, hidden, viewers } = this.data;
    this.load({ set, hidden, viewers: Object.fromEntries(hidden.map(id => [id, { ...NOBODY(), name: viewers[id]?.name ?? say('A viewer', 'ผู้ชม') }])) });
    this.tick();
    this.tell('change');
  }

  /** Happiness, quests and the daily gift are for streams: only while the connected channel is live. */
  get counts() { return this.live || this.data.set.cheat; }
  /** Those who move his game forward: viewers. The streamer's points never run out, so what they redeem plays, and that is all. */
  real(people) { return people.filter(p => !p.self || this.data.set.cheat); }

  between(a, b) { return a + (b - a) * this.random(); }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  dayOf(t) { const d = new Date(t + (B.dayZone - B.dayStarts) * 3600e3); return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`; }

  /** The plan for all streamers has changed. */
  replan(list) {
    plan(list);
    const was = this.event;
    this.event = eventAt(this.now());
    this.tell(was?.id + was?.up !== this.event?.id + this.event?.up ? 'event' : 'change', this.event);
  }

  // ---------------------------------------------------------------- time
  /** Once a second, and only while Mocha can really play. */
  tick() {
    const t = this.now(), d = this.data, on = d.set;
    if (this.dayOf(t) !== d.day) this.newDay(t);
    if (!this.event || t >= this.event.until) {
      const { event } = this;
      this.event = eventAt(t);
      if (event?.id !== this.event?.id) this.tell('event', this.event);
    }
    const quiet = t - this.lastPlay > B.quiet * MINUTE;          // nobody there: a PC that runs all night changes nothing
    if (!quiet && this.counts) this.drip += (this.asleep ? B.napTrickle * (this.uses('House') ? B.houseDreams : 1) : B.trickle) / 60;
    if (this.drip >= 1) { this.drip--; this.give(1); this.tell('change'); }
    if (quiet || !this.counts) Object.assign(this, { minute: t, gained: 0, plays: 0 });
    else if (t - this.minute >= MINUTE) {               // how lively is this chat? Levels and quests adjust to it
      d.pace += (this.gained - d.pace) / 40;
      d.rate += (this.plays - d.rate) / 40;
      if (this.rowdy) d.tame--;
      Object.assign(this, { minute: t, gained: 0, plays: 0 });
    }
    if (!quiet) {
      for (const id in BOWLS) if (this.eats(id)) d.belly[id] = Math.max(0, d.belly[id] - (1 - B.hungryAt) / this.lasts[id] / 60 * this.needing);
      d.tired = Math.max(0, d.tired - (this.asleep ? 2 : 1) * (this.uses('Campfire') ? B.fireRest : 1) / B.restFor / 60);
      if (this.needs.includes('feed')) this.weigh(-B.weight.hungry / 60);
    }
    if (!quiet && t > this.feedAt && this.level('feed') > 2 && this.eats('feed') && this.room('feed') > 0) {
      this.fill('feed', '');
      this.feedAt = t + B.feederEvery * MINUTE;
      this.tell('serve', 'feed');
      this.tell('change');
    }
    this.feel();
    if (this.wish && t > this.wish.until) { this.wish = null; this.wishAt = t + 20e3; this.tell('wish'); }
    if (!this.wish && t > this.wishAt && !this.needed) this.makeWish(t);
    if (d.poop && !this.messy) { d.poop = 0; this.tell('tidy'); }
    if (this.playing) return;
    if (this.asleep) { if (t > this.wakeAt || Object.keys(BOWLS).some(id => this.wants(id) && (d.bowls[id].length || !this.sulked))) this.own('wake'); return; }
    const meal = Object.keys(BOWLS).find(id => this.wants(id) && d.bowls[id].length);
    if (meal) this.own(BOWLS[meal].act);
    else if (this.messy && d.poop < B.poopMax && t > this.poopAt) this.own('poop');
    else if (!quiet && this.counts && d.tame <= 0 && this.rowdy) this.own('break');
    else if (t > this.napAt && (this.comfy || this.needed && t > this.sadAt + B.sadFor * MINUTE)) this.own('nap');      // or nobody has filled his bowl for a while: he sleeps it off
  }

  // ---------------------------------------------------------------- his bowls
  /** He only gets hungry for what viewers can give him. */
  eats(id) { return this.offered.has(id); }

  /** How good a bowl is, 1 to 3, how many portions fit in, and for how many minutes the next one lasts. */
  level(id) { return 1 + UPGRADES[id].filter(x => !this.missing(x)).length; }
  holds(id) { return B.bowl[this.level(id) - 1]; }
  lasting(id) { return this.between(...BOWLS[id].every) * B.lasting[this.level(id) - 1]; }

  /** How good both are, what is there already, and what comes next with its pieces so far. */
  get trays() {
    return Object.fromEntries(Object.entries(UPGRADES).map(([id, parts]) => {
      const next = parts.find(x => this.missing(x)) ?? '', all = pieces(next);
      return [id, { level: this.level(id), holds: this.holds(id), parts: parts.filter(x => !this.missing(x)), next, all, done: all - this.missing(next) }];
    }));
  }

  /** Hungry or thirsty. */
  /** How fast food and water go down: slower asleep, faster the more tired he is. */
  get needing() { return (this.asleep ? B.asleepNeeds : 1) * (1 + (B.tiredNeeds - 1) * this.data.tired); }

  wants(id) { return this.eats(id) && this.data.belly[id] <= B.hungryAt; }

  /** What he needs right now and cannot find: 'feed', 'water', both or nothing. */
  get needs() { return this.asleep ? [] : Object.keys(BOWLS).filter(id => this.wants(id) && !this.data.bowls[id].length); }

  /** Rested, full and not thirsty: he could fall asleep right here. */
  get comfy() { return this.data.tired <= B.restedAt && Object.keys(BOWLS).every(id => !this.eats(id) || this.data.belly[id] >= B.comfyAt); }

  /** Kilos more or less. The heavier he is, the less a meal adds and the more sport helps. Slim as he is, sport hardly changes him. Returns how many grams it was. */
  weigh(kg) {
    const { start, least, most } = B.weight, d = this.data, was = d.weight, heavy = (was - start) / (was > start ? most - start : start - least);      // 0 as in the beginning, 1 round as a ball, -1 slim
    d.weight = Math.min(most, Math.max(least, was + kg * (kg > 0 ? 1 - Math.max(0, heavy) : 1 + heavy)));
    return Math.round(Math.abs(d.weight - was) * 1000);
  }

  /** Tells the page when that changes. */
  feel() {
    const needs = this.needs, now = needs.join();
    if (now === this.needed) return;
    if (!this.needed) this.sadAt = this.now();
    this.needed = now;
    this.tell('need', needs);
  }

  /** How many more viewers can fill this bowl, those in the queue included. */
  room(id) { return this.holds(id) - this.data.bowls[id].length - this.waiting(id); }

  /** One portion more. True when it is full now. */
  fill(id, who) {
    const bowl = this.data.bowls[id];
    if (bowl && bowl.length < this.holds(id)) bowl.push(who);
  }

  /** There was a blueberry in his water. Thanks to whoever had filled it. */
  sweeten(who) {
    const d = this.data;
    if (!d.berry) return;
    d.berry = false;
    this.give(B.berryHearts, d.viewers[who]);
    this.tell('berry', { who: d.hidden.includes(who) ? '' : d.viewers[who]?.name ?? '' });
  }

  /** The one who paid for his next meal or drink: a name, or nothing. */
  host(id) { const who = this.data.bowls[id][0]; return this.data.hidden.includes(who) ? '' : this.data.viewers[who]?.name; }

  /** Messes only make sense while viewers can clean them up. */
  get messy() { return this.data.set.poop && this.offered.has('clean'); }

  /** Mocha decides something himself. The page plays it and calls begin and finish, like for a viewer. */
  own(id) { this.playing = true; this.tell('act', id); }

  // ---------------------------------------------------------------- building
  /** Is it his, and finished? The big things have to be built first. */
  made(id) { return !!this.data.items[id] && !this.missing(id); }
  broken(id) { return Object.hasOwn(this.data.broken, id); }
  /** Ready to use. */
  has(id) { return this.made(id) && !this.broken(id); }

  /** It stands on his floor right now and works, or he wears it. */
  uses(id) { return this.data.worn.includes(id) && !this.broken(id); }

  /** How many pieces it still needs. */
  missing(id) { return Math.max(0, pieces(id) - (this.data.built[id] ?? 0)); }

  /** What he could break now. Not the one from last time, if there is another one. Nothing while something broken still stands there. */
  get fragile() {
    const { worn, clumsy } = this.data, all = worn.some(id => this.broken(id)) ? [] : worn.filter(id => mending(id)), others = all.filter(id => id !== clumsy);
    return others.length ? others : all;
  }
  victim() { const all = this.fragile; return all.length ? this.pick(all) : undefined; }
  /** It only makes sense while viewers can help to repair it. */
  get rowdy() { return this.data.set.breaks && this.offered.has('fix') && this.fragile.length > 0; }

  /** It is broken: no use and no bonus until it is repaired. Nothing else is lost. */
  smash(id = this.victim()) {
    const d = this.data;
    if (!mending(id) || !this.uses(id)) return;
    d.broken[id] = 0;
    d.clumsy = id;
    d.tame = Math.round(this.between(...B.breakEvery));
    delete d.helpers[id];
    if (this.wish && REWARD[this.wish.id].gear === id) { this.wish = null; this.wishAt = this.now() + 20e3; this.tell('wish'); }
    this.tell('broke', { id });
    this.tell('wear');
  }

  /** How many pieces are left, to build it or to repair it. */
  left(id) { return this.broken(id) ? mending(id) - this.data.broken[id] : this.missing(id); }
  /** So many more are in. */
  put(id, n) { const list = this.broken(id) ? this.data.broken : this.data.built; list[id] = (list[id] ?? 0) + n; }

  /** What is broken and stands there: {id, slot, done, all}, or nothing. */
  get wreck() { const id = this.data.worn.find(x => this.broken(x)); return id ? { id, slot: ITEM[id].slot, all: mending(id), done: this.data.broken[id] } : null; }

  /** Viewers and material do the same for both of these, each with a reward of its own. kind: build or fix. */
  work(kind) { return kind === 'fix' ? this.wreck : this.site; }

  /** What is being built: {id, slot, done, all}, or nothing. */
  get site() {
    const { plan: id } = this.data;
    if (!id || !this.owns(id) || !this.missing(id)) return null;
    const all = pieces(id);
    return { id, slot: ITEM[id].slot, all, done: all - this.missing(id) };
  }

  /** How many pieces the streamer can add with the material he has. Those that viewers have paid for already are theirs. */
  usable(kind = 'build') {
    const work = this.work(kind);
    return work ? Math.max(0, Math.min(work.all - work.done - this.waiting(kind), this.data.stuff - this.using())) : 0;
  }

  /** Can this be built or used? What he has found, and the next step for each of his bowls. */
  owns(id) { return !!this.data.items[id] || Object.values(UPGRADES).some(all => all.find(x => this.missing(x)) === id); }

  /** Everything he has that is not finished. */
  get plans() { return Object.keys(BUILD).filter(id => this.owns(id) && this.missing(id)); }

  /** Viewers add a piece each. They bring it along, so it needs no material. id: what they have paid for, also when it was put away in the meantime. */
  build(people, id) {
    const d = this.data;
    let last;
    for (const p of people) {
      if (!id || !this.left(id)) break;
      this.put(id, 1);
      const who = d.helpers[id] ??= [];
      if (!who.includes(p.id)) who.push(p.id);
      last = d.viewers[p.id];
    }
    if (last) this.ready(id, last);
  }

  /** The streamer puts n pieces of material into what is being built or repaired. */
  craft(n, kind = 'build') {
    const d = this.data, work = this.work(kind);
    if (!work) return;
    n = Math.min(n, d.stuff, work.all - work.done);
    d.stuff -= n;
    this.put(work.id, n);
    this.ready(work.id);
  }

  /** Was that the last piece? Then it is his for good, and it stands there already. last: who has brought it. */
  ready(id, last) {
    const d = this.data, fix = this.broken(id);
    if (this.left(id)) return;
    const who = (d.helpers[id] ?? []).filter(x => !d.hidden.includes(x)).map(x => d.viewers[x]?.name).filter(Boolean);
    delete d.helpers[id];
    if (fix) delete d.broken[id];
    else if (d.plan === id) { d.plan = ''; if (d.items[id]) this.use(id); }  // a better bowl simply is there from now on
    d.tame = Math.max(d.tame, B.breakRest);
    this.give(B.builtHearts * (fix ? mending(id) : pieces(id)), last);
    this.tell('built', { id, who, ...(fix && { fix }) });
    this.tell('wear');
  }

  /** How much more material could be used: for everything that is not built yet, for repairs, and a little to keep. */
  get wanting() { return Math.max(0, Object.keys(BUILD).reduce((n, id) => n + this.missing(id), 0) + Object.keys(this.data.broken).reduce((n, id) => n + this.left(id), 0) + B.spare - this.data.stuff); }

  /** Material: so many pieces, the part after the point is luck. Never more than he could use. Returns how many it were. */
  loot(n) {
    n = Math.min(Math.floor(n + this.random()), this.wanting);
    this.data.stuff += n;
    return n;
  }

  makeWish(t) {
    const can = REWARDS.filter(r => r.wish && r.id !== this.lastWish && this.offered.has(r.id) && this.available(r.id));
    if (!can.length) return;
    const { id } = this.pick(can);
    this.lastWish = id;
    this.wish = { id, until: t + B.wishFor * MINUTE };
    this.tell('wish', this.wish);
  }

  newDay(t) {
    const d = this.data;
    if (d.today.people) d.crowd += (d.today.people - d.crowd) / 3;
    Object.assign(d, { day: this.dayOf(t), days: d.days + !d.gift, gift: true, quests: [], allDone: false, today: fresh().today });
    while (d.quests.length < B.quests) { const q = this.makeQuest(); if (!q) break; d.quests.push(q); }
    this.tell('day');
  }

  // ---------------------------------------------------------------- what viewers can do
  /** The rewards that are on the channel right now. Quests that became impossible are swapped. */
  offer(ids) {
    this.offered = new Set(ids);
    const d = this.data;
    d.quests = d.quests.map(q => (q.done || this.possible(QUEST[q.id]) ? q : this.makeQuest(q.bonus) ?? q));
  }

  /** Does this reward make sense at this moment? Others are hidden on Twitch until they do. */
  available(id) {
    const d = this.data, { when, gear } = REWARD[id];
    if (when === 'bowl') return this.room(id) > 0;
    if (when === 'mess') return d.set.poop && d.poop > 0;
    if (when === 'gear') return this.has(gear);
    if (when === 'build' || when === 'fix') { const work = this.work(when); return !!work && work.all - work.done > this.waiting(id); }
    return true;
  }

  begin(id) {
    this.playing = true;
    this.woken = this.asleep && !CALM.includes(id);
    if (this.woken) { this.asleep = false; this.tell('change'); }
  }

  /** Viewers pet him, whatever he is doing. That never waits, and never changes what he does. self: the streamer. He plays along with everything, but only chat moves the game forward. */
  pet(people = []) {
    for (const p of this.real(people)) this.score(REWARD.pet, p, p.cost ?? 0, this.now());
    this.tell('change');
  }

  /** The scene is over. people: [{id, name, cost}], or nobody when it was a test or Mocha's own idea. site: what was built in it. */
  finish(id, people = [], site) {
    people = this.real(people);
    const t = this.now(), d = this.data, r = REWARD[id], sport = r?.group === 'gym', host = id === 'eat' ? d.viewers[d.bowls.feed[0]] : null;
    this.playing = false;
    if (r && !people.length && !d.set.cheat) {               // the streamer's own, a test, or his material: it was nice to look at, and a mess comes back
      if (!this.asleep) this.napAt = t + this.between(...B.napAfter) * MINUTE;
      this.feel();
      this.tell('change');
      return;
    }
    if (id === 'break') this.smash(site);
    if (id === 'poop') { d.poop++; this.poopAt = t + this.between(...B.poopEvery) * MINUTE; }
    if (id === 'nap') { this.sulked = this.needs.length > 0; this.asleep = true; this.wakeAt = t + this.between(...B.napFor) * MINUTE; }
    else if (!this.asleep) this.napAt = t + this.between(...B.napAfter) * MINUTE;
    if (id === 'eat' || id === 'treat') this.poopAt = Math.min(this.poopAt, t + this.between(...B.poopAfterFood) * MINUTE);
    for (const [bowl, { act }] of Object.entries(BOWLS)) if (id === act) { if (bowl === 'water') this.sweeten(d.bowls.water[0]); d.bowls[bowl].shift(); d.belly[bowl] = 1; this.lasts[bowl] = this.lasting(bowl); }
    if (id === 'treat') d.belly.feed = 1;
    if (B.fills[id]) d.belly.feed = Math.min(1, Math.max(B.hungryAt, d.belly.feed) + B.fills[id]);      // helps for a few minutes, however hungry he was
    const more = this.weigh(B.weight[id === 'eat' ? 'meal' : id] || 0), less = r?.burn ? this.weigh(-r.burn) : 0;
    if (host && more) this.bump(host, 'fed', more);
    d.tired = Math.min(1, d.tired + (sport ? B.tires.gym : B.tires[id] ?? 0));
    if (id === 'clean' && d.poop) d.poop--;
    for (const p of people) {
      this.score(REWARD[id], p, p.cost ?? 0, t);
      const v = d.viewers[p.id];
      this.fill(id, p.id);
      if (id === 'water' && !d.berry && this.level(id) > 2 && (d.bowls.water.length >= this.holds(id) || this.random() < B.berry)) { d.berry = true; this.tell('serve', 'water'); }
      if (this.woken) this.bump(v, 'wake');
      if (more) this.bump(v, 'fed', more);
      if (less) this.bump(v, 'burn', less);
      if (sport) { this.bump(v, 'gym'); this.count('gym', v); }
    }
    if (id === 'build' || id === 'fix') this.build(people, site ?? this.work(id)?.id);
    if (r && !people.length) this.fill(id, '');                // a test that counts
    this.feel();
    this.tell('change');
  }

  /** How he takes it, after the scene: a surprise that is not one of his last three. Returns what to play, or '' while he sleeps. */
  react(id) {
    const can = (AFTER[this.woken ? 'wake' : id] ?? []).filter(x => !this.lately.includes(x));
    if (this.asleep || !can.length) return '';
    const how = this.pick(can);
    this.lately = [how, ...this.lately].slice(0, 3);
    return REACTIONS[how];
  }

  score(r, who, cost, t) {
    const d = this.data, today = d.today, isNew = !d.viewers[who.id];
    this.lastPlay = t;
    const v = d.viewers[who.id] ??= NOBODY();
    v.name = who.name;
    v.seen = t;
    this.plays++;
    if (v.day !== d.day) { Object.assign(v, { day: d.day, today: 0 }); today.people++; this.bump(v, 'days'); }
    if (this.counts && v.came !== d.day) { v.came = d.day; this.count('friends', v); }

    this.bump(v, r.id === 'fix' ? 'build' : r.id);               // for the leaderboard a repair is building, too
    this.bump(v, 'points', cost);

    let hearts = r.hearts;
    const granted = this.wish?.id === r.id;
    if (granted) {
      hearts *= B.wishTimes;
      this.bump(v, 'wish');
      this.wish = null;
      this.wishAt = t + this.between(...B.wishEvery) * MINUTE;
      this.tell('wish');
    }
    if (!v.s.hearts) hearts += B.newFriend;                  // the first time that counts
    const stuff = granted ? this.loot(B.loot.wish) : 0;
    this.tell('played', { reward: r, who: v.name, hearts, granted, isNew, stuff });
    this.give(hearts, v);
    this.count('any', v);
    this.count(r.id, v);
    if (granted) this.count('wish', v);
    if (this.counts && !today.kinds.includes(r.id)) { today.kinds.push(r.id); this.count('kinds', v); }
    this.tidy();
  }

  bump(v, stat, n = 1) { v.s[stat] = (v.s[stat] ?? 0) + n; }

  give(n, v) {
    const d = this.data;
    if (!this.counts) return;
    d.total += n;
    d.hearts += n;
    this.gained += n;
    if (v) { this.bump(v, 'hearts', n); v.today += n; }
    while (d.hearts >= d.need) {
      d.hearts -= d.need;
      d.level++;
      d.need = 5 * Math.round(Math.max(B.levelLeast(d.level), d.pace * B.levelMinutes(d.level)) / 5);
      const bones = B.levelBones(d.level), ticket = B.levelTicket(d.level);
      d.bones += bones;
      if (ticket) d.tickets++;
      this.tell('level', { level: d.level, bones, ticket, who: v?.name });
      this.count('levels', v);
    }
  }

  /** Only regulars are remembered for ever; the list may not grow without end. */
  tidy(most = 400) {
    const all = Object.entries(this.data.viewers);
    if (all.length <= most) return;
    all.sort((a, b) => a[1].s.hearts - b[1].s.hearts || a[1].seen - b[1].seen);
    for (const [id, v] of all.slice(0, most / 4)) if (v.day !== this.data.day) delete this.data.viewers[id];
  }

  // ---------------------------------------------------------------- quests
  possible({ id, needs }) {
    const { set } = this.data;
    if (needs === 'wishes') return REWARDS.some(r => r.wish && this.offered.has(r.id));
    if (needs === 'gym') return REWARDS.some(r => r.gear && this.offered.has(r.id) && this.made(r.gear));      // broken or not: then it is one more reason to repair it
    if (id === 'kinds') return this.offered.size > 5;
    return !needs || this.offered.has(needs) && (needs !== 'clean' || set.poop);
  }

  makeQuest(bonus = false) {
    const d = this.data, taken = d.quests.map(q => q.id);
    const can = QUESTS.filter(q => this.possible(q) && !taken.slice(-B.quests).includes(q.id) && !(bonus && (q.id === 'kinds' || q.crowd)));
    if (!can.length) return null;
    const q = this.pick(can);
    const n = Math.round(q.crowd ? q.crowd * d.crowd : q.share * d.rate * 90);
    return { id: q.id, n: Math.min(q.most, Math.max(q.least, n)), have: 0, ...(bonus && { bonus }) };
  }

  count(stat, v, n = 1) {
    if (!this.counts) return;
    for (const q of [...this.data.quests]) {
      if (q.done || QUEST[q.id].stat !== stat) continue;
      const add = Math.min(n, q.n - q.have);
      q.have += add;
      if (v) this.bump(v, 'quest', add);                      // every step counts for the leaderboard, not only the last one
      if (q.have === q.n) this.questDone(q, v);
    }
  }

  questDone(q, v) {
    const d = this.data, bones = q.bonus ? B.bonusBones : B.questBones;
    q.done = true;
    d.bones += bones;
    this.tell('quest', { text: questText(q), bones, who: v?.name, stuff: this.loot(q.bonus ? B.loot.bonus : B.loot.quest) });
    if (d.quests.every(x => x.done)) {
      if (!d.allDone) { d.allDone = true; d.bones += B.questAllBones; this.tell('quests', { bones: B.questAllBones, stuff: this.loot(B.loot.allDone) }); }
      d.quests = d.quests.filter(x => !x.bonus);
      const next = this.makeQuest(true);
      if (next) d.quests.push(next);
    }
    this.give(Math.max(15, Math.round(d.pace * B.questMinutes)), v);
  }

  // ---------------------------------------------------------------- the streamer's side: gift, boxes, closet
  /** Today's gift. Days without a stream lose nothing. */
  openGift() {
    const d = this.data;
    if (!d.gift || !this.counts) return null;
    d.gift = false;
    const bones = B.giftBones[(d.days - 1) % B.giftBones.length];
    if (bones) d.bones += bones; else d.tickets++;
    this.tell('change');
    return { bones, ticket: !bones };
  }

  /** How many boxes he can open right now. pay: 'bones' or 'ticket' */
  can(pay = 'bones') { return pay === 'ticket' ? this.data.tickets : Math.floor(this.data.bones / B.boxPrice); }

  /** Opens a box. Bones: most have only salt in them, or some material. A ticket: always an item, from the best box. It never brings the promised legendary thing and does not count for it, only luck does.
   *  Returns {kind, pay, id, rare, item, isNew, bones, set}, for a salty one {kind, pay, id, rare: -1, salt, stuff}, or null when there is nothing to pay with. */
  open(pay = 'bones') {
    const d = this.data, best = B.boxes.length - 1;
    if (!this.can(pay)) return null;
    // the promise: he never waits longer than this for something epic or legendary, and then the box shows it too
    const { luck } = this, gold = pay === 'ticket', least = gold ? 0 : this.least;
    if (gold) d.tickets--; else { d.bones -= B.boxPrice; d.salted = false; }
    d.pulls++;
    d.sinceEpic++;
    if (!gold) d.sinceLegend++;
    if (!gold && this.random() >= luck) { d.sinceItem++; return { kind: 0, pay, rare: -1, ...this.salty(luck) }; }
    if (!gold) d.sinceItem = 0;
    const kind = gold || least ? best : this.draw(B.boxes.map(b => b.chance)), rare = this.draw(B.boxes[kind].odds, least), { all, up } = this.pool(rare);
    const item = this.pick(up.length && this.random() < B.eventShare ? up : all);
    if (rare >= 2) d.sinceEpic = 0;
    if (rare === 3) d.sinceLegend = 0;
    return { kind, pay, id: item.id, rare: item.rare, ...this.own1(item) };
  }

  /** What comes out when there is nothing in it. */
  salty(luck) {
    const stuff = this.random() < B.stuffChance / (1 - luck) ? this.loot(1 + Math.floor(this.random() * B.stuffMost)) : 0;
    const { id, n } = B.salt[this.draw(B.salt.map(s => s.chance))], salt = stuff ? 0 : n;
    this.data.salt += salt;
    this.tell('change');
    return { id: stuff ? 'Planks' : id, salt, stuff };
  }

  /** How likely the next Mystery Box has an item in it, 0 to 1. */
  get luck() { return this.sure.item === 1 ? 1 : Math.min(1, B.itemChance * (this.data.salted ? B.shakeTimes : 1)); }

  /** Salt over the next Mystery Box. Not when there is an item in it anyway, that would be a waste. */
  get shakes() { return !this.data.salted && this.data.salt >= B.shakeSalt && this.sure.item > 1; }
  shake() {
    if (!this.shakes) return;
    this.data.salt -= B.shakeSalt;
    this.data.salted = true;
    this.tell('change');
  }

  /** Which items it can be when luck says so rare. all: only what he does not have yet, and when nothing so rare is left, the next better ones, then the others. up: those of the event. */
  pool(rare) {
    const { items } = this.data, news = ITEMS.filter(i => !items[i.id]), order = [...RARE.keys()].sort((a, b) => (a < rare) - (b < rare) || Math.abs(a - rare) - Math.abs(b - rare));
    const near = order.find(r => news.some(i => i.rare === r)) ?? rare, some = (news.length ? news : ITEMS).filter(i => i.rare === near);
    const gym = !this.sporty && Object.keys(items).length >= B.gymItem - 1 ? some.filter(i => i.slot === 'gym') : [];
    return { all: gym.length ? gym : some, up: gym.length || !news.length ? [] : some.filter(i => this.event?.up.includes(i.id)) };
  }

  /** What the next box promises at the least: 0 nothing, 2 epic, 3 legendary. */
  get least() { const d = this.data; return d.sinceLegend >= B.legendWithin - 1 ? 3 : d.sinceEpic >= B.epicWithin - 1 ? 2 : 0; }

  /** In how many boxes at the latest an item, something epic or better, and something legendary comes. 1: the next one. */
  get sure() {
    const d = this.data, within = (n, since) => Math.max(1, n - since);
    const legend = within(B.legendWithin, d.sinceLegend), epic = Math.min(within(B.epicWithin, d.sinceEpic), legend);
    return { item: Math.min(within(B.itemWithin, d.sinceItem), epic), epic, legend };
  }
  get sporty() { return ITEMS.some(i => i.slot === 'gym' && this.data.items[i.id]); }

  /** How likely exactly this thing is in the next Mystery Box, 0 to 1, with everything that counts: salt, the event, what he has, and what is promised. The same rules as in open(). */
  chance(id) {
    const { least } = this, best = B.boxes.length - 1, item = ITEM[id], sum = B.boxes.reduce((n, b) => n + b.chance, 0);
    const within = RARE.map((_, rare) => { const { all, up } = this.pool(rare), share = up.length ? B.eventShare : 0; return (up.includes(item) ? share / up.length : 0) + (all.includes(item) ? (1 - share) / all.length : 0); });
    return this.luck * B.boxes.reduce((n, b, kind) => {
      const box = least ? +(kind === best) : b.chance / sum, odds = b.odds.map((x, rare) => (rare < least ? 0 : x)), all = odds.reduce((x, y) => x + y, 0);
      return n + (all ? box * odds.reduce((m, x, rare) => m + x / all * within[rare], 0) : 0);
    }, 0);
  }

  /** For trying things out: all there is, and if asked everything built. only: just this one thing. */
  haveAll(built, only) {
    const d = this.data, { plan } = d;
    for (const i of ITEMS) if (i.id === (only ?? i.id)) d.items[i.id] ??= 1;
    if (built) for (const id in BUILD) if (id === (only ?? id)) d.built[id] = BUILD[id];
    if (built) for (const id in d.broken) if (id === (only ?? id)) delete d.broken[id];
    for (const s of SETS) if (!d.sets.includes(s.id) && s.items.every(i => d.items[i])) { d.sets.push(s.id); d.tickets++; }
    if (plan && !this.missing(plan)) { d.plan = ''; if (d.items[plan]) this.use(plan); }
    this.tell('wear');
    this.tell('change');
  }

  /** Every ticket, and as many boxes as there are bones for now. Salt is only on the first one. */
  openAll() {
    return ['ticket', 'bones'].flatMap(pay => Array(this.can(pay)).fill(pay)).map(pay => this.open(pay));
  }

  /** A number from least on, as likely as its share says. */
  draw(shares, least = 0) {
    let x = this.random() * shares.slice(least).reduce((a, b) => a + b, 0);
    for (let i = least; i < shares.length - 1; i++) if ((x -= shares[i]) < 0) return i;
    return shares.length - 1;
  }

  own1(item) {
    const d = this.data, isNew = !d.items[item.id];
    d.items[item.id] = (d.items[item.id] ?? 0) + 1;
    const bones = isNew ? 0 : B.double[item.rare];
    d.bones += bones;
    const set = SETS.find(s => !d.sets.includes(s.id) && s.items.every(i => d.items[i]));
    if (set) { d.sets.push(set.id); d.tickets++; this.tell('set', set); }
    this.tell('change');
    return { item, isNew, bones, set };
  }

  /** Puts something on or down, or away when it is there already. What is not finished stands there as a drawing, and viewers can help to build it.
   *  As many as the streamer likes, but only one of them is built at a time. Put away it keeps every piece, and once finished it is finished for good. */
  wear(id) {
    const d = this.data;
    if (!ITEM[id] || !this.owns(id)) return;
    if (this.missing(id)) d.plan = d.plan === id ? '' : id;
    else if (d.worn.includes(id)) d.worn = d.worn.filter(x => x !== id);
    else this.use(id);
    this.tell('wear');
    this.tell('change');
  }

  /** It is in use from now on. Where there is only room for one, the other one goes. */
  use(id) {
    const { slot } = ITEM[id];
    this.data.worn = [...this.data.worn.filter(x => x !== id && !(ONE.includes(slot) && ITEM[x].slot === slot)), id];
  }

  // ---------------------------------------------------------------- leaderboards
  /** Every board that has somebody on it: {id, icon, title, name, n, unit} */
  leaders() {
    const d = this.data, all = Object.entries(d.viewers).filter(([id]) => !d.hidden.includes(id));
    const out = [];
    for (const b of BOARDS) {
      let best, top = 0;
      for (const [id, v] of all) { const n = b.of(v, d.day); if (n > top) { top = n; best = [id, v]; } }
      if (best) out.push({ id: b.id, icon: b.icon, title: b.title, unit: b.unit, who: best[0], name: best[1].name, n: top });
    }
    return out;
  }
}
