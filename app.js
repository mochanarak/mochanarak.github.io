// The overlay: what viewers see. It keeps the game, talks to Twitch and tells Unity what to show.
// The streamer's controls are panel.html: as a dock in OBS, or in the sheet that opens on this page. They talk over a BroadcastChannel,
// which never leaves the browser.
import B from './balance.js';
import config from './config.js';
import { plan, stillOpen } from './events.js';
import { forUnity, stage } from './floor.js';
import { BOWLS, Game, ITEM, REWARD } from './game.js';
import { mending } from './items.js';
import { Hud } from './hud.js';
import { say, speak, thai } from './lang.js';
import { Petting } from './petting.js';
import { Place } from './place.js';
import { Queue } from './queue.js';
import { pack } from './mirror.js';
import { Rate } from './rate.js';
import REWARDS, { GONE, price, titleNow } from './rewards.js';
import { Save, fromCode, toCode } from './save.js';
import { foreman } from './site.js';
import { Twitch, terms, termsOf } from './twitch.js';
import { THINGS, carry as bring, pickable, placeOf, spots, where } from './things.js';
import { $, el, gains, picture as item, plus } from './ui.js';

// The first visit in a normal browser: how to put him into OBS comes first (setup.js). Mocha waits until that is done, so he never runs twice.
let guide = false;
try { guide = !window.obsstudio && !location.search && localStorage.getItem('mocha.setup') !== 'done'; } catch { /* storage is switched off */ }
if (guide) { location.replace('setup.html'); await new Promise(() => {}); }

const page = document.body, canvas = $('stage'), sheet = $('sheet');
const options = new URLSearchParams(location.search), inObs = !!window.obsstudio, here = location.host;
const fake = ['localhost', '127.0.0.1'].includes(location.hostname) && options.has('fake');      // practice with Tools/fake-twitch, only on this computer
const mine = fake ? 'mocha.practice' : 'mocha';

// See-through inside OBS, a plain room in a normal browser. ?bg=green for a chroma key, ?bg=clear to force see-through.
page.className = { green: 'green', clear: '' }[options.get('bg')] ?? (inObs ? '' : 'room');

// Only the streamer's own page has the menu. In OBS this page is what viewers see: no menu, no button, whatever the mouse does.
const yard = $('play'), shape = () => yard.clientWidth / yard.clientHeight;
$('gear').hidden = inObs;
$('sheet').title = say("Mocha's control panel", 'แผงควบคุมมอคค่า');
$('gear').textContent = say("Open Mocha's panel", 'เปิดแผงควบคุมมอคค่า');
if (thai) document.title = 'มอคค่า';
if (thai) $('notice').replaceChildren(el('b', {}, 'โหลดมอคค่าไม่สำเร็จ'), ' ลองเช็กอินเทอร์เน็ต แล้วรีเฟรชหน้านี้อีกครั้ง');

// ------------------------------------------------------------------ the parts
const save = new Save(mine + '.game'), channel = new BroadcastChannel(mine);
const PLAN = mine + '.events';
let known = '', prices = null;
try { known = localStorage.getItem(PLAN) ?? ''; const { events, prices: p } = JSON.parse(known || '{}'); plan(events); prices = price(p); } catch { /* the built-in events and prices */ }
const game = new Game({
  data: save.load(), tell: (what, x) => heard[what]?.(x),
  waiting: id => [queue.now, ...queue.jobs].reduce((n, j) => n + (j?.id === id && !j.over ? game.real(j.people).length + (j.pieces ?? 0) : 0), 0),
  using: () => using(), live: false,
});
const hud = new Hud(game);
const queue = new Queue({
  play,
  drop: people => twitch.settle(people, false),
  joins: j => j.id !== 'clean' || queue.jobs.filter(w => w.id === 'clean').length >= game.data.poop,       // three messes need three cleaners
});
/** Their names, without those the streamer has hidden. */
const unhidden = people => people.filter(p => !game.data.hidden.includes(p.id)).map(p => p.name);
let turn = null;                                        // who was here last, for the bar in OBS
const came = (id, people) => { if (people.length) { turn = { id, who: unhidden(people) }; post(); } };
const SAMPLE = [say('Viewer name', 'ชื่อคนดู')];          // for tests from the panel
const petting = new Petting({ touch(people) {
  send('Pet');
  game.pet(people);
  twitch.settle(people, true);
  hud.pets(people.length ? unhidden(people) : SAMPLE);
  came('pet', people);
  pace();
} });
const twitch = new Twitch({
  clientId: fake ? 'fake-client' : config.clientId, list: REWARDS, gone: GONE,
  prices, onPrices: () => note(say('Mocha has new reward prices.', 'มอคค่าอัปเดตราคา Reward แล้ว')),
  ...(fake && { key: 'mocha.practice', at: { id: location.origin + '/oauth2', api: location.origin + '/helix', socket: `ws://${here}/ws`, trusts: u => u.startsWith(`ws://${here}/`) } }),
  available: kind => !REWARD[kind] || game.available(kind), titleNow: kind => titleNow(kind, game.work(kind)), onAir: yes => { game.live = yes; post(); },
  onRedeem: r => {
    if (r.kind === 'pet') { petting.add(r); return true; }
    if (['bowl', 'build', 'fix', 'gear'].includes(REWARD[r.kind].when) && !game.available(r.kind)) return false;     // it was filled, finished, put away or broken a moment ago: the points go back
    queue.add(r.kind, r);
    sync();
    return true;
  },
  onRewards: () => { offer(); post(); },
  onState,
});

// ------------------------------------------------------------------ Unity
const SHARP = Math.min(devicePixelRatio, 1.5);         // pixels of the canvas for one pixel of the page
let unity, loaded = 0, view, told = '', age = 0;
const send = (method, text = '') => unity?.SendMessage('Mocha', method, String(text));
const look = () => game.data.worn.map(id => `${ITEM[id].slot}:${id}`).join();
const worn = slot => game.data.worn.filter(id => ITEM[id].slot === slot);

