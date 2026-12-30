// His things on the floor: where each of them stands, which one the pointer is on, and how the streamer moves them.
// Saved are parts of the whole picture (u, v), only for things that were moved. Everything else finds its own place next to his bed.
import { inside } from './floor.js';
import { ALL } from './items.js';
import { say } from './lang.js';
import { el } from './ui.js';

/** In this order in MochaBrain.cs. */
export const THINGS = { bed: say('His bed', 'ที่นอน'), decor: say('Decoration', 'ของแต่งบ้าน'), feed: say('Food bowl', 'ชามข้าว'), water: say('Water bowl', 'ชามน้ำ'), gym: say('Sport', 'เครื่องออกกำลังกาย'), scale: say('Scales', 'ตาชั่ง') };
/** What it is: the name of the item, or what kind of place it is while there is none. id: like in spots(), "Bowl+FeedTray". */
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
/** The nearest free place: two things never stand in each other. */
function free(poly, me, others) {
  const p = reachable(poly, [me.s, me.d], me.deep), bad = q => others.some(o => touch({ ...me, s: q[0], d: q[1] }, o));
  if (!bad(p)) return p;
  const far = q => Math.hypot(q[0] - p[0], q[1] - p[1]);
  return others.flatMap(o => [-1, 1].map(way => reachable(poly, [o.s + way * (o.w + me.w + GAP + 0.002), p[1]], me.deep))).filter(q => !bad(q)).sort((a, b) => far(a) - far(b))[0] ?? p;
}

/** Half as wide, how far to the front and back, how high. Several things in one place, like a bowl with what stands behind it: "Bowl+FeedTray+Feeder". */
function room(id, size) { const all = id.split('+').map(x => size[x]).filter(Boolean); return all.length ? [0, 1, 2, 3].map(i => Math.max(...all.map(r => r[i]))) : null; }

/** Where everything stands. view: from stage(). places: what the streamer has moved. has: which thing it is, '' for none. size: from Unity. */
export function spots({ cam, poly, home }, places, has, size = {}) {
  const behind = far => { const p = inside(poly, [home[0] - far, home[1]]); return [p[0], deep(poly, between(p[0], ...reach(poly)), p[1])[1] + 0.25]; };
  const bowls = behind(has.decor && !places.decor ? 2.55 : 1.75), all = {}, there = [], half = Math.max(0.27, ((room(has.feed ?? '', size)?.[0] ?? 0) + (room(has.water ?? '', size)?.[0] ?? 0) + GAP) / 2 + 0.005);
  const own = { bed: [home[0], home[1] + 0.02], decor: behind(1.25), feed: [bowls[0] - half, bowls[1]], water: [bowls[0] + half, bowls[1]], scale: behind(has.decor && !places.decor ? 3.6 : 2.8), gym: behind(has.decor && !places.decor ? 5 : 4.2) };
  for (const k of Object.keys(THINGS).sort((a, b) => !!places[b] - !!places[a])) {             // what was moved comes first, the rest makes way
    const at = places[k] && cam.toFloor(...places[k]), [w, f, b, h] = room(has[k] ?? '', size) ?? (k === 'bed' ? NAP : PLAIN);
    const me = { id: has[k], s: at ? at.s : own[k][0], d: at ? at.d : own[k][1] + (k === 'gym' ? 1 : 0), w, f, b, h, deep: k === 'gym' ? f : 0 };      // sport: as far back as it may stand
    [me.s, me.d] = free(poly, me, there);
    all[k] = me;
    if (has[k] || k === 'bed') there.push(me);
  }
  return all;
}
const reach = poly => [Math.min(...poly.map(p => p[0])) + 1e-4, Math.max(...poly.map(p => p[0])) - 1e-4];

/** One thing follows the hand, the others stay where they are. */
export function carry({ cam, poly }, all, kind, [u, v]) {
  const f = cam.toFloor(u, v), me = { ...all[kind], s: f.s, d: f.d };
  [me.s, me.d] = free(poly, me, Object.keys(all).filter(k => k !== kind && (all[k].id || k === 'bed')).map(k => all[k]));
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

/** The pointer can pick up his things in a play area. scene(): { view, all }, or nothing while they cannot be moved.
 *  outline: show what the pointer is on. Not in OBS, viewers would see it. tap(kind): a click on one of them that moves nothing, or '' for a click anywhere else. */
export function pickable(yard, { scene, lift, move, put, outline, tap }) {
  const grip = el('div', { id: 'grip', hidden: true });
  let held = null, over = '';
  yard.append(grip);
  const at = e => { const r = yard.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const show = (k, s) => {
    if (k !== over) { yard.style.cursor = k ? held?.on ? 'grabbing' : 'grab' : ''; over = k; }
    grip.hidden = !k || !outline;
    if (grip.hidden) return;
    const f = frame(s.view, s.all[k], 26 / yard.clientHeight);
    for (const [css, x] of [['left', f.x], ['top', f.y], ['width', f.w], ['height', f.h]]) grip.style[css] = x * 100 + '%';
    const name = nameOf(k, s.all[k].id);
    if (grip.textContent !== name) grip.replaceChildren(el('span', {}, name));
  };
  const look = e => { const s = scene(); show(s ? hit(s.view, s.all, at(e), 26 / yard.clientHeight) : '', s); };
  yard.addEventListener('pointerdown', e => {
    const s = !held && !e.button && scene(), p = at(e), kind = s && hit(s.view, s.all, p, 26 / yard.clientHeight);
    if (!kind) return tap?.('');
    e.preventDefault();
    const from = where(s.view, s.all[kind]);
    held = { kind, x: e.clientX, y: e.clientY, by: [from[0] - p[0], from[1] - p[1]], on: false };
    yard.setPointerCapture(e.pointerId);
  });
  yard.addEventListener('pointermove', e => {
    if (!held) return look(e);
    if (!held.on) {
      if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < 4) return;                     // only a click
      held.on = true;
      yard.style.cursor = 'grabbing';
      tap?.('');
      lift(held.kind);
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
    yard.style.cursor = '';
    grip.hidden = true;
    if (on) put(); else tap?.(kind);
  };
  yard.addEventListener('lostpointercapture', end);
  yard.addEventListener('pointerleave', () => held || show(''));
}
