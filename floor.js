// The floor Mocha walks on, as the viewer sees it: one camera that looks down a little. The overlay, the panel and Unity share these numbers.
// Places on the screen are parts of the whole picture: u to the right, v down, 0 to 1. Places on the floor are metres from its middle: s to the right, d away.
const RAD = Math.PI / 180;
const LENS = 8, F = 0.5 / Math.tan(LENS / 2 * RAD);     // degrees from top to bottom. A long lens: he looks the same at the edge of the screen as in the middle
const SEEN = 1.16;                                      // he is one metre tall, but seen from above his front paws make him look a little taller

/** floor: { view, size, corners: [[u, v], ...], all around it }. view: how steeply we look down on it, in degrees. size: how tall he looks on the screen. Returns the sums for it. */
export function camera({ view, size, corners }, aspect) {
  const all = corners.map(c => c[1]), mid = (Math.min(...all) + Math.max(...all)) / 2;         // one more corner on an edge changes nothing
  const tilt = view - Math.atan((mid - 0.5) / F) / RAD, sin = Math.sin(tilt * RAD), cos = Math.cos(tilt * RAD);
  const horizon = 0.5 - F * sin / cos, safe = v => Math.max(v, horizon + 0.3);
  const down = v => F * sin - (0.5 - v) * cos;          // how fast the look through v comes down to the floor
  const along = v => (0.5 - v) * sin + F * cos;         // and how fast it goes away
  const high = down(safe(mid)) * along(mid) / F * SEEN / size, back = high / down(safe(mid)) * along(mid);      // where the camera stands
  const toFloor = (u, v) => { const t = high / down(safe(v)); return { s: t * (u - 0.5) * aspect, d: t * along(safe(v)) - back }; };
  const toScreen = (s, d, up = 0) => {
    const y = up - high, z = (d + back) * cos - y * sin;
    return { u: 0.5 + s / z * F / aspect, v: 0.5 - (y * cos + (d + back) * sin) / z * F, scale: F / z };       // scale: how much of the picture one metre is
  };
  return { aspect, tilt, high, back, metre: size / SEEN, horizon, toFloor, toScreen };
}

/** Saved games from before the long lens knew the camera's own angle instead of what one sees, and their corners could lie crosswise. */
export function modern({ tilt, view, ...floor }) {
  if (view) return { view, ...floor, corners: outline(floor.corners) };
  const mid = floor.corners.reduce((sum, c) => sum + c[1], 0) / 4;
  return { view: Math.min(60, Math.max(12, Math.round(tilt + Math.atan((mid - 0.5) * 2 * Math.tan(15 * RAD)) / RAD))), ...floor, corners: outline(floor.corners) };
}

// ------------------------------------------------------------------ shapes: lists of points, all around
export const MOST = 12;                                 // corners the streamer can give his floor
const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const size = p => p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a[0] * b[1] - a[1] * b[0]; }, 0) / 2;
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const edges = p => p.map((a, i) => [a, p[(i + 1) % p.length]]);

/** Can one walk around it without ever crossing or touching the line again? */
export function simple(p) {
  if (p.length < 3 || Math.abs(size(p)) < 1e-6) return false;
  const e = edges(p), n = e.length;
  for (let i = 0; i < n; i++) {
    const [a, b] = e[i], c = e[(i + 1) % n][1];
    if (gap(a, b) < 1e-4 || Math.abs(turn(a, b, c)) < 1e-9 && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) return false;
    for (let j = i + 2; j < n; j++) {
      if (!i && j === n - 1) continue;
      const [q, r] = e[j], s = [turn(a, b, q), turn(a, b, r), turn(q, r, a), turn(q, r, b)];
      if (s[0] * s[1] <= 0 && s[2] * s[3] <= 0 && (s.some(Boolean) || [0, 1].every(k => Math.max(Math.min(a[k], b[k]), Math.min(q[k], r[k])) <= Math.min(Math.max(a[k], b[k]), Math.max(q[k], r[k]))))) return false;
    }
  }
  return true;
}

/** Can this be the corners of a floor? For saved games from anywhere. */
export const sound = p => Array.isArray(p) && p.length > 2 && p.length <= MOST && p.every(c => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite));

/** The corners as they are, or the shape around them if they lie crosswise. */
export const outline = p => (simple(p) ? p : hull(p));

const within = (p, [x, y]) => edges(p).reduce((is, [a, b]) => (a[1] > y !== b[1] > y && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !is : is), false);

/** The marked floor in metres, counterclockwise. */
function ground({ corners }, cam) {
  const p = outline(corners).map(([u, v]) => { const f = cam.toFloor(u, v); return [f.s, f.d]; });
  return !simple(p) ? hull(p) : size(p) < 0 ? p.reverse() : p;
}

