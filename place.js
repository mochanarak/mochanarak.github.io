// The drawing of the stream that the streamer can move things in: the floor Mocha walks on, the info card, and all that is his.
// The overlay shows it over the real stream, the panel shows a small copy. Both move the same things.
import { MOST, camera, grid, inside, outline, simple, stage } from './floor.js';
import { say } from './lang.js';
import { THINGS, frame, nameOf, where } from './things.js';
import { el, icon, picture, svg } from './ui.js';

const between = (x, a, b) => Math.min(b, Math.max(a, x));
const info = (aspect, size = 1) => ({ w: 0.408 / aspect * size, h: 0.155 * size });        // as big as the card in style.css
/** Which corner of the card has the handle: the one that points into the picture. The opposite one stays where it is. */
const inner = ({ x, y }, { w, h }) => [x + w / 2 < 0.5 ? 1 : 0, y + h / 2 < 0.5 ? 1 : 0];
const CARD = say('Info card', 'การ์ดข้อมูล');

export class Place {
  /** root: an <svg>. mark() is called before something changes, change({floor} or {info}) while it moves. For his things: move(which, [u, v]), and put() when it stands.
   *  big: how much bigger the handles and names are than usual. OBS shows the overlay smaller than it is. */
  constructor(root, { mark = () => {}, change, move, put, done = () => {}, big = () => 1 }) {
    Object.assign(this, { root, change, carry: move, put, big });
    root.addEventListener('pointerdown', e => {
      let what = e.target.dataset?.move;
      if (!what || !this.set) return;
      e.preventDefault();
      mark();
      if (what === this.last?.what && e.timeStamp - this.last.at < 400) { this.last = null; return this.remove(what); }      // a double click. The browser cannot tell: the drawing is a new one every time
      root.setPointerCapture(e.pointerId);
      const box = root.getBoundingClientRect(), from = this.from(what), old = what;
      what = this.add(what, from);
      this.last = what === old ? { what, at: e.timeStamp } : null;                              // a new corner stays, also after a double click on the +
      const move = m => {
        if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) > 3) this.last = null;
        this.move(what, from, (m.clientX - e.clientX) / box.width, (m.clientY - e.clientY) / box.height);
      };
      const end = () => { root.removeEventListener('pointermove', move); this.busy = false; if (THINGS[what]) this.put(); done(); };
      this.busy = true;
      root.addEventListener('pointermove', move);
      root.addEventListener('lostpointercapture', end, { once: true });
    });
    root.addEventListener('keydown', e => {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], step = e.shiftKey ? 0.05 : 0.01;
      let what = e.target.dataset?.move;
      if (!what || !by && !(what.startsWith('edge') ? ['Enter', ' '] : what.startsWith('corner') ? ['Delete', 'Backspace'] : []).includes(e.key)) return;
      e.preventDefault();
      mark();
      if (!by && what.startsWith('corner')) { this.remove(what); what = 'corner' + Math.max(0, what.slice(6) - 1); }
      else {
        const from = this.from(what);
        what = this.add(what, from);
        if (by) this.move(what, from, by[0] * step, by[1] * step);
      }
      if (THINGS[what]) this.put();
      root.querySelector(`[data-move="${what}"]`)?.focus();
    });
  }

  /** How things are before something moves. */
  from(what) { return THINGS[what] ? where(this.view, this.all[what]) : structuredClone(this.set); }

  /** A small dot in the middle of an edge becomes a new corner. from: how things are, gets it too. Returns what is in the hand now. */
  add(what, from) {
    if (!what.startsWith('edge')) return what;
    const { floor } = from, i = +what.slice(4) + 1, a = floor.corners[i - 1], b = floor.corners[i % floor.corners.length];
    from.floor = { ...floor, corners: [...floor.corners.slice(0, i), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ...floor.corners.slice(i)] };
    this.change({ floor: from.floor });
    return 'corner' + i;
  }

  /** Takes a corner away. Three have to stay. */
  remove(what) {
    if (!what.startsWith('corner')) return;
    const { floor } = this.set, corners = floor.corners.filter((c, i) => i !== +what.slice(6));
    if (simple(corners)) this.change({ floor: { ...floor, corners } });
  }

  move(what, from, du, dv) {
    if (THINGS[what]) return this.carry(what, [from[0] + du, from[1] + dv]);
    const { floor, info: at } = from, { w, h } = info(this.aspect, at.size);
    if (what.startsWith('corner')) {
      const top = camera(floor, this.aspect).horizon + 0.13, c = floor.corners[+what.slice(6)];
      const corners = floor.corners.map(k => k === c ? [between(c[0] + du, 0, 1), between(c[1] + dv, Math.max(0.05, top), 1)] : k);        // from stays as it was: the next step starts there again
      if (simple(corners)) this.change({ floor: { ...floor, corners } });                       // the line around his floor never crosses itself: there the corner stops
    } else if (what === 'info') this.change({ info: { ...at, x: between(at.x + du, 0, 1 - w), y: between(at.y + dv, 0, 1 - h) } });
    else if (what === 'tall') this.change({ floor: { ...floor, size: +between(floor.size - dv, 0.06, 0.5).toFixed(4) } });
    else if (what === 'size') {
      const [r, b] = inner(at, { w, h }), by = [(r ? du : -du) / w, (b ? dv : -dv) / h].sort((m, n) => Math.abs(n) - Math.abs(m))[0];
      const most = Math.min(2, (r ? 1 - at.x : at.x + w) / w * at.size, (b ? 1 - at.y : at.y + h) / h * at.size), size = +between(at.size * (1 + by), 0.6, Math.max(0.6, most)).toFixed(3), now = info(this.aspect, size);
      this.change({ info: { x: r ? at.x : at.x + w - now.w, y: b ? at.y : at.y + h - now.h, size } });
    }
  }

  /** all: his things, from things.js. */
  draw(set, aspect, all = {}) {
    Object.assign(this, { set, aspect, all, view: stage(set.floor, aspect) });
    const W = 1000 * aspect, H = 1000, px = H / (this.root.clientHeight || 1000) * this.big(), at = ([u, v]) => `${(u * W).toFixed(1)},${(v * H).toFixed(1)}`;
    this.root.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const box = (what, r, text) => svg('g', { class: what },
      svg('rect', { x: r.x * W, y: r.y * H, width: r.w * W, height: r.h * H, rx: 8 * px, ...this.handle(what, text) }),
      svg('text', { x: (r.x + r.w / 2) * W, y: (r.y + r.h / 2) * H, 'font-size': 12.5 * px }, text));
    const small = this.root.clientHeight < 400, look = (k, id) => k === 'water' ? icon('drop') : k === 'feed' && id === 'Bowl' ? icon('food') : id ? picture(id) : icon('asleep');      // no room for names
    const thing = k => {
      const r = frame(this.view, all[k], 24 * px / H);
      return svg('g', { class: 'thing' },
        svg('rect', { x: r.x * W, y: r.y * H, width: r.w * W, height: r.h * H, rx: 6 * px, ...this.handle(k, nameOf(k, all[k].id)) }),
        small ? svg('foreignObject', { x: (r.x + r.w / 2) * W - 11 * px, y: (r.y + r.h / 2) * H - 11 * px, width: 22 * px, height: 22 * px }, el('span', { css: { display: 'block', 'font-size': 22 * px / 2.1 + 'px' } }, look(k, all[k].id)))
          : svg('text', { x: (r.x + r.w / 2) * W, y: r.y * H - 9 * px, 'font-size': 11 * px }, nameOf(k, all[k].id)));
    };
    const { floor } = set, card = info(aspect, set.info.size), [r, b] = inner(set.info, card);
    /** As big as he is, on his floor, away from his bed. The dot on top makes him bigger or smaller. */
    const him = () => {
      const { cam, poly } = this.view, s = poly.map(p => p[0]), d = poly.map(p => p[1]), low = Math.min(...s), high = Math.max(...s);
      const at = cam.toScreen(...inside(poly, [low + (high - low) * 0.3, (Math.min(...d) + Math.max(...d)) / 2])), h = at.scale / cam.metre * floor.size * H, w = 0.9 * h, x = at.u * W, y = at.v * H, m = y - h / 2, a = Math.min(0.3 * h, 24 * px), b = a / 2.4;
      return svg('g', { class: 'him' },
        svg('rect', { x: x - w / 2, y: y - h, width: w, height: h, rx: 8 * px, 'data-move': 'tall' }),
        svg('path', { d: `M${x},${m - a}v${2 * a}M${x - b},${m - a + b}l${b},${-b}l${b},${b}M${x - b},${m + a - b}l${b},${b}l${b},${-b}` }),
        svg('text', { x, y: y - h - 19 * px, 'font-size': 12.5 * px }, say('Size of Mocha', 'ขนาดของมอคค่า')),
        svg('circle', { class: 'dot', cx: x, cy: y - h, r: 8 * px, ...this.handle('tall', say('Size of Mocha', 'ขนาดของมอคค่า')) }));
    };
    this.root.replaceChildren(
      svg('polygon', { class: 'floor', points: outline(floor.corners).map(at).join(' ') }),
      svg('path', { class: 'grid', d: grid(floor, aspect).map(l => `M${at([l[0], l[1]])}L${at([l[2], l[3]])}`).join('') }),
      ...(set.card ? [box('info', { ...set.info, ...card }, CARD),
        svg('circle', { class: r === b ? 'dot fall' : 'dot rise', cx: (set.info.x + r * card.w) * W, cy: (set.info.y + b * card.h) * H, r: 8 * px, ...this.handle('size', say('Size of the info card', 'ขนาดการ์ดข้อมูล')) })] : []),
      ...(small ? [] : [him()]),
      ...Object.keys(all).filter(k => all[k].id || k === 'bed').map(thing),
      ...(floor.corners.length < MOST ? floor.corners : []).map((a, i) => {
        const b = floor.corners[(i + 1) % floor.corners.length], [x, y] = [(a[0] + b[0]) / 2 * W, (a[1] + b[1]) / 2 * H], r = 7 * px;
        return Math.hypot((a[0] - b[0]) * W, (a[1] - b[1]) * H) < 44 * px ? null : svg('g', { class: 'add' },                       // no room between the two
          svg('circle', { class: 'dot', cx: x, cy: y, r, ...this.handle('edge' + i, say('New corner', 'เพิ่มมุม')) }, svg('title', {}, say('Drag to add a corner', 'ลากเพื่อเพิ่มมุม'))),
          svg('path', { d: `M${x - r / 2},${y}h${r}M${x},${y - r / 2}v${r}` }));
      }).filter(Boolean),
      ...floor.corners.map((c, i) => svg('circle', { class: 'dot corner', cx: c[0] * W, cy: c[1] * H, r: 9 * px, ...this.handle('corner' + i, say('Corner of the floor', 'มุมของพื้น')) },
        floor.corners.length > 3 ? svg('title', {}, say('Double-click to remove it', 'ดับเบิลคลิกเพื่อลบ')) : null)));
  }

  handle(what, label) { return { 'data-move': what, tabindex: 0, role: 'button', 'aria-label': label + say('. Drag it, or use the arrow keys', ' ลากได้เลย หรือใช้ปุ่มลูกศร') }; }
}