const HAT = 0.13;                                     // metres that each further hat makes him higher, see MochaCloset.cs
/** The canvas only covers the floor and Mocha. Boxes come from the top of the screen, so for them it grows for a moment. */
let edge = '';                                        // the whole floor, as Unity knows it
let wide = false, small = 0, late = 0;                // late: frames since the canvas should have moved, 0 when it is where it belongs
function place() {
  view = stage(game.data.set.floor, shape(), wide || editing, Math.max(0, ...[...worn('gym'), game.site?.id].map(id => sizes[id]?.[3] ?? 0)), HAT * Math.max(0, worn('head').length - 1));
  const numbers = forUnity(view);
  if (numbers !== told) {
    late ||= 1;
    send('Stage', told = numbers);
    if (loaded < 2) settle();
  }
  const rim = game.data.set.ground === 'full' ? view.rim.flat().map(x => x.toFixed(4)).join() : '';
  if (rim && rim !== edge) send('Rim', edge = rim);
  furnish();
  drawMap();
}
/** Where the info card is, in parts of the whole picture: the middle, half as wide and high, and how round. Unity leaves the floor out there, so the card is in front of the floor, and he and his things are in front of the card. */
let covered = '';
function card() {
  const e = $('info'), all = yard.getBoundingClientRect(), r = e.getBoundingClientRect();
  const now = r.width && all.width ? [(r.x + r.width / 2 - all.x) / all.width, (r.y + r.height / 2 - all.y) / all.height, r.width / 2 / all.width, r.height / 2 / all.height, parseFloat(getComputedStyle(e).borderTopLeftRadius) / all.height].map(x => x.toFixed(5)).join() : '0,0,0,0,0';
  if (now !== covered) send('Card', covered = now);
}
new ResizeObserver(() => loaded === 2 && card()).observe($('info'));
const drawMap = () => editing && map.draw(game.data.set, view.cam.aspect, stand);

