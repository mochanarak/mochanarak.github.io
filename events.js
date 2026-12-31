// Rate-up events: for some days a few good things come out of the boxes more often. Change, add or delete lines as you like;
// after a change run: node --test Tools/balance/test.mjs
//   up    what comes more often: ids from items.js. How much more often: eventShare in balance.js
//   days  how long it lasts
//   from  'MM-DD' for every year, or 'YYYY-MM-DD' for once. Without it the event takes turns with the others, again and again
// An event with a date goes first: it cuts the other one short. Days change at the same hour as in the game: 5 in the morning in Thailand (dayStarts in balance.js).
// What the planner (events.html) puts online as events.json goes before all of this, for every streamer at the same time.
import B from './balance.js';
import ITEMS from './items.js';
import { say, thai } from './lang.js';

const EVENTS = [
  { id: 'space',  icon: 'moon', name: 'Space Week',        days: 7, up: ['FloorGalaxy', 'Planet', 'Stars', 'Midnight', 'Headphones'] },
  { id: 'pond',   icon: 'drop', name: 'Froggy Pond',       days: 7, up: ['FrogHat', 'FloorPond', 'Duck', 'Matcha', 'Bubbles'] },
  { id: 'sweet',  icon: 'cupcake', name: 'Sweet Tooth',       days: 7, up: ['FloorCake', 'Donut', 'DonutBed', 'Strawberry', 'BowlPink'] },
  { id: 'royal',  icon: 'trophy', name: 'Royal Week',        days: 7, up: ['Crown', 'Golden', 'Cape', 'BowlGold', 'FloorRug'] },
  { id: 'cosy',   icon: 'leaf', name: 'Cosy Days',         days: 7, up: ['Campfire', 'House', 'FloorLeaves', 'Scarf', 'Cocoa'] },
  { id: 'sky',    icon: 'rainbow', name: 'Above the Clouds',  days: 7, up: ['FloorRainbow', 'AngelWings', 'Cloud', 'Halo', 'BeeWings'] },
  { id: 'party',  icon: 'balloon', name: 'Party Week',        days: 7, up: ['FloorDisco', 'Headphones', 'HeartGlasses', 'PartyHat', 'Sign'] },
  { id: 'garden', icon: 'tulip', name: 'Spring Garden',     days: 7, up: ['FloorFlowers', 'FloorPond', 'FlowerCrown', 'Petals', 'Plant'] },
  { id: 'hot',    icon: 'flame', name: 'Hot Stuff',         days: 7, up: ['FloorLava', 'Cape', 'Shades', 'BowlRamen', 'Bandana'] },
  { id: 'sport',  icon: 'dumbbell', name: 'Sports Week',       days: 7, up: ['Treadmill', 'Pool', 'Trampoline', 'JumpRope', 'Hurdle'] },
  { id: 'beach',  icon: 'umbrella', name: 'Beach Week',        days: 7, up: ['Shell', 'Shades', 'Lei', 'FloorSand', 'BeachBall'] },

  { id: 'beach',  icon: 'umbrella', name: 'Beach Week',        from: '2026-12-31', days: 7, up: ['Shell', 'Shades', 'Lei', 'FloorSand', 'BeachBall'] },      // the very first event. Then the turns above begin
  { id: 'winter', icon: 'snowflake', name: 'Winter Wonderland', from: '12-18', days: 16, up: ['FloorSnow', 'SantaHat', 'Snow', 'Scarf', 'Campfire'] },
  { id: 'love',   icon: 'heart', name: 'Sweethearts',       from: '02-07', days: 9,  up: ['HeartGlasses', 'Strawberry', 'FloorCake', 'Hearts', 'Bow'] },
  { id: 'spooky', icon: 'pumpkin', name: 'Spooky Week',       from: '10-24', days: 9,  up: ['WitchHat', 'Midnight', 'FloorLava', 'FloorLeaves'] },
];
const TH = {
  space: 'สัปดาห์อวกาศ', pond: 'บึงน้องกบ', sweet: 'สายหวาน', royal: 'สัปดาห์ราชา', cosy: 'วันอบอุ่น', sky: 'เหนือก้อนเมฆ', beach: 'เที่ยวทะเล',
  party: 'สัปดาห์ปาร์ตี้', garden: 'สวนดอกไม้บาน', hot: 'สายร้อนแรง', sport: 'สัปดาห์ฟิตหุ่น', winter: 'แดนหิมะแสนสนุก', love: 'เทศกาลคนมีรัก', spooky: 'สัปดาห์ผีหลอก',
};
if (thai) for (const e of EVENTS) e.name = TH[e.id] ?? e.name;                         // an event you add works without a Thai name
export default EVENTS;

