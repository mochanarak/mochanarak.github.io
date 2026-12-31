// His things on the floor: where each of them stands, which one the pointer is on, and how the streamer moves them.
// There can be any number of them. Saved are parts of the whole picture (u, v), only for things that were moved. Everything else finds a free place by itself.
import { inside } from './floor.js';
import ITEMS, { ALL, UPGRADES } from './items.js';
import { say } from './lang.js';
import { el } from './ui.js';

/** What stands on the floor: things out of his boxes by their id, and his two bowls. "bed" is where he sleeps while he has none. */
const SLOT = Object.fromEntries(ITEMS.filter(i => ['bed', 'decor', 'gym', 'scale'].includes(i.slot)).map(i => [i.id, i.slot]));
export const THINGS = { bed: say('His bed', 'ที่นอน'), feed: say('Food bowl', 'ชามข้าว'), water: say('Water bowl', 'ชามน้ำ'), ...Object.fromEntries(ITEMS.filter(i => SLOT[i.id]).map(i => [i.id, i.name])) };
/** Where something that is being built stands: a better bowl belongs to the bowl. */
export const placeOf = ({ slot, id }) => (UPGRADES[slot] ? slot : id);
/** What it is called. id: like in spots(), "Bowl+FeedTray". */
export const nameOf = (kind, id) => ALL.find(i => i.id === id?.split('+')[0])?.name ?? THINGS[kind];
// half as wide, how far it reaches to the front and to the back of its place, how high: himself while there is no bed, and anything Unity has not told about
const NAP = [0.42, 0.25, 0.25, 0.5], PLAIN = [0.2, 0.2, 0.2, 0.3];
const GAP = 0.06, SLIM = 0.25;                        // between two things, and what he needs to walk past one, see MochaThings.cs
const between = (x, a, b) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), x));

/** Only real places survive in a saved game. */
export const tidy = places => Object.fromEntries(Object.entries(places ?? {}).filter(([k, p]) => THINGS[k] && Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)));

/** The front and the back edge of his floor at this place. With a dent in it there may be floor before and behind it: the part that is nearer. */
function deep(poly, s, near) {
  const d = poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length];
    return a[0] <= s === b[0] <= s ? [] : [a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0])];
  });
  d.sort((a, b) => a - b);
  const all = d.flatMap((x, i) => (i % 2 ? [[d[i - 1], x]] : [])), off = ([a, b]) => Math.max(a - near, near - b, 0);
  return all.sort((a, b) => off(a) - off(b))[0] ?? [poly[0][1], poly[0][1]];
}

/** How far behind his floor a thing may stand. Usually a little, so that he can reach it. f: a thing for sport that reaches this far to the front stands further back, if he can then walk past in front of it. */
function beyond([front, back], f = 0) { const need = front + f + SLIM - back; return need > 0.45 ? 0.25 : Math.max(0.25, need); }

/** The nearest place he can get to. A little behind his floor is fine, there it is out of his way. */
function reachable(poly, [s, d], f) {
  const all = poly.map(p => p[0]), low = Math.min(...all), high = Math.max(...all);
  s = high - low > 1e-3 ? between(s, low + 1e-4, high - 1e-4) : low;
  const [front, back] = deep(poly, s, d);
  return [s, between(d, front - 0.1, back + beyond([front, back], f))];
}

const touch = (a, b) => Math.abs(a.s - b.s) < a.w + b.w + GAP && a.d - a.f < b.d + b.b && b.d - b.f < a.d + a.b;
/** The nearest free place: two things never stand in each other. When his floor is full they have to: stay: then it stays right there, otherwise it goes where it is least in the way and not half outside the picture. */
function free(poly, me, others, stay) {
  const p = reachable(poly, [me.s, me.d], me.deep), far = q => Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [low, high] = reach(poly), out = q => (stay ? 0 : Math.max(0, low - q[0] + me.w - 0.45, q[0] + me.w - 0.45 - high));
  const clash = q => out(q) + others.reduce((n, o) => { const at = { ...me, s: q[0], d: q[1] }; return n + (touch(at, o) ? (at.w + o.w + GAP - Math.abs(at.s - o.s)) * (o.bowl ? 6 : 1) : 0); }, 0);      // nothing hides his food
  if (!clash(p)) return p;
  const all = [...others.flatMap(o => [-1, 1].map(way => o.s + way * (o.w + me.w + GAP + 0.002))), ...(stay ? [] : [low + me.w - 0.45, high - me.w + 0.45])].map(s => reachable(poly, [s, p[1]], me.deep)).map(q => ({ q, bad: clash(q), far: far(q) }));
  const best = all.filter(x => !x.bad).sort((a, b) => a.far - b.far)[0] ?? (stay ? null : all.sort((a, b) => a.bad - b.bad || a.far - b.far)[0]);
  return best?.q ?? p;
}