/** Where his things stand. While the streamer has one in the hand, the others stay where they are. */
const sizes = {};                                     // in metres, see things.js. Unity tells
let stand = {}, stood = '', lifted = '', drop = 0, rubbing = 0;
function furnish(again) {
  if (!view) return;                                  // too early, begin() asks again
  const { site } = game, bowl = (id, plain) => [...(game.eats(id) ? [plain, ...game.trays[id].parts] : []), ...(site?.slot === id ? [site.id] : [])].join('+');
  const things = [...game.data.worn, ...(site && placeOf(site) === site.id ? [site.id] : [])].filter(id => THINGS[id]);
  if (!lifted) stand = spots(view, game.data.set.things, { feed: bowl('feed', worn('bowl')[0] ?? 'Bowl'), water: bowl('water', 'WaterBowl'), things }, sizes);
  const now = Object.entries(stand).map(([k, { s, d }]) => `${k}:${s.toFixed(3)},${d.toFixed(3)}`).join(';');
  if (now !== stood || again) send('Places', stood = now);
}
/** Unity takes its size from here, not from what is on the page: the old picture stays where it was until the new one is painted. Otherwise it would be stretched for a moment. */
canvas.getBoundingClientRect = () => {
  const r = yard.getBoundingClientRect(), { x, y, w, h } = view?.box ?? { x: 0, y: 0.8, w: 1, h: 0.2 };       // a guess until Mocha is awake
  return new DOMRect(r.x + x * r.width, r.y + y * r.height, w * r.width, h * r.height);
};
/** Called after every frame while the canvas has to move. The frame that has the new size takes its new place, both at once. */
function settle() {
  const r = canvas.getBoundingClientRect(), { x, y, w, h } = view.box, fits = Math.abs(canvas.width - r.width * SHARP) < 2 && Math.abs(canvas.height - r.height * SHARP) < 2;
  if (loaded === 2 && !fits && late++ < 5) return;
  late = 0;
  Object.assign(canvas.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' });
}
function grow(on) {
  clearTimeout(small);
  if (on) { wide = true; place(); } else small = setTimeout(() => { wide = false; rate.fresh = 2; place(); }, 1200);       // the last confetti still falls
}
addEventListener('resize', () => size());

/** Needs both: the page has Unity, and Mocha has woken up in it. */
const begin = () => { if (++loaded === 2) { arrange(); canvas.style.visibility = 'visible'; queue.done(); petting.ready = true; petting.next(); } };

/** Puts everything on the screen the way the game says. */
function arrange() {
  told = stood = edge = covered = '';
  place();
  send('Floor', game.data.set.ground);
  dress(true);
  send('Mess', game.data.poop);
  offer();
  bowls(true);
  body(true);
  send('Need', game.needs);
  hud.update();
  card();
  hud.think();
  post();
}

/** What he wears and what stands on his floor, what is being built there: "gym:Treadmill:0.25", a quarter of it is done. And what of it is broken: "House:0.5", half repaired. */
let dressed = '', built = '', cracked = '';
const rising = {};                                    // what viewers and material work on, to build and to repair
/** The streamer has just used material: it goes in when the hammer has done its work. kind: only for building (build) or a repair (fix). */
const using = kind => [queue.now, ...queue.jobs].reduce((n, j) => n + (j && !j.over && (!kind || j.id === kind) ? j.pieces ?? 0 : 0), 0);
/** What is being built or repaired, with all the panel wants to know. */
const workOf = kind => { const w = game.work(kind), { viewers, hidden, helpers } = game.data; return w && { ...w, usable: game.usable(kind), using: using(kind), helpers: (helpers[w.id] ?? []).filter(id => !hidden.includes(id)).map(id => viewers[id]?.name).filter(Boolean) }; };
function dress(again) {
  const { site } = game, now = look(), next = site ? [site.slot, site.id, (site.done / site.all).toFixed(3)].join(':') : '', bad = game.data.worn.filter(id => game.broken(id)).map(id => `${id}:${(game.data.broken[id] / mending(id)).toFixed(3)}`).join();
  const wear = () => (now !== dressed || again) && send('Wear', dressed = now), build = () => (next !== built || again) && send('Site', built = next);
  build(); wear();                                    // a finished thing takes the place of its plan
  if (bad !== cracked || again) send('Broken', cracked = bad);
  for (const kind of ['build', 'fix']) {
    const id = game.work(kind)?.id;
    if (id === rising[kind]) continue;
    rising[kind] = id;
    twitch.settle(queue.leave(kind), false);                      // it was put away or finished: whoever still waits to help gets the points back
  }
}

/** His bowls as Unity shows them: how full food and water are, 0 to 3, how good they are, 1 to 3, and whether a blueberry floats in the water. -1: viewers cannot fill it, so there is none. */
const heap = (id, n) => Math.ceil(3 * n / game.holds(id));
let filled = '';
function bowls(again) {
  const ids = Object.keys(BOWLS), now = [...ids.map(id => (game.eats(id) ? heap(id, game.data.bowls[id].length) : -1)), ...ids.map(id => game.level(id)), game.data.berry ? 1 : 0].join();
  if (now === filled && !again) return;
  furnish();
  send('Bowls', filled = now);
}

/** How heavy he is, how round that makes him, and whether he is out of breath. Whether he has scales. */
let shown = '';
function body(again) {
  const { weight, tired } = game.data, [slim, ball] = B.weight.round;
  const now = [weight.toFixed(2), Math.min(1, (weight - slim) / (ball - slim)).toFixed(3), tired >= B.tiredAt ? 1 : 0, game.uses('Scale') ? 1 : 0].join();
  if (now !== shown || again) send('Body', shown = now);
}

let him = null;                                       // where he is in the picture, for the streamer's hand
window.addEventListener('mocha', ({ detail }) => {
  if (/^(at|pet|tool)\b/.test(detail)) {              // places in his picture
    const [what, x, y, under, ...edge] = detail.split(' '), { box } = view, at = x && [box.x + x * box.w, box.y + (1 - y) * box.h];
    if (edge.length) { const [l, b, r, t] = [under, ...edge].map(Number); him = { x: box.x + (l + r) / 2 * box.w, y: box.y + (1 - (b + t) / 2) * box.h, w: (r - l) / 2 * box.w, h: (t - b) / 2 * box.h }; }
    return what === 'at' ? hud.at(...at) : what === 'pet' ? hud.hand(at) : hud.tool(at, under === '1');
  }
  if (detail.startsWith('sizes ')) return detail.slice(6).split(';').forEach(t => { const [id, ...n] = t.split(','); sizes[id] = n.map(Number); });
  if (detail === 'ready') return begin();
  if (detail === 'open') return reveal();
  const job = queue.now;
  if (job?.box || job?.tall) grow(false);
  if (job?.box) { reveal(); game.finish('box'); }
  else if (job && !job.over) {
    const { level } = game.data, { people } = job;
    job.over = true;
    if (job.pieces && job.site === game.work(job.id)?.id) game.craft(job.pieces, job.id);
    game.finish(job.id, people, job.site);
    if (job.id === 'break') send('Broken', cracked);           // he was faster than the streamer, or the other way round: the game knows
    if (job.id === 'clean') send('Mess', game.data.poop);      // the streamer has swept: only viewers can clean up, so it is back
    twitch.settle(people, true);
    job.people = [];                                  // they had their turn. What follows is his own surprise: only if nobody waits, and a new level has its own joy
    const theirs = people.length || job.test || job.pieces || MEALS[job.id];
    const then = theirs && !queue.jobs.length && !queue.held && !queue.unseen && game.data.level === level && game.react(job.id);
    if (then) { age = 0; return send('Play', then); }
  }
  queue.done();
  if (!queue.now) { hud.clear = false; hud.hush(); }
});

function play(job) {
  age = 0;
  game.begin(job.id);
  hud.clear = !!job.box;
  pace();
  hud.tag(job.box ? [] : job.test ? SAMPLE : job.people.length ? unhidden(job.people) : [MEALS[job.id] && game.host(MEALS[job.id])].filter(Boolean));       // he eats: whoever has filled the bowl
  came(job.id, job.people);
  if (job.box) { wishes.rub(); grow(true); return send('Play', job.box); }      // boxes come from the top
  const what = REWARD[job.id];
  if (what?.tall) { job.tall = true; grow(true); }                // so does he, on a trampoline
  const work = ['build', 'fix'].includes(job.id) && game.work(job.id), n = game.real(job.people).length, more = work ? Math.min(1, (work.done + n + (job.pieces ?? 0)) / work.all).toFixed(3) : BOWLS[job.id] ? heap(job.id, Math.min(game.holds(job.id), game.data.bowls[job.id].length + (n || +game.data.set.cheat))) : MEALS[job.id] ? heap(MEALS[job.id], game.data.bowls[MEALS[job.id]].length - 1) : '';
  if (job.id === 'break') { job.site ??= game.victim(); return send('Play', job.site ? 'break:' + job.site : 'Smirk*1'); }
  if (work) job.site ??= work.id;
  if (job.id === 'fix') return send('Play', work ? `fix:${work.id},${more}` : 'Wow*1');
  send('Play', (what?.play ?? job.id) + (more === '' ? '' : ':' + more));
}
const MEALS = Object.fromEntries(Object.entries(BOWLS).map(([id, b]) => [b.act, id]));       // eat: feed, drink: water

function loadMocha() {
  const d = page.dataset, s = el('script', { src: d.loader });
  s.onerror = () => { twitch.setAwake(false); $('notice').hidden = false; };
  s.onload = () => createUnityInstance(canvas, {
    dataUrl: d.data, frameworkUrl: d.framework, codeUrl: d.code, companyName: 'Mocha', productName: 'Mocha', productVersion: d.version,
    webglContextAttributes: { alpha: true, premultipliedAlpha: true },
    devicePixelRatio: SHARP,
    errorHandler: text => { console.error(text); return true; },             // Unity would open a message box, and everything would stand still behind it. A scene that got stuck starts over by itself, see age
    showBanner: (text, how) => { console.warn(text); if (how === 'error') restart(); },
  }).then(u => { unity = u; begin(); up(); }, s.onerror);
  page.append(s);
}

/** Something is badly stuck: start fresh. The game is saved, waiting viewers get their points back on the way. Not more than 3 times. */
function restart() {
  const n = +sessionStorage.getItem('mocha.restarts') || 0;
  if (n >= 3) return;
  sessionStorage.setItem('mocha.restarts', n + 1);
  location.reload();
}

// Unity ends every frame by painting the canvas solid (a clear that only writes alpha). Skipping it keeps the background see-through.
// The mask is remembered here: asking WebGL for it makes the processor wait for the graphics card in every frame.
const { clear, colorMask } = WebGL2RenderingContext.prototype;
let onlyAlpha = false;
WebGL2RenderingContext.prototype.colorMask = function (r, g, b, a) {
  onlyAlpha = a && !r && !g && !b;
  colorMask.call(this, r, g, b, a);
};
WebGL2RenderingContext.prototype.clear = function (what) {
  if (onlyAlpha && what === this.COLOR_BUFFER_BIT && !this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) return drawn(this);
  clear.call(this, what);
};

// ------------------------------------------------------------------ the streamer's own game comes first
const rate = new Rate();
let frames = 0, ask = false, wait = null, sent = 0;
/** A frame is ready. Once a second: how long does the graphics card need for it? */
function drawn(gl) {
  frames++;
  if (late) settle();
  if (watched && !late && performance.now() > watched.next) picture();
  if (!ask) return;
  ask = false;
  const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), from = performance.now();
  gl.flush();
  const look = () => {
    wait = performance.now() - from;
    if (done && wait < 200 && gl.getSyncParameter(done, gl.SYNC_STATUS) === gl.UNSIGNALED) return setTimeout(look, 2);
    gl.deleteSync(done);
  };
  setTimeout(look, 2);
}
/** The menu in OBS stands alone. When it is wide enough to have a play area, it gets every picture that viewers get, only smaller.
 *  As it is, not packed as an image file: packing takes longer than drawing, and the play area would stutter. */
