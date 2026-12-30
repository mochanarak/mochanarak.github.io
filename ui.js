// Small helpers for the overlay and the panel. Text is never inserted as HTML: viewers choose their own names.
import { ALL } from './items.js';
import { say, thai } from './lang.js';

export const $ = id => document.getElementById(id);

/** Browsers do not know his Thai name and would break a line in the middle of it. */
export const whole = t => (typeof t === 'string' ? t.replaceAll('มอคค่า', 'มอ\u2060ค\u2060ค่า') : t);

function fill(e, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null) continue;
    if (k === 'css') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k in e && e instanceof HTMLElement) e[k] = k === 'textContent' ? whole(v) : v;
    else if (v !== false) e.setAttribute(k, v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false).map(whole));
  return e;
}
export const el = (tag, props, ...kids) => fill(document.createElement(tag), props, kids);
export const svg = (tag, props, ...kids) => fill(document.createElementNS('http://www.w3.org/2000/svg', tag), props, kids);
export const button = (text, onclick, className = '', more) => el('button', { type: 'button', textContent: text, onclick, className, ...more });
export const row = (...kids) => el('div', { className: 'row' }, ...kids);

export const number = n => Math.round(n).toLocaleString('en');
/** 3 wishes granted, 1 wish granted. In Thai the unit has a # where the number goes. */
export const units = (n, what) => thai ? what.replace('#', number(n)) : `${number(n)} ${n === 1 ? what.replace(/(s|h)es\b/, '$1').replace(/([^s\W])s\b/, '$1') : what}`;
export const names = list => list.length < 3 ? list.join(say(' and ', ' กับ ')) : `${list[0]}, ${list[1]} ${say(`and ${list.length - 2} more`, `กับอีก ${list.length - 2} คน`)}`;

/** A picture of an item (items.webp: 8 in a row, in the order of items.js). */
export function picture(id, className = '') {
  const i = ALL.findIndex(x => x.id === id), rows = Math.ceil(ALL.length / 8);
  return el('span', { className: 'pic ' + className, css: { 'background-position': `${i % 8 / 7 * 100}% ${Math.floor(i / 8) / (rows - 1) * 100}%`, 'background-size': `800% ${rows * 100}%` } });
}
/** Mocha's own little pictures, never emoji: every computer draws those differently. icons.webp: 6 in a row, made by Tools/blender/icons.py. */
const ICONS = 'heart star sun moon bolt calendar coin clover scroll trophy thought paw clock hand food drop treat ball broom brush steak poop asleep eyes wow drool smirk smug shock angry cry kiss sit hop dance wiggle cupcake leaf rainbow umbrella balloon tulip flame snowflake pumpkin scale dumbbell lettuce hammer wood nut cloth'.split(' ');
export const icon = (id, className = '') => {
  const i = ICONS.indexOf(id);
  return i < 0 ? ALL.some(x => x.id === id) ? picture(id, className) : extra(id, className) : el('span', { className: 'pic own ' + className, css: { 'background-position': `${i % 6 * 20}% ${Math.floor(i / 6) / (Math.ceil(ICONS.length / 6) - 1) * 100}%` } });
};
/** +3 with a picture of a bone, a ticket ... */
export const plus = (n, id) => [`+${n} `, icon(id)];
/** Everything somebody got: bones, and material. */
export const gains = ({ bones, stuff }) => [bones ? plus(bones, 'bones') : null, stuff ? [' ', plus(stuff, 'wood')] : null].filter(Boolean);
/** The boxes and what they are paid with (extras.webp, one row). Dust is only still in the picture. */
const EXTRAS = ['plain', 'fancy', 'gold', 'bones', 'ticket', 'dust', 'mocha'];
export const extra = (id, className = '') => el('span', { className: 'pic extra ' + className, css: { 'background-position': `${EXTRAS.indexOf(id) / (EXTRAS.length - 1) * 100}% 0` } });