/** Half as wide, how far to the front and back, how high. Several things in one place, like a bowl with what stands behind it: "Bowl+FeedTray+Feeder". */
function room(id, size) { const all = id.split('+').map(x => size[x]).filter(Boolean); return all.length ? [0, 1, 2, 3].map(i => Math.max(...all.map(r => r[i]))) : null; }

/** Where everything stands. view: from stage(). places: what the streamer has moved. has: { feed: 'Bowl+FeedTray', water: '', things: [ids, in the order they were put down] }. size: from Unity.
 *  Returns { place: { id, s, d, ... } }, see THINGS. */
export function spots({ cam, poly, home }, places, { feed = '', water = '', things = [] }, size = {}) {
  const first = slot => things.find(id => SLOT[id] === slot), decor = first('decor'), aside = !!decor && !places[decor];
  const behind = far => { const p = inside(poly, [home[0] - far, home[1]]); return [p[0], deep(poly, between(p[0], ...reach(poly)), p[1])[1] + 0.25]; };
  const bowls = behind(aside ? 2.55 : 1.75), all = {}, there = [], half = Math.max(0.27, ((room(feed, size)?.[0] ?? 0) + (room(water, size)?.[0] ?? 0) + GAP) / 2 + 0.005);
  const own = { bed: [home[0], home[1] + 0.02], decor: behind(1.25), feed: [bowls[0] - half, bowls[1]], water: [bowls[0] + half, bowls[1]], scale: behind(aside ? 3.6 : 2.8), gym: behind(aside ? 5 : 4.2) };
  const bed = first('bed') ?? 'bed', start = [bed, decor, 'feed', 'water', first('gym'), first('scale')].filter(Boolean);
  const order = [...start, ...things.filter(id => !start.includes(id))].sort((a, b) => !!places[b] - !!places[a]);        // what was moved comes first, the rest makes way
  for (const k of order) {
    const id = k === 'feed' ? feed : k === 'water' ? water : k === 'bed' ? '' : k, kind = SLOT[k] ?? k;
    const at = places[k] && cam.toFloor(...places[k]), [w, f, b, h] = room(id, size) ?? (kind === 'bed' ? NAP : PLAIN);
    const me = { id, s: at ? at.s : own[kind][0], d: at ? at.d : own[kind][1] + (kind === 'gym' ? 1 : 0), w, f, b, h, deep: kind === 'gym' ? f : 0, bowl: k === 'feed' || k === 'water' };      // sport: as far back as it may stand
    [me.s, me.d] = free(poly, me, there, !!at);
    all[k] = me;
    if (id || k === 'bed') there.push(me);
  }
  return all;
}
const reach = poly => [Math.min(...poly.map(p => p[0])) + 1e-4, Math.max(...poly.map(p => p[0])) - 1e-4];

/** One thing follows the hand, the others stay where they are. */
export function carry({ cam, poly }, all, kind, [u, v]) {
  if (!all[kind]) return all;                         // it was put away meanwhile
  const f = cam.toFloor(u, v), me = { ...all[kind], s: f.s, d: f.d };
  [me.s, me.d] = free(poly, me, Object.keys(all).filter(k => k !== kind && (all[k].id || k === 'bed')).map(k => all[k]), true);
  return { ...all, [kind]: me };
}

/** The spot on the picture where a thing touches the floor. */
export const where = ({ cam }, t) => { const p = cam.toScreen(t.s, t.d); return [p.u, p.v]; };

/** What one sees of a thing, as parts of the picture. least: at least this high, so that small things can be grabbed too. */
export function frame({ cam }, t, least = 0) {
  const mid = cam.toScreen(t.s, t.d), low = cam.toScreen(t.s, t.d - t.f).v, top = Math.min(cam.toScreen(t.s, t.d + (t.b - t.f) / 2, t.h).v, cam.toScreen(t.s, t.d + t.b).v);
  const w = Math.max(2 * t.w * mid.scale, least) / cam.aspect, h = Math.max(low - top, least);
  return { x: mid.u - w / 2, y: (low + top) / 2 - h / 2, w, h };
}