let watched = null;
const sketch = new OffscreenCanvas(1, 1), pen = sketch.getContext('2d');
function picture() {
  const now = performance.now(), { box } = view;
  if (now > watched.until) { eyes.disconnect(); return watched = null; }
  const w = Math.max(1, Math.round(watched.w * box.w)), h = Math.max(1, Math.round(w * canvas.height / canvas.width));
  if (sketch.width !== w || sketch.height !== h) [sketch.width, sketch.height] = [w, h];
  pen.drawImage(canvas, 0, 0, w, h);
  const look = sketch.transferToImageBitmap();        // this also empties the sketch
  channel.postMessage({ look, at: box, size: [yard.clientWidth, yard.clientHeight], him });
  look.close();
  if (telling) { clearTimeout(telling); tellHud(); }  // names move together with the picture
  watched.next = now + 3 * (performance.now() - now); // a slow computer leaves some out, viewers come first
}
/** The bubbles and the info card go along whenever they change. Nobody watches: nothing to do. */
let telling = 0;
const eyes = new MutationObserver(() => { telling ||= setTimeout(tellHud, 100); });
function tellHud() {
  telling = 0;
  channel.postMessage({ hud: ['main', 'play', yard.className, '', false, pack($('info')), pack($('over'))] });
}
function pace() {
  const fps = rate.pick(game.data.set.motion, { scene: !!queue.now || petting.busy || !!carrying || !!editing || !!lifted || !!rubbing, box: wide || !!lifted });
  if (fps !== sent && loaded === 2) send('Rate', sent = fps);
}
let second = performance.now();
setInterval(() => {
  const now = performance.now(), was = rate.busy;
  if (loaded === 2 && !document.hidden && !wide) rate.feel(frames * 1000 / (now - second), wait);
  [second, frames, wait, ask] = [now, 0, null, true];
  pace();
  if (was !== rate.busy) post();
}, 1000);

// ------------------------------------------------------------------ the game says something
const heard = {
  act(id) { if (queue.idle && queue.ready) queue.add(id); else game.playing = !!queue.now && !queue.now.over; },      // over: only his surprise is left, nobody tells the game when that ends. He asks again a second later
  change() { save.soon(game.data); bowls(); body(); dress(); hud.update(); sync(); post(); },
  need(needs) { send('Need', needs); hud.think(); post(); },
  played({ reward, granted, stuff }) { if (reward.id !== 'pet') hud.heart(); if (granted) hud.flash({ tone: 'wish', icon: 'heart', big: say('Mocha is so happy', 'มอคค่าดีใจมากเลย'), end: gains({ stuff }) }); },
  wish(w) { if (w && queue.idle) send('Want'); post(); },
  level(l) { hud.level(l); send('Cheer'); },
  quest({ text, bones, who, stuff }) { hud.flash({ tone: 'quest', icon: 'scroll', small: who ? say(`Thank you, ${hud.name(who)}`, `ขอบคุณ ${hud.name(who)}`) : '', big: text, end: gains({ bones, stuff }) }); },
  quests({ bones, stuff }) { hud.flash({ tone: 'quest', icon: 'trophy', big: say('Good job, chat!', 'เก่งมากน้าบทุกคน'), end: gains({ bones, stuff }) }); },
  serve(id) { bowls(); send('Serve', id); },
  berry({ who }) { hud.flash({ tone: 'wish', art: item('BerryBush', 'icon'), small: who ? say(`${hud.name(who)}'s water had a surprise in it`, `น้ำของ ${hud.name(who)} มีเซอร์ไพรส์`) : '', big: say('A blueberry!', 'เจอบลูเบอร์รี!') }); },
  built({ id, who, fix }) {
    const all = hud.all(who), { name } = ITEM[id];
    hud.flash({ tone: 'r' + ITEM[id].rare, seconds: fix ? 6 : 9, art: item(id, 'icon'), small: !who.length ? '' : fix ? say(`Repaired by ${all}`, `ซ่อมโดย ${all}`) : say(`Built by ${all}`, `สร้างโดย ${all}`), big: fix ? say(`${name} works again!`, `${name} ใช้ได้แล้ว!`) : say(`${name} is ready!`, `${name} เสร็จแล้ว!`) });
  },
  broke({ id }) {
    hud.flash({ tone: 'quest', seconds: 6, art: item(id, 'icon'), small: say('Oops!', 'อุ๊ย!'), big: say(`Mocha broke the ${ITEM[id].name}`, `มอคทำ${ITEM[id].name}พัง`) });
    for (const r of REWARDS) if (r.gear === id) twitch.settle(queue.leave(r.id), false);      // whoever waits for it gets the points back
  },
  tidy() { send('Mess', 0); this.change(); },
  event(e) { if (e) hud.flash({ tone: 'quest', icon: e.icon, big: e.name, end: stillOpen(e.until) }); post(); },
  day() { save.keep(game.data); this.change(); },
  wear() { place(); dress(); },
};

/** The game only asks for rewards that viewers can really redeem. */
let offered = '';
function offer() {
  const on = [...twitch.mine.values()].filter(r => r.is_enabled || r.is_paused).map(r => twitch.kindOf(r)).filter(Boolean);
  const ids = on.length ? on : REWARDS.map(r => r.id);
  if (ids.join() !== offered) { offered = ids.join(); game.offer(ids); bowls(); game.feel(); }
}

/** Some rewards come and go with the game: his bowls, cleaning, sport with a thing he owns. */
let seeing = '';
function sync() {
  const now = REWARDS.filter(r => r.when && game.available(r.id)).map(r => r.id + titleNow(r.id, game.work(r.id))).join();
  if (now !== seeing && twitch.awake) twitch.setAwake(true);
  seeing = now;
}

