// The big window: the same panel once more, opened from the bar in OBS (glance.js) with a double click.
// OBS forgets how big its own panels were, so this window remembers its size and place itself.
const KEY = 'mocha.big', options = new URLSearchParams(location.search);
export const big = options.has('big');

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

/** What to ask for next time, to get the window as it is now. The frame is not counted the same way everywhere, and neither are screens with enlarged text.
 *  asked: what was asked for. first: what came of it. now: how it is now. ratio: devicePixelRatio */
export function next(asked, first, now, ratio = 1) {
  const s = Math.abs(asked.w / ratio - first.w) < Math.abs(asked.w - first.w) ? ratio : 1;
  return Object.fromEntries(Object.keys(now).map(k => [k, Math.round((now[k] - first[k]) * s + (asked[k] ?? first[k] * s))]));
}

/** Not wider than the screen, and not on a second screen that is gone. screen: window.screen */
export function wish({ w = 1200, h = 720, x, y }, { availLeft = 0, availTop = 0, availWidth, availHeight, isExtended }) {
  const here = x >= availLeft - 20 && x < availLeft + availWidth - 100 && y >= availTop - 20 && y < availTop + availHeight - 60;
  if (!isExtended) [w, h] = [Math.min(w, availWidth), Math.min(h, availHeight)];
  return { w: Math.max(w, 820), h: Math.max(h, 420), ...((here || isExtended && x !== undefined) && { x, y }) };
}

let open = null;
/** tab: the page of the menu it shows. show(tab) tells a window that is open already. */
export function openBig(tab = '', show = () => {}) {
  if (open && !open.closed) { if (tab) show(tab); return open.focus(); }
  const ask = wish(read(), screen);
  try { localStorage.setItem(KEY, JSON.stringify(ask)); } catch { /* storage is switched off: it opens in its usual size */ }
  open = window.open(`panel.html?${options.has('fake') ? 'fake&' : ''}big${tab && '&tab=' + tab}`, 'mochaBig', `popup,width=${ask.w},height=${ask.h}${ask.x === undefined ? '' : `,left=${ask.x},top=${ask.y}`}`);
  open?.focus();
}

/** In the big window itself. There is no event for moving a window, so it looks now and then. */
export function remember() {
  const asked = read(), how = () => ({ w: innerWidth, h: innerHeight, x: screenX, y: screenY });
  let first = null, last = '';
  const save = () => {
    if (document.hidden || innerWidth < 300 || innerHeight < 120) return;
    first ??= how();
    const now = JSON.stringify(asked.w ? next(asked, first, how(), devicePixelRatio) : how());
    if (now === last) return;
    last = now;
    try { localStorage.setItem(KEY, now); } catch { /* storage is switched off */ }
  };
  setTimeout(() => { save(); setInterval(save, 1500); addEventListener('resize', save); addEventListener('pagehide', save); }, 400);
}