let planned = [];
/** Takes the list from events.json: [{ id, from: 'YYYY-MM-DD', days, up }]. Only events and items this version knows. Returns what it kept. */
export function plan(list) {
  planned = (Array.isArray(list) ? list : []).slice(0, 60).map(p => {
    const kind = EVENTS.find(e => e.id === p?.id), up = Array.isArray(p?.up) ? [...new Set(p.up)].filter(id => ITEMS.some(i => i.id === id)).slice(0, 10) : [];
    if (!kind || !/^\d{4}-\d\d-\d\d$/.test(p.from) || isNaN(Date.parse(p.from)) || !(Number.isInteger(p.days) && p.days >= 1 && p.days <= 60)) return null;
    return { id: kind.id, icon: kind.icon, name: kind.name, from: p.from, days: p.days, up: up.length ? up : kind.up, planned: true };
  }).filter(Boolean);
  return planned;
}

const TURNS = [2027, 0, 7];                                                           // the first in the list began its turn on this day (0 is January)
const DAY = 864e5;
const count = (y, m, d) => Math.round(Date.UTC(y, m, d) / DAY);

/** The event at the time t: {id, icon, name, up, until, next}, or null. until is a time, next the name of the one that follows. */
export function eventAt(t, list = [...planned, ...EVENTS], peek = true) {
  const ahead = (B.dayZone - B.dayStarts) * 3600e3, today = Math.floor((t + ahead) / DAY), year = new Date(t + ahead).getUTCFullYear();
  const dated = list.filter(e => e.from).flatMap(e => {
    const p = e.from.split('-').map(Number), [m, d] = p.slice(-2);
    return (p.length > 2 ? [p[0]] : [year - 1, year, year + 1]).map(y => ({ e, first: count(y, m - 1, d) }));
  }).sort((a, b) => !!b.e.planned - !!a.e.planned || b.first - a.first);                // a planned one wins, then the one that began last
  let { e, first } = dated.find(x => today >= x.first && today < x.first + x.e.days) ?? {};
  if (!e) {
    const turns = list.filter(x => !x.from), round = turns.reduce((sum, x) => sum + x.days, 0);
    if (!round) return null;
    first = today - ((today - count(...TURNS)) % round + round) % round;
    for (e of turns) { if (today < first + e.days) break; first += e.days; }
  }
  const last = Math.min(first + e.days, ...dated.filter(x => x.e.planned || !e.planned).map(x => x.first).filter(x => x > today)), until = last * DAY - ahead;
  return { id: e.id, icon: e.icon, name: e.name, up: e.up, until, next: peek ? eventAt(until + 3600e3, list, false)?.name : '' };
}

/** The day of the game at the time t, like in 'from'. */
export const dayOf = t => new Date(t + (B.dayZone - B.dayStarts) * 3600e3).toISOString().slice(0, 10);

/** "3 days", "5 hours", "20 minutes" */
export function timeLeft(until, now = Date.now()) {
  const min = Math.max(1, Math.ceil((until - now) / 60e3)), [n, what] = min >= 2 * 1440 ? [Math.round(min / 1440), 'day'] : min >= 120 ? [Math.round(min / 60), 'hour'] : [min, 'minute'];
  return say(`${n} ${what}${n === 1 ? '' : 's'}`, `${n} ${{ day: 'วัน', hour: 'ชั่วโมง', minute: 'นาที' }[what]}`);
}
/** "3 days left" */
export const stillOpen = (until, now) => say(timeLeft(until, now) + ' left', 'เหลือ ' + timeLeft(until, now));