/** Which thing is under the pointer. least: how high a finger's or mouse pointer's worth of picture is. */
export function hit(view, all, [u, v], least) {
  const near = Object.keys(all).filter(k => all[k].id).map(k => { const f = frame(view, all[k], least); return [k, Math.max(Math.abs(u - f.x - f.w / 2) / f.w, Math.abs(v - f.y - f.h / 2) / f.h)]; });
  return near.filter(n => n[1] <= 0.5).sort((a, b) => a[1] - b[1])[0]?.[0] ?? '';
}

/** Is the pointer on Mocha? him: his middle and half his size, as parts of the picture. Without the corners, he is round. */
export const onHim = (him, [u, v]) => !!him && Math.abs((u - him.x) / him.w) ** 3 + Math.abs((v - him.y) / him.h) ** 3 < 1;

/** The pointer is the streamer's hand in a play area: it picks up his things, and it strokes him. scene(): { view, all, him }, or nothing while that is not possible.
 *  outline: show what the pointer is on. Not in OBS, viewers would see it. tap(kind): a click on one of his things that moves nothing, or '' for a click anywhere else.
 *  lift(kind, place), rub(place), rub(): the hand lets go. While the hand does something it is in the picture itself, so the pointer hides. */
export function pickable(yard, { scene, lift, move, put, rub, outline, tap }) {
  const grip = el('div', { id: 'grip', hidden: true });
  let held = null, over = '', hiding = 0, still = 0;
  const pointer = shape => { clearTimeout(hiding); yard.style.cursor = shape; if (shape) hiding = setTimeout(() => { yard.style.cursor = 'none'; }, 120); };
  yard.append(grip);
  const at = e => { const r = yard.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const show = (k, s) => {
    over = k;
    grip.hidden = !k || !outline;
    if (grip.hidden) return;
    const f = frame(s.view, s.all[k], 26 / yard.clientHeight);
    for (const [css, x] of [['left', f.x], ['top', f.y], ['width', f.w], ['height', f.h]]) grip.style[css] = x * 100 + '%';
    const name = nameOf(k, s.all[k].id);
    if (grip.textContent !== name) grip.replaceChildren(el('span', {}, name));
  };
  const look = e => { const s = scene(); show(s && !onHim(s.him, at(e)) ? hit(s.view, s.all, at(e), 26 / yard.clientHeight) : '', s); };
  yard.addEventListener('pointerdown', e => {
    const s = !held && !e.button && scene(), p = at(e), kind = s && (onHim(s.him, p) ? 'him' : hit(s.view, s.all, p, 26 / yard.clientHeight));
    if (!kind) return tap?.('');
    e.preventDefault();
    if (kind === 'him') {
      tap?.('');
      show('');
      held = { kind, p, last: performance.now() };
      yard.setPointerCapture(e.pointerId);
      pointer('var(--hand)');
      rub(p);
      still = setInterval(() => rub(held.p), 500);                                            // also while the hand rests on him
      return;
    }
    const from = where(s.view, s.all[kind]);
    held = { kind, x: e.clientX, y: e.clientY, by: [from[0] - p[0], from[1] - p[1]], on: false };
    yard.setPointerCapture(e.pointerId);
  });
  yard.addEventListener('pointermove', e => {
    if (!held) return look(e);
    if (held.kind === 'him') {
      held.p = at(e);
      if (performance.now() - held.last > 30) { held.last = performance.now(); rub(held.p); }
      return;
    }
    if (!held.on) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 4) return;                     // only a click
      held.on = true;
      pointer('var(--hold)');
      tap?.('');
      lift(held.kind, at(e));
    }
    const p = at(e);
    move(held.kind, [p[0] + held.by[0], p[1] + held.by[1]]);
    const s = scene();
    if (s) show(held.kind, s);
  });
  const end = () => {
    if (!held) return;
    const { on, kind } = held;
    held = null;
    over = '';
    pointer('');
    grip.hidden = true;
    clearInterval(still);
    if (kind === 'him') rub(); else if (on) put(); else tap?.(kind);
  };
  yard.addEventListener('lostpointercapture', end);
  yard.addEventListener('pointerleave', () => held || show(''));
}