function said({ added, failed }) {
  note((added ? say(`Added ${added === 1 ? 'one reward' : added + ' rewards'}. `, `เพิ่มแล้ว ${added} Reward `) : '') + (failed.length ? say(`Twitch did not take ${failed.length === 1 ? failed[0].title : failed.length}: ${failed[0].why}.`, `Twitch ไม่รับ ${failed.length === 1 ? `"${failed[0].title}"` : `${failed.length} รายการ`}: ${failed[0].why}`) : say('Viewers can redeem now.', 'ผู้ชมแลกได้เลย')), { bad: !!failed.length });
}

/** A reward comes to the channel by itself as soon as he can do it. The streamer only has to switch off what they do not like. */
async function supply() {
  if (state.name !== 'live') return;
  const done = await twitch.supply(REWARDS.filter(r => !r.gear || game.made(r.gear)));
  if (done && (done.added || done.failed.length)) said(done);
}

setInterval(() => {
  if (leader && loaded === 2) supply();
  if (!leader || loaded < 2 || away) return;
  game.tick();
  hud.tick();
  petting.next();
  body();
  if (queue.now && ++age > 70) restart();                                         // no scene takes that long
}, 1000);

// ------------------------------------------------------------------ boxes
let secret = null, carrying = 0;                      // secret: paid and opened, but nobody has seen yet what is inside
const inside = g => [g.kind, g.rare, g.id].join();        // for Unity. rare: -1 for salt and material
const LOOKS = { bones: 0, ticket: B.boxes.length - 1 };      // every box starts as cardboard. What it really is shows on the floor
function carry(pay, u, v) {
  if (secret || loaded < 2 || !game.can(pay)) return;
  const first = !carrying;
  if (first) wishes.put();
  if (first) { queue.hold(true); grow(true); hud.think(true); }
  clearTimeout(carrying);
  carrying = setTimeout(cancel, 3000);                // the panel was closed while dragging
  send('Carry', [LOOKS[pay], u.toFixed(4), v.toFixed(4)].join());
  if (!first) return;
  pace();                                             // smooth from the first moment, not from the next second
  if (queue.now?.over) send('Play', 'Idle*0');        // a surprise after a reward can wait, a box cannot: he comes at once
}
function cancel() {
  if (!carrying) return;
  clearTimeout(carrying);
  carrying = 0;
  send('Cancel');
  hud.think(false);
  grow(false);
  queue.hold(false);
}
/** scene: drop (the streamer lets go of it) or box (it comes from above). */
function unpack(pay, scene) {
  if (secret || loaded < 2) return;
  const got = game.open(pay);
  if (!got) return cancel();
  secret = [got];
  if (!carrying) scene = 'box';                       // it was cancelled in the meantime
  if (scene === 'drop') send('Drop');
  queue.first({ id: 'box', box: `${scene}:${inside(got)},${LOOKS[pay]}` });
  letGo();
}
function unpackAll() {
  if (secret || loaded < 2) return;
  const got = game.openAll();
  if (!got.length) return;
  secret = got;
  const best = [...got].sort((a, b) => b.rare - a.rare || b.stuff - a.stuff || b.salt - a.salt).slice(0, 12).sort(() => Math.random() - 0.5);
  queue.first({ id: 'box', box: got.length > 1 ? 'boxes:' + best.map(inside).join(';') : `box:${inside(got[0])},${LOOKS[got[0].pay]}` });
  letGo();
}
function letGo() { clearTimeout(carrying); carrying = 0; queue.hold(false); post(true); }
function reveal() {
  if (!secret) return;
  const got = secret;
  secret = null;
  hud.prize(got);
  for (const { set } of got) if (set) hud.flash({ tone: 'r3', icon: 'ticket', small: say('Collection complete!', 'สะสมครบชุดแล้ว!'), big: set.name, end: plus(1, 'ticket') });
  channel.postMessage({ got: got.map(g => ({ id: g.id, kind: g.kind, rare: g.rare, isNew: g.isNew, bones: g.bones, salt: g.salt, stuff: g.stuff, set: g.set?.name })) });
  post();
}

// ------------------------------------------------------------------ only one Mocha at a time
// Two scenes can each have their own copy of this page. The one on screen plays, the other waits for its turn.
let leader = false, waiting = false, resign = () => {};
async function lead() {
  if (waiting || leader) return;
  waiting = true;
  const ask = setInterval(() => away || channel.postMessage({ want: true }), 1500);
  await new Promise(ok => navigator.locks ? navigator.locks.request(mine + '.game', () => new Promise(done => { resign = done; ok(); })) : ok());
  clearInterval(ask);
  waiting = false;
  leader = true;
  game.load(save.load());
  old = save.kept('old')?.level;
  hud.update();
  if (loaded === 2) arrange();
  if (unity) up(); else loadMocha();
  if (twitch.clientId) twitch.start(); else onState({ name: 'off' });
}
/** The other copy takes over. His rewards stay on: it asks Twitch which viewers are waiting, and plays them. */
function stepAside() {
  if (!leader) return;
  twitch.forget([...queue.clear(true), ...petting.clear()]);
  secret = null;                                      // what was in a box is in the closet already
  save.now(game.data);
  leader = false;
  twitch.run++;
  twitch.close();
  watch({ forget: true });
  resign();
  lead();                                             // back in line, also for the moment when the other copy is closed
}

// ------------------------------------------------------------------ running or closed
// One rule: while the game runs, his rewards are on. When it closes, they go off and waiting viewers get their points back.
// The streaming app has no say in it: not the scene, not when a stream starts or stops. While he is not on screen he cannot move,
// so viewers wait in line and he plays when he is back.
const up = () => { if (leader && unity) twitch.setAwake(true); };
let away = document.hidden;                           // not on screen. Only decides whether he plays now, and which copy of the page does
queue.unseen = petting.unseen = away;
function seen(yes) { queue.unseen = petting.unseen = away = !yes; queue.next(); petting.next(); post(); }
function bye() {
  if (!leader) return;
  save.now(game.data);
  twitch.settle([...queue.clear(true), ...petting.clear()], false);
  twitch.leave();
}
document.addEventListener('visibilitychange', () => seen(!document.hidden));
addEventListener('obsSourceVisibleChanged', e => seen(e.detail.visible));
addEventListener('obsExit', bye);                     // OBS is closing, and the page with it
addEventListener('pagehide', bye);
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

