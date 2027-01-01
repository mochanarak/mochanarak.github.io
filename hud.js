// What viewers see on stream: the info card, what Mocha needs over his head, and the name of whoever plays with him, right at the broom, the brush or the bowl.
// Pictures wherever they do, words only where they are needed. No text tells what happens: one can see it.
import BOARDS, { ICON } from './boards.js';
import { stillOpen } from './events.js';
import { ITEM, REWARD, questText, titleOf } from './game.js';
import { RARE } from './items.js';
import { say } from './lang.js';
import { $, el, icon as pic, names, picture, plus, units, whole } from './ui.js';

const NEWS_FOR = 8;                                     // seconds for one line of the card
const HELLO = { icon: 'paw', big: say('Play with Mocha', 'มาเล่นกับมอคค่ากันน้าบ') };

export class Hud {
  constructor(game) {
    Object.assign(this, { game, flashes: [], flashing: 0, clock: 0, boards: [], turn: 0, head: [0.5, 0.5], who: '', pats: [] });
    this.card = $('info'); this.bubble = $('bubble'); this.thought = $('wish'); this.label = $('tag');
  }

  // ---------------------------------------------------------------- the card
  /** After every change of the game. */
  update() {
    const { data } = this.game, { set } = data;
    this.card.hidden = !set.card;
    Object.assign(this.card.style, { fontSize: set.info.size + 'em', left: `min(${set.info.x * 100}%, calc(100% - 20.8em))`, top: `min(${set.info.y * 100}%, calc(100% - 8.2em))` });
    $('level').textContent = data.level;
    $('title').textContent = titleOf(data.level);
    $('bar').style.transform = `scaleX(${Math.min(1, data.hearts / data.need)})`;
    if (!this.flashing && (this.line?.id || this.line?.site)) this.write(this.line);     // a quest or a building site that is on the card counts along
  }

  /** Once a second. */
  tick() {
    if (this.flashing && !--this.flashing) { this.card.className = ''; this.clock = 0; }
    if (this.flashing) return;
    if (this.flashes.length) return this.show(this.flashes.shift());
    if (this.clock-- > 0) return;
    this.clock = NEWS_FOR;
    this.line = this.next();
    this.write(this.line, true);
  }

  /** Quests and hints take turns with the leaderboards. All boards come by once before one is repeated. */
  next() {
    const { data, wish, event } = this.game, { set } = data;
    if (this.turn % 5 === 2 && this.game.site) { this.turn++; return { site: 'build' }; }
    if (this.turn % 5 === 0 && this.game.wreck) { this.turn++; return { site: 'fix' }; }
    if (this.turn % 10 === 4 && event) { this.turn++; return { icon: event.icon, big: event.name, end: stillOpen(event.until, this.game.now()) }; }
    const quests = data.quests.filter(q => !q.done);
    if (++this.turn % 3 && set.boards) {
      if (!this.boards.length) this.boards = this.game.leaders().sort(() => Math.random() - 0.5);
      const b = this.boards.pop();
      if (b) return { icon: b.icon, small: b.title, big: this.name(b.name), end: b.unit && units(b.n, b.unit) };
    }
    if (quests.length && this.turn % 2) return { id: quests[this.turn % quests.length].id };
    if (wish) return { icon: 'thought', big: REWARD[wish.id].wish, end: pic(ICON[wish.id]) };
    if (quests.length) return { id: quests[this.turn % quests.length].id };
    return HELLO;
  }

  /** For trying it out: a ranking right now, this one or a different one each time. Nobody is on it yet: with a name that is made up. */
  award(id) {
    const at = BOARDS.findIndex(b => b.id === id), all = this.game.leaders(), b = BOARDS[this.shown = at < 0 ? ((this.shown ?? -1) + 1) % BOARDS.length : at], { name, n } = all.find(x => x.id === b.id) ?? { name: ['Ploy', 'Beam', 'Mint', 'Tee'][this.shown % 4], n: 7 };
    Object.assign(this, { flashing: 0, clock: NEWS_FOR, line: { icon: b.icon, small: b.title, big: this.name(name), end: b.unit && units(n, b.unit) } });
    this.card.className = '';
    this.write(this.line, true);
  }