/** The outer shape of some points, wherever they are. */
export function hull(points) {
  const p = points.map(c => [...c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => { const h = []; for (const q of list) { while (h.length > 1 && turn(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
  return p.length < 3 ? p : [...half(p), ...half([...p].reverse())];
}

/** Where his feet may be: the marked floor minus the room his body needs. In metres, at least two points. */
export function walkable(floor, aspect) {
  const cam = camera(floor, aspect);
  const shape = ground(floor, cam);
  if (edges(shape).some(([a, b], i) => turn(a, b, shape[(i + 2) % shape.length]) < -1e-9)) return dented(shape);
  const mid = [0, 1].map(k => shape.reduce((sum, p) => sum + p[k], 0) / shape.length);
  for (const share of [1, 0.75, 0.5, 0.25]) {
    let poly = shape;
    for (let i = 0; i < shape.length && poly.length; i++) {
      const a = shape[i], b = shape[(i + 1) % shape.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];                                         // inwards
      const keep = share * (Math.abs(n[0]) * 0.42 + Math.abs(n[1]) * (n[1] > 0 ? 0.42 : 0.12));        // his paws and nose are in front of him
      poly = cut(poly, p => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] - keep);
    }
    if (poly.length > 2) return poly;
  }
  const s = shape.map(p => p[0]), wide = (Math.max(...s) - Math.min(...s)) / 2 - 0.42;                 // too thin for him: a line in the middle
  return wide > 0.1 ? [[mid[0] - wide, mid[1]], [mid[0] + wide, mid[1]]] : [mid, mid];
}

/** The same for a floor with dents. He fits where the box around his body does not touch the edge. A narrow neck: he makes himself a little smaller to get through. */
function dented(shape) {
  let first;
  for (const share of [1, 0.75, 0.5, 0.25, 0.1]) {
    const all = shrink(shape, 0.42 * share, 0.42 * share, 0.12 * share);
    if (all.length && !all.some((p, i) => i && size(p) > 0.1 * size(all[0]))) return all[0];
    first ??= all[0];
    if (first && share <= 0.5) return first;                                                  // it stays in pieces: he gets the biggest one
  }
  return first ?? shape;
}

/** All pieces that are left of a shape for the middle of a box which reaches so far to both sides, to the front and to the back. The biggest one first. */
function shrink(shape, side, front, back) {
  const lines = edges(shape);
  const free = (p, less) => within(shape, p) && !lines.some(([a, b]) => {                    // does an edge run through the box?
    let from = 0, to = 1;
    for (const [k, low, high] of [[0, side, side], [1, front, back]]) {
      const l = p[k] - low + less - a[k], h = p[k] + high - less - a[k], by = b[k] - a[k];
      if (Math.abs(by) < 1e-12) { if (l >= 0 || h <= 0) return false; continue; }
      from = Math.max(from, Math.min(l / by, h / by)); to = Math.min(to, Math.max(l / by, h / by));
    }
    return from < to;
  });
  // where the box would touch an edge: a line around every edge. What he can reach is bordered by pieces of these lines
  const walls = lines.flatMap(e => edges(hull(e.flatMap(([x, y]) => [[x - side, y - back], [x + side, y - back], [x + side, y + front], [x - side, y + front]]))));
  const bits = [];
  for (const [a, b] of walls) {
    const long = gap(a, b), at = [0, 1], x = (b[0] - a[0]) / long, y = (b[1] - a[1]) / long;
    for (const [c, d] of walls) {
      const p = x * (c[1] - a[1]) - y * (c[0] - a[0]), q = x * (d[1] - a[1]) - y * (d[0] - a[0]);
      const along = r => ((r[0] - a[0]) * x + (r[1] - a[1]) * y) / long;
      if (Math.abs(p) < 1e-7 && Math.abs(q) < 1e-7) at.push(along(c), along(d));
      else if (p * q <= 1e-14) { const t = p / (p - q); at.push(along([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t])); }
    }
    at.sort((m, n) => m - n);
    const on = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 1; i < at.length; i++) {
      if (at[i - 1] < -1e-9 || at[i] > 1 + 1e-9 || (at[i] - at[i - 1]) * long < 1e-6) continue;
      const mid = on((at[i - 1] + at[i]) / 2);
      if (free(mid, 1e-6) && !bits.some(o => gap(o.mid, mid) < 1e-6)) bits.push({ mid, ends: [on(at[i - 1]), on(at[i])] });
    }
  }
  const loops = [];
  while (bits.length) {
    const [start, next] = bits.pop().ends, loop = [start];
    for (let p = next; ;) {
      if (gap(p, start) < 1e-5) { loops.push(loop); break; }
      loop.push(p);
      const i = bits.findIndex(o => o.ends.some(q => gap(p, q) < 1e-5));
      if (i < 0) break;                                                                       // no way around: not a piece of floor
      const [{ ends: [m, n] }] = bits.splice(i, 1);
      p = gap(p, m) < 1e-5 ? n : m;
    }
  }
  return loops.filter(l => Math.abs(size(l)) > 0.01).sort((a, b) => Math.abs(size(b)) - Math.abs(size(a)))
    .map(l => (size(l) < 0 ? l.reverse() : l)).map(l => l.filter((p, i) => gap(p, l.at(i - 1)) > 1e-3)).map(l => l.filter((p, i) => Math.abs(turn(l.at(i - 1), p, l[(i + 1) % l.length])) > 1e-7));
}

function cut(poly, side) {
  const out = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], a = side(p), b = side(q);
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  });
  return out.filter((p, i) => { const q = out[(i + 1) % out.length]; return out.length < 2 || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
}

/** The nearest allowed point. */
export function inside(poly, p) {
  if (poly.length > 2 && within(poly, p)) return p;
  let best = poly[0], near = Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]];
    const t = Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1]) / (ab[0] ** 2 + ab[1] ** 2 || 1)));
    const q = [a[0] + ab[0] * t, a[1] + ab[1] * t], far = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (far < near) { near = far; best = q; }
  });
  return best;
}