// If the page dies without a goodbye, goodbye.js notices and does the same. It needs the current login for that, every two minutes.
const lock = 'mocha.page.' + Math.random().toString(36).slice(2);
navigator.locks?.request(lock, () => new Promise(() => {}));
const helper = navigator.locks && navigator.serviceWorker?.register('goodbye.js', { type: 'module' }).then(() => navigator.serviceWorker.ready).catch(() => {});
async function watch(more) {
  const at = { id: twitch.at.id, api: twitch.at.api }, token = JSON.stringify(twitch.token);
  if (state.name === 'live') (await helper)?.active?.postMessage({ lock, clientId: twitch.clientId, at, token, me: twitch.me, ...more });
}
/** The rate-up plan and the prices for all streamers, made with events.html. Without internet or without a plan he keeps what he knew. */
async function planning() {
  try {
    const r = await fetch('events.json', { cache: 'no-cache' }), text = r.ok ? await r.text() : known;
    if (text === known) return void twitch.reprice();                                   // only what Twitch did not take before
    const { events, prices } = JSON.parse(text);
    if (!Array.isArray(events)) return;
    game.replan(events);
    twitch.prices = price(prices);
    twitch.reprice();
    known = text;
    localStorage.setItem(PLAN, text);
  } catch { /* the next time */ }
}
planning();
setInterval(planning, 300e3);

setInterval(() => leader && watch(), 120e3);

// ------------------------------------------------------------------ Twitch
let state = { name: 'off' }, connected = false;
function onState(s) {
  if (s.again) return;                                // reconnects stay silent, viewers should not see them
  state = s;
  if (s.name === 'live') { connected = true; watch(); if (!queue.now) hud.hush(); }
  if (s.name === 'problem' && connected) hud.say(say('Mocha lost Twitch. Open his panel to connect.', 'มอคค่าหลุดจาก Twitch เปิดแผงควบคุมเพื่อเชื่อมต่อใหม่'));
  if (s.name === 'off') connected = false;
  post();
}

// ------------------------------------------------------------------ the panel
/** What undo and redo go through while the play area is arranged. */
const layout = () => { const { floor, info, things } = game.data.set; return JSON.stringify({ floor, info, things }); }, steps = { back: [], on: [] };
let soon = null, panel = 0, editing = 0, old = save.kept('old')?.level;
/** Tells the panel how things are. busy: a box is falling, the panel waits for it like everybody else. */
function post(busy) {
  if (!leader || secret && !busy) return;
  soon ??= setTimeout(() => {
    soon = null;
    if (secret) return channel.postMessage({ busy: true });
    const { viewers, hidden, ...data } = game.data;
    channel.postMessage({ state: {
      thai, other: !!renaming().length,
      game: data, hidden: hidden.map(id => [id, viewers[id]?.name ?? say('A viewer', 'ผู้ชม')]), leaders: game.leaders(), can: { bones: game.can('bones'), ticket: game.can('ticket') },
      asleep: game.asleep, comfy: game.comfy, busy: rate.busy, wish: game.wish && { id: game.wish.id, until: game.wish.until }, site: workOf('build'), wreck: workOf('fix'), plans: game.plans, trays: game.trays, using: using(), counts: game.counts, bowls: Object.keys(BOWLS).filter(id => game.eats(id)).map(id => [id, game.data.bowls[id].length, game.needs.includes(id), game.holds(id)]),
      event: game.event && { ...game.event, up: game.event.up.filter(id => ITEM[id]).map(id => [id, game.chance(id)]) }, sure: game.sure, luck: game.luck, shakes: game.shakes, wanting: game.wanting, twitch: { ...state, again: !!twitch.token }, client: !!twitch.clientId,
      costs: Object.fromEntries(REWARDS.map(r => [r.id, r.cost])),
      rewards: [...twitch.mine.values()].map(r => ({ kind: twitch.kindOf(r), ...termsOf(r), on: r.is_enabled || r.is_paused, seen: r.is_enabled })).filter(r => r.kind),
      turn,
      steps: [!!editing && steps.back.some(x => x !== layout()), !!editing && !!steps.on.length], obs: inObs, aspect: shape(), awake: !!unity, away, old, stand: Object.fromEntries(Object.entries(stand).map(([k, t]) => [k, { ...t, s: +t.s.toFixed(3), d: +t.d.toFixed(3) }])),
    } });
  }, 100);
}
const note = (text, more) => channel.postMessage({ note: text, ...more });
const sorry = e => note(e?.message === 'points' ? say('Your channel has no Channel Points yet.', 'ช่องนี้ยังไม่มี Channel Points') : say('Twitch did not answer. Try again in a minute.', 'Twitch ไม่ตอบกลับ ลองใหม่อีกครั้งในหนึ่งนาที'), { bad: true });