  write({ id, site, icon, small, big, end, art }, fresh) {
    if (site) {
      const now = this.game.work(site);
      if (!now) return;
      ({ art, small, big, end } = { art: picture(now.id, 'icon'), big: ITEM[now.id].name, end: `${now.done} / ${now.all}`, small: site === 'fix' ? say('Help Mocha repair', 'ช่วยมอคค่าซ่อม') : say('Help Mocha build', 'ช่วยมอคค่าสร้าง') });
    }
    const q = id && this.game.data.quests.find(x => x.id === id);
    if (id && !q) return;
    if (q) ({ icon, big, end } = { icon: q.bonus ? 'star' : 'scroll', big: questText(q), end: `${q.have} / ${q.n}` });
    const line = el('div', { className: 'line' + (fresh ? ' fresh' : '') }, art ?? pic(icon, 'icon'),
      el('div', {}, small && el('small', {}, small), el('b', {}, big)), end && el('span', { className: 'end' }, end));
    $('news').replaceChildren(line);
  }

  /** Something great happened: the card changes its colour for a few seconds. They wait for each other. */
  flash(f) { if (this.game.data.set.card) this.flashes.push({ seconds: 5, ...f }); if (!this.flashing) { this.clock = 0; this.tick(); } }

  show(f) {
    this.flashing = this.flashes.length > 2 ? 2 : f.seconds;
    this.card.className = 'flash ' + f.tone;
    this.write(f, true);
  }

  level({ level, bones, ticket, who }) {
    const last = this.flashes.at(-1);
    if (last?.tone === 'level') this.flashes.pop();                               // two levels at once: only the last one
    this.flash({ tone: 'level', icon: 'star', small: who && say(`Thank you, ${this.name(who)}`, `ขอบคุณน้าบ ${this.name(who)}`), big: `Level ${level}`, end: ticket ? plus(1, 'ticket') : plus(bones, 'bones') });
  }

  /** got: what came out of the boxes. */
  prize(got) {
    const best = got.reduce((a, b) => (b.rare > a.rare ? b : a)), news = got.filter(g => g.isNew).length, sum = what => got.reduce((n, g) => n + (g[what] ?? 0), 0), salt = sum('salt'), stuff = sum('stuff');
    if (!best.item) return this.flash({ tone: 'r0', seconds: 3.5, icon: stuff ? 'wood' : 'salt', small: '', big: stuff ? say('Material', 'วัสดุ') : say('Salty!', 'เกลือ!'), end: [stuff ? plus(stuff, 'wood') : null, stuff && salt ? ' ' : null, salt ? plus(salt, 'salt') : null].filter(Boolean) });
    const rare = RARE[best.item.rare];
    this.flash({ tone: 'r' + best.item.rare, seconds: 6, art: picture(best.item.id, 'icon'),
      small: got.length > 1 ? say(`${news} new`, `ของใหม่ ${news} ชิ้น`) : (best.isNew ? say('New! ', 'ของใหม่! ') : '') + rare, big: best.item.name, end: got.length > 1 ? rare : best.bones ? plus(best.bones, 'bones') : '' });
  }

  name(n) { return this.game.data.set.names ? n : say('A viewer', 'ผู้ชม'); }

  /** Several people, if the streamer shows names at all. */
  all(who) { return this.game.data.set.names ? names(who) : say(who.length > 1 ? `${who.length} viewers` : 'a viewer', `ผู้ชม ${who.length} คน`); }

  // ---------------------------------------------------------------- whose turn it is
  /** The names for the scene that starts now. They show up as soon as Unity says where: see Sign in MochaBrain.cs. */
  tag(people) {
    clearTimeout(this.untagging);
    this.label.classList.remove('on');
    this.who = this.game.data.set.names ? names(people) : '';
  }