const HOME = 0.77;                                      // where he sleeps as long as his bed was not moved: this far to the right, minus half a metre
/** Everything Unity needs. full: draw on the whole picture, for boxes that come from far above. tall: how high the highest of his things is, in metres. hats: how much higher his head reaches with several of them on it. */
export function stage(floor, aspect, full = false, tall = 0, hats = 0) {
  const cam = camera(floor, aspect), poly = walkable(floor, aspect);
  const low = Math.max(...floor.corners.map(c => c[1]));
  const home = inside(poly, [cam.toFloor(HOME, low).s - 0.5, cam.toFloor(0.5, low).d + 0.6]);       // not so far in front that his bed is cut off
  const shape = ground(floor, cam);
  const tops = [...[...shape, ...poly].map(p => cam.toScreen(p[0], p[1], 1.5 + hats).v), ...(tall > 1.2 ? poly.map(p => cam.toScreen(p[0], p[1] + 0.85, tall + 0.06).v) : [])], sides = shape.map(p => cam.toScreen(p[0], p[1]));
  const clamp = x => Math.min(1, Math.max(0, x));
  const box = full ? { x: 0, y: 0, w: 1, h: 1 } : (() => {
    const x = clamp(Math.min(...sides.map(p => p.u - 0.55 * p.scale / aspect))), y = clamp(Math.min(...tops));
    return { x, y, w: clamp(Math.max(...sides.map(p => p.u + 0.55 * p.scale / aspect))) - x, h: clamp(Math.max(...sides.map(p => p.v + 0.35 * p.scale))) - y };
  })();
  return { cam, poly, home, box, rim: rim(floor, cam) };
}

/** The marked floor when all of it is shown. What touches the edge of the picture goes on behind it, so that its wavy edge does not show there. */
const rim = ({ corners }, cam) => ground({ corners: outline(corners).map(([u, v]) => [u < 0.005 ? -0.04 : u > 0.995 ? 1.04 : u, v > 0.995 ? 1.06 : v]) }, cam);

/** The 1 is a place nobody needs any more. */
export const forUnity = ({ cam, poly, home, box }) =>
  [cam.aspect, LENS, cam.high, cam.back, cam.tilt, cam.metre, box.x, box.y, box.w, box.h, ...home, 1, ...poly.flat()].map(n => +n.toFixed(5)).join(',');

/** Lines for a drawing of the floor: every half metre, cut to the marked shape. Each line is [u1, v1, u2, v2]. */
export function grid(floor, aspect, step = 0.5) {
  const cam = camera(floor, aspect);
  const shape = ground(floor, cam);
  const lines = [];
  for (const k of [0, 1]) {
    const all = shape.map(p => p[k]);
    for (let x = Math.ceil(Math.min(...all) / step) * step; x < Math.max(...all); x += step) {
      const hits = shape.flatMap((a, i) => {
        const b = shape[(i + 1) % shape.length];
        if (a[k] <= x === b[k] <= x) return [];
        return [a[1 - k] + (b[1 - k] - a[1 - k]) * (x - a[k]) / (b[k] - a[k])];
      });
      hits.sort((a, b) => a - b);
      for (let i = 1; i < hits.length; i += 2) {
        const [p, q] = [hits[i - 1], hits[i]].map(y => (k ? cam.toScreen(y, x) : cam.toScreen(x, y)));
        lines.push([p.u, p.v, q.u, q.v]);
      }
    }
  }
  return lines;
}