const wishes = {
  hello() { secret ? channel.postMessage({ busy: true }) : post(); },       // always an answer, or the panel thinks he is gone
  look(w) {
    if (!w) { if (watched) watched.until = 0; return; }                    // his play area was closed
    if (!watched) for (const id of ['play', 'info', 'over']) eyes.observe($(id), { attributes: true, ...(id !== 'play' && { childList: true, characterData: true, subtree: true }) });
    watched = { next: 0, ...watched, w: Math.min(1280, Math.max(200, w)), until: performance.now() + 6000 };
    tellHud();
  },
  connect() { twitch.login(); },
  cancelLogin() { twitch.cancel(); },
  retry() { twitch.start(); },
  async disconnect(remove) {
    twitch.settle([...queue.clear(), ...petting.clear()], false);
    try { await twitch.logout({ removeRewards: remove }); note(say('Disconnected. Waiting viewers got their points back.', 'ยกเลิกการเชื่อมต่อแล้ว คนที่รออยู่ได้แต้มคืนครบ')); } catch (e) { sorry(e); twitch.start(); }
  },
  async add(ids) { try { said(await twitch.addRewards(REWARDS.filter(r => ids.includes(r.id)))); } catch (e) { sorry(e); } },
  async turn(kind, on) { const r = twitch.find(kind); if (r && !await twitch.turn(r.id, on)) sorry(); },
  async edit(kind, to) {
    const r = twitch.find(kind);
    if (r) note(await twitch.change(r.id, terms(to)) ? say('Saved on Twitch.', 'บันทึกบน Twitch แล้ว') : say(`Twitch did not take that: ${twitch.why}.`, `Twitch ไม่รับค่านี้: ${twitch.why}`), { bad: !!twitch.why });
    post();
  },
  test(id) { if (id === 'pet') petting.add(); else if (queue.jobs.length < 5) { queue.jobs.push({ id, people: [], test: true }); queue.next(); } },
  mess() { if (game.data.poop < 3) queue.add('poop'); },
  /** For trying things out: feed, water (0 to 1), tired (0 to 1), kilos (more or less), nap, board (which one, or the next). */
  debug(what, to) {
    const d = game.data, { least, most } = B.weight;
    if (what === 'nap' && game.asleep) game.wakeAt = 0;
    else if (what === 'nap') { Object.assign(d, { tired: 0, belly: { feed: 1, water: 1 } }); if (!queue.jobs.some(j => j.id === 'nap')) queue.add('nap'); }      // after what he is doing now
    else if (what === 'kilos') d.weight = Math.min(most, Math.max(least, d.weight + to));
    else if (what === 'tired') { d.tired = to; send('Winded', to ? '' : 0); }
    else if (Object.hasOwn(d.belly, what)) d.belly[what] = to;
    else if (what === 'board') return game.data.set.card ? hud.award(to) : note(say('Switch on the info card first.', 'เปิดการ์ดข้อมูลก่อน'), { bad: true });
    else if (what === 'break' && d.set.cheat) { const id = to ?? game.victim(); if (!id) note(say('Nothing stands there that he could break.', 'ไม่มีของบนพื้นให้มอคทำพัง'), { bad: true }); else if (!queue.jobs.some(j => j.id === 'break')) { queue.jobs.push({ id: 'break', people: [], site: id }); queue.next(); } }
    else if (d.set.cheat) cheat(what, to);
    game.feel();
    heard.change();
  },
  gift() { const g = game.openGift(); if (g) note(g.ticket ? say('A golden ticket! Open a Golden Box with it.', 'ได้ตั๋วทอง! เอาไปเปิดกล่องทองได้เลย') : say(`${g.bones} bones from Mocha. See you tomorrow!`, `ได้กระดูก ${g.bones} ชิ้นจากมอคค่า พรุ่งนี้เจอกันน้าบ`), { gift: true }); },
  shake: () => secret || game.shake(),
  carry, cancel, drop: pay => unpack(pay, 'drop'), open: pay => unpack(pay, 'box'), openAll: unpackAll,
  wear(id) { game.wear(id); },
  /** The streamer uses one material. Whoever clicks again while the hammer is busy gets those pieces with its next round. */
  craft(kind = 'build') {
    if (!game.usable(kind)) return;
    const next = queue.jobs.find(j => j.pieces && j.id === kind);
    if (next) next.pieces++; else { queue.jobs.unshift({ id: kind, people: [], pieces: 1, site: game.work(kind).id }); queue.next(); }
    sync();
    post();
  },
  // practice only
  help(what) { if (!fake) return; if (what === 'stuff') game.loot(3); else if (game.available(what)) queue.add(what, { id: 'practice' + Math.floor(Math.random() * 4), name: ['Ploy', 'Beam', 'Mint', 'Tee'][Math.floor(Math.random() * 4)], cost: 0 }); heard.change(); },
  // One of his things goes up, along with the hand, and down again. Mocha comes and has a look.
  lift(kind, at) {
    if (!stand[kind] || loaded < 2 || carrying) return;
    lifted = kind;
    send('Hold', [kind, ...(at ?? [])].join());        // at: where the hand holds it
    pace();
  },
  /** The streamer strokes him, just for fun: the game never hears about it. Without a place the hand lets go. */
  rub(at) {
    clearTimeout(rubbing);
    const was = !!rubbing, on = !!at && loaded === 2 && !carrying && !queue.now?.box;
    rubbing = on ? setTimeout(() => wishes.rub(), 1500) : 0;                          // the panel was closed meanwhile
    if (on) send('Rub', at.map(x => x.toFixed(4)).join()); else if (was) send('Rub');
    if (on !== was) pace();
  },
  move(kind, at) {
    if (lifted !== kind) { this.put(); this.lift(kind); }
    if (!lifted) return;
    steps.on = [];
    clearTimeout(drop);
    drop = setTimeout(() => this.put(), 5000);        // the panel was closed while dragging
    stand = bring(view, stand, kind, at);
    furnish();
    drawMap();
  },
  put() {
    if (!lifted) return;
    const kind = lifted;
    lifted = '';
    clearTimeout(drop);
    if (stand[kind]) game.data.set.things = { ...game.data.set.things, [kind]: where(view, stand[kind]).map(x => +x.toFixed(4)) };
    furnish();
    send('Hold');
    drawMap();
    heard.change();
  },
  /** Something is about to be moved: this is what undo brings back. */
  mark() { const now = layout(); if (steps.back.at(-1) !== now) steps.back = [...steps.back.slice(-99), now]; },
  /** -1: undo, 1: redo. */
  step(way) {
    if (map.busy) return;
    this.put();
    const now = layout(), [from, to] = way < 0 ? [steps.back, steps.on] : [steps.on, steps.back];
    let next;
    do next = from.pop(); while (next === now);                       // a click that has moved nothing
    if (!next) return post();
    to.push(now);
    const { on } = steps;
    this.set(JSON.parse(next));
    steps.on = on;
  },
  set(part) {
    Object.assign(game.data.set, part);
    if (part.floor || part.info || part.things) steps.on = [];
    if (part.ground) send('Floor', part.ground);
    place();
    game.offer(offered.split(','));
    sync();
    heard.change();
    if (part.info) card();
  },
  editing() {
    const first = !editing;
    clearTimeout(editing);
    editing = setTimeout(() => (map.busy ? wishes.editing() : wishes.doneEditing()), 4000);       // not while something is in the hand
    if (first) { steps.back = []; steps.on = []; $('edit').removeAttribute('hidden'); page.classList.add('editing'); place(); }
  },
  doneEditing() { if (editing) { clearTimeout(editing); editing = 0; $('edit').setAttribute('hidden', ''); page.classList.remove('editing'); place(); } },
  async backup(how) { channel.postMessage({ code: await toCode(game.data), how }); },
  async restore(text) {
    const d = await fromCode(text);
    if (!d) return note(say('That is not a Mocha backup. Copy the whole text, from MOCHA1 to the end.', 'ข้อความนี้ไม่ใช่ข้อมูลสำรองของมอคค่า ลองคัดลอกใหม่ทั้งหมด ตั้งแต่ MOCHA1 จนจบ'), { bad: true });
    startWith(d);
    note(say(`Welcome back! Mocha is level ${game.data.level} again.`, `ยินดีต้อนรับกลับน้าบ มอคค่าอยู่ Level ${game.data.level} เหมือนเดิม`), { undo: true });
  },
  reset() { startWith(); note(say('Everything starts from zero.', 'เริ่มใหม่ตั้งแต่ต้นแล้ว'), { undo: true }); },
  undo() { const d = save.kept('old'); if (d) { startWith(d); note(say(`Everything is back. Mocha is level ${game.data.level}.`, `ทุกอย่างกลับมาแล้ว มอคค่าอยู่ Level ${game.data.level}`)); } },
  hide(id, on) { const h = game.data.hidden; if (on && !h.includes(id)) h.push(id); else if (!on) game.data.hidden = h.filter(x => x !== id); hud.boards = []; heard.change(); },
  close() { showSheet(false); },
  /** The page starts again in the other language. The game is saved on the way. */
  language(lang) { speak(lang); save.now(game.data); location.reload(); },
  /** His rewards on Twitch still have the names of the other language. Names the streamer made up stay. */
  async rename() {
    let ok = true;
    for (const [r, w] of renaming()) ok = await twitch.change(r.id, { title: titleNow(w.id, game.work(w.id)) || w.title, prompt: w.prompt }) && !twitch.why && ok;
    ok ? note(say('His rewards have their new names on Twitch.', 'เปลี่ยนชื่อ Reward บน Twitch แล้ว')) : sorry();
    post();
  },
};
const renaming = () => [...twitch.mine.values()].map(r => [r, REWARD[twitch.kindOf(r)]]).filter(([r, w]) => w && !w.own.includes(r.title) && w.names.includes(r.title));
/** Another game takes the place of this one: from a backup, or a new one. This one is kept, so there is always a way back. */
/** For trying things out: bones, tickets, salt, material, a level, a new day, what the next box brings, one thing, everything there is. */
function cheat(what, n = 1) {
  const d = game.data, all = what === 'items' || what === 'built';
  if (all) save.keep(d, 'old');
  if (what === 'bones') d.bones += n;
  else if (what === 'tickets') d.tickets += n;
  else if (what === 'stuff') d.stuff += n;
  else if (what === 'level') { const more = d.need - d.hearts; game.give(more); game.gained -= more; }       // it says nothing about how lively chat is
  else if (what === 'day') game.newDay(Date.now());
  else if (what === 'mend') for (const id of Object.keys(d.broken)) { game.put(id, game.left(id)); game.ready(id); }
  else if (what === 'salt') d.salt += n;
  else if (what === 'sure') d.sinceItem = B.itemWithin - 1;
  else if (what === 'epic') d.sinceEpic = B.epicWithin - 1;
  else if (what === 'legend') d.sinceLegend = B.legendWithin - 1;
  else if (all) game.haveAll(what === 'built');
  else if ((what === 'item' || what === 'finish') && ITEM[n]) game.haveAll(what === 'finish', n);
  if (!all) return;
  old = d.level;
  dress();
  note(what === 'built' ? say('Everything is built.', 'สร้างครบทุกอย่างแล้ว') : say('He has everything now.', 'มอคมีของครบทุกชิ้นแล้ว'), { undo: true });
}