  /** Where the broom, the brush, the bowl ... is, in parts of the screen. under: the name hangs below it. Nothing: it was put away. */
  tool(at, under) {
    const { label } = this, on = label.classList.contains('on');
    if (!at) {
      if (!on) return;
      this.who = '';
      this.untagging = setTimeout(() => label.classList.remove('on'), Math.max(0, 2500 - (performance.now() - this.since)));       // long enough to read it
      return;
    }
    if (!this.who) return;
    if (!on) { label.textContent = this.who; label.style.transition = 'none'; this.since = performance.now(); }                     // it does not fly in from its last place
    const { clientWidth: W, clientHeight: H } = $('play'), { offsetWidth: w, offsetHeight: h } = label;
    const x = Math.min(W - w - 6, Math.max(6, at[0] * W - w / 2)), y = Math.min(H - h - 6, Math.max(6, at[1] * H - (under ? 0 : h)));
    label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (!on) { label.offsetWidth; label.style.transition = ''; label.classList.add('on'); }
  }

  // ---------------------------------------------------------------- over his head
  /** Only for the streamer: something is wrong. */
  say(what) {
    clearTimeout(this.hushing);
    this.bubble.replaceChildren(whole(what));
    this.bubble.classList.add('on');
    this.thought.classList.remove('on');
    this.follow();
  }

  /** A heart floats up next to the bubble. How many he got stays a secret: viewers like to find out themselves what he loves most. */
  heart() {
    const e = el('span', { className: 'gain' }, pic('heart'));
    e.onanimationend = () => e.remove();
    $('over').append(e);
    const [x, y] = this.head;
    e.style.left = (x + (Math.random() - 0.5) * 0.05) * 100 + '%';
    e.style.top = y * 100 + '%';
  }

  /** Somebody pets him. The name comes with the hand. */
  pets(people) { this.pats.push(people); if (this.pats.length > 6) this.pats.shift(); }

  /** A hand has arrived there: the name floats up from it with a heart. */
  hand([x, y]) {
    const people = this.pats.shift() ?? [], who = this.game.data.set.names ? names(people) : '', turn = this.pat = ((this.pat ?? 0) + 1) % 3;
    const e = el('span', { className: who ? 'gain pets' : 'gain' }, pic('heart'), who && el('b', {}, who));
    e.onanimationend = () => e.remove();
    e.style.left = Math.min(0.95, Math.max(0.05, x)) * 100 + '%';
    e.style.top = `calc(${y * 100}% + ${[0, 0.9, -0.9][turn]}em)`;                            // so that names do not cover each other
    $('over').append(e);
  }

  hush(wait = 500) { clearTimeout(this.hushing); this.hushing = setTimeout(() => { this.bubble.classList.remove('on'); this.think(); }, wait); }

  /** Hungry or thirsty: a picture of what he needs. Nothing else shows up here, a wish is only on the card. clear: a box is in play, nothing may cover it. */
  think(clear = this.clear) {
    this.clear = clear;
    const { needs } = this.game, on = needs.length > 0 && !clear && !this.bubble.classList.contains('on');
    if (on) this.thought.replaceChildren(...needs.map(id => pic(ICON[id])));
    this.thought.classList.toggle('on', on);
    this.follow();
  }

  /** Where his head is, in parts of the screen. */
  at(u, v) { this.head = [u, v]; this.follow(); }

  follow() {
    const [u, v] = this.head, { clientWidth: W, clientHeight: H } = $('play');
    for (const e of [this.bubble, this.thought]) {
      if (!e.classList.contains('on')) continue;
      const w = e.offsetWidth / 2 + 6, h = e.offsetHeight + H * 0.028;
      const x = Math.min(W - w, Math.max(w, u * W)), y = Math.max(h + 4, v * H);
      e.style.transform = `translate(${(x - w + 6).toFixed(1)}px, ${(y - h).toFixed(1)}px)`;
      e.style.setProperty('--tail', `${Math.min(w * 2 - 40, Math.max(20, u * W - x + w - 6)).toFixed(1)}px`);
    }
  }
}
