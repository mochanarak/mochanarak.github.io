// What is being built or repaired: the material for it and the button that puts it in. In the closet, and next to the thing itself when the streamer clicks it in a play area.
// His bowls have a card there too: how good they are, and what makes them better.
import { about } from './about.js';
import { UPGRADES } from './items.js';
import { say } from './lang.js';
import { frame, nameOf, placeOf } from './things.js';
import { button, el, icon } from './ui.js';

/** The streamer's material, and how much of it is needed. now: { site, stuff, using }, site may be nothing. using: what the hammer has not put in yet, here (site.using) and altogether. */
export const material = ({ site, stuff, using = 0 }) => {
  const left = site ? site.all - site.done - site.using : 0;
  stuff -= using;
  return el('div', { className: 'stuff' + (left > stuff ? ' short' : ''), title: say('Material', 'วัสดุ') }, icon('wood'), el('b', {}, stuff), left ? el('small', {}, say(`Material, needs ${left}`, `วัสดุ ต้องใช้ ${left}`)) : null);
};

/** kind: build or fix. site.usable: how many pieces could still go in. One click is one piece, so the streamer decides what the material is for. His bowls always stand there, so they cannot be put away. */
export const tools = ({ site, kind }, { craft, away }) => el('div', { className: 'row' },
  button(site.usable ? (kind === 'fix' ? say('Repair +1', 'ซ่อม +1') : say('Build +1', 'สร้าง +1')) : site.using ? (kind === 'fix' ? say('Repairing ...', 'กำลังซ่อม...') : say('Building ...', 'กำลังสร้าง...')) : say('No material', 'ขาดวัสดุ'), craft, 'main', { disabled: !site.usable, 'data-key': 'craft ' + kind }),
  UPGRADES[site.slot] ? null : button(say('Put away', 'เก็บ'), away, '', { 'data-key': 'put away ' + kind }));

const bar = x => el('div', { className: 'bar' }, el('i', { css: { transform: `scaleX(${x})` } }));

/** The card next to the thing in a play area. get(): { site, wreck, stuff, using, trays, view, all }, or nothing. Returns what a click on one of his things does. Never in OBS: viewers would see it. */
export function foreman(yard, { get, ...does }) {
  const box = el('div', { id: 'site', hidden: true, onpointerdown: e => e.stopPropagation() });
  let timer, key = '', on = '';                                     // on: the thing the card belongs to
  yard.append(box);
  const shut = () => { box.hidden = true; clearInterval(timer); key = ''; };
  const draw = () => {
    const now = get(), here = x => (x && placeOf(x) === on ? x : null), bad = here(now?.wreck), site = bad ?? here(now?.site), kind = bad ? 'fix' : 'build', tray = now?.trays?.[on];
    if (!site && !tray) return shut();
    const f = frame(now.view, now.all[on]), wide = yard.clientWidth, half = Math.min(135, wide / 2);
    box.style.left = Math.min(Math.max((f.x + f.w / 2) * wide, half + 6), wide - half - 6) + 'px';
    box.style.bottom = `calc(${(1 - Math.max(0.2, f.y)) * 100}% + 12px)`;
    const news = JSON.stringify([on, site, kind, tray, now.stuff, now.using]);
    if (news === key) return;                                       // a new button under the finger would lose the click
    key = news;
    const top = (name, end) => el('b', { className: 'top' }, name, el('span', {}, end)), tell = id => about(id).map(t => el('p', {}, t));
    if (site) box.replaceChildren(top(nameOf(on, site.id), `${site.done} / ${site.all}`), bar(site.done / site.all), material({ ...now, site }), tools({ site, kind }, { craft: () => does.craft(kind), away() { does.away(site.id); shut(); } }));
    else box.replaceChildren(top(nameOf(on, now.all[on].id), `Level ${tray.level}`), ...tray.parts.flatMap(tell), ...(tray.next ? [el('p', { className: 'next' }, say(`Level ${tray.level + 1}: `, `Level ${tray.level + 1}: `), about(tray.next)[0]), tray.done ? bar(tray.done / tray.all) : null,
      button(say('Upgrade', 'อัปเกรด'), () => does.place(tray.next), 'main', { 'data-key': 'upgrade' })].filter(Boolean) : []));
  };
  yard.ownerDocument.addEventListener('keydown', e => e.key === 'Escape' && shut());
  return kind => {
    const now = get(), again = !box.hidden && kind === on;
    shut();
    if (again || !kind || !now || ![now.site, now.wreck].some(x => x && placeOf(x) === kind) && !now.trays?.[kind]) return;
    on = kind;
    box.hidden = false;
    draw();
    timer = setInterval(draw, 300);
  };
}