function startWith(data) {
  save.keep(game.data, 'old');
  old = game.data.level;
  if (data) { game.load(data); game.tick(); } else game.reset();
  Object.assign(hud, { flashes: [], boards: [], clock: 0 });
  save.now(game.data);
  arrange();
}

channel.onmessage = ({ data }) => {
  if (data.want && leader && away) return stepAside();
  if (!data.do || !leader) return;
  panel = Date.now();
  if (Object.hasOwn(wishes, data.do)) wishes[data.do](...(data.args ?? []));
};

const map = new Place($('edit'), { mark: () => wishes.mark(), change: part => wishes.set(part), move: (...x) => wishes.move(...x), put: () => wishes.put(), big: () => (inObs ? Math.max(1, yard.clientHeight / 560) : 1) });
pickable(yard, { scene: () => loaded === 2 && !carrying && !editing && !queue.now?.box && { view, all: stand, him }, lift: (...x) => wishes.lift(...x), rub: at => wishes.rub(at), move: (...x) => wishes.move(...x), put: () => wishes.put(), outline: !inObs,
  tap: inObs ? null : foreman(yard, { get: () => loaded === 2 && !editing && { site: workOf('build'), wreck: workOf('fix'), stuff: game.data.stuff, using: using(), trays: game.trays, view, all: stand }, craft: kind => wishes.craft(kind), away: id => wishes.wear(id), place: id => wishes.wear(id) }) });

// The menu on the left, Mocha has the rest of the page. The button that brings it back only shows while the mouse moves.
const CLOSED = mine + '.menu';
function showSheet(on) {
  if (inObs) return;
  try { on ? localStorage.removeItem(CLOSED) : localStorage.setItem(CLOSED, 'closed'); } catch { /* storage is switched off */ }
  if (on && !sheet.src) sheet.src = 'panel.html?in' + (fake ? '&fake' : '');
  sheet.hidden = !on;
  page.classList.toggle('open', on);
  if (!on) wishes.doneEditing();
  size();
}
function size() {
  const k = Math.max(1, Math.min(2, innerHeight / 760)), menu = 390 * k + 24, beside = !sheet.hidden && innerWidth - menu > 420;
  sheet.style.setProperty('--k', k.toFixed(3));
  page.classList.toggle('beside', beside);
  yard.style.left = beside ? menu + 'px' : '';
  place();
  if (loaded === 2) card();
  hud.follow();
}
let nap;
addEventListener('pointermove', () => {
  page.classList.toggle('awake', sheet.hidden && !inObs);
  clearTimeout(nap);
  nap = setTimeout(() => page.classList.remove('awake'), 2500);
});
$('gear').onclick = () => { page.classList.remove('awake'); showSheet(true); };

navigator.storage?.persist?.().catch(() => {});       // asks the browser not to throw the saved game away
hud.update();
let closed = false;
try { closed = !!localStorage.getItem(CLOSED); } catch { /* storage is switched off */ }
if (page.className === 'room' && !closed) showSheet(true);
lead();
