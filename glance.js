// The panel as a low bar, pinned at the top of OBS: what the streamer wants to know at a glance.
// Nothing moves here and there is no live picture. It is only drawn again when something has changed.
import { ICON } from './boards.js';
import { ITEM, REWARD, questText, titleOf } from './game.js';
import { say } from './lang.js';
import { $, el, extra, icon, names, number } from './ui.js';

const BOWL = { feed: [say('Food', 'ข้าว'), say('Hungry', 'หิวข้าว')], water: [say('Water', 'น้ำ'), say('Thirsty', 'หิวน้ำ')] };

/** Everything in the bar as plain data: [name, picture, small text, big text, call]. call: somebody should do something. The most important comes first, what has no room is left out. */
export function facts(s) {
  const g = s.game, quest = g.quests.find(q => !q.done), boxes = s.can.bones + s.can.ticket, { turn } = s;
  return [
    s.twitch.name === 'live' && !s.rewards.length && ['none', '+mocha', say('No rewards yet', 'ยังไม่มี Reward'), say('Open the panel', 'เปิดแผงเพื่อเพิ่ม'), true],
    ...s.bowls.map(([id, n, needs, all]) => [id, ICON[id], BOWL[id][+needs], `${n} / ${all}`, needs]),
    g.set.poop && ['poop', 'poop', say('Messes', 'อึบนพื้น'), number(g.poop), g.poop > 0],
    s.wreck && ['wreck', 'hammer', say(`Repair: ${ITEM[s.wreck.id].name}`, `ซ่อม${ITEM[s.wreck.id].name}`), `${s.wreck.done} / ${s.wreck.all}`, true],
    ['boxes', s.can.ticket ? '+gold' : '+plain', say('Boxes', 'เปิดกล่องได้'), number(boxes), boxes > 0],
    ['bones', '+bones', say('Bones', 'กระดูก'), number(g.bones)],
    ['ticket', '+ticket', say('Tickets', 'ตั๋วทอง'), number(g.tickets)],
    ['turn', turn ? ICON[turn.id] : 'hand', turn ? REWARD[turn.id].title : say('Last viewer', 'คนดูล่าสุด'), turn ? names(turn.who.length ? turn.who : [say('A viewer', 'ผู้ชม')]) : '–'],
    ['level', g.level, titleOf(g.level), Math.round(g.hearts / g.need * 100)],
    quest && ['quest', 'scroll', questText(quest), `${quest.have} / ${quest.n}`],
    s.wish && ['wish', 'thought', say('His wish', 'คำขอ'), REWARD[s.wish.id].wish],
    s.site && ['site', 'hammer', ITEM[s.site.id].name, `${s.site.done} / ${s.site.all}`],
    g.gift && s.counts && ['gift', 'calendar', say("Today's gift", 'ของขวัญวันนี้'), say('Waiting for you', 'รอรับอยู่'), true],
  ].filter(Boolean);
}

/** These three belong to the page with the boxes: a click opens it in the big window. */
const BOXES = ['boxes', 'bones', 'ticket'];

function cell([id, pic, small, big, call]) {
  const text = id === 'level' ? el('span', { className: 'line' }, el('i', { css: { width: Math.min(100, big) + '%' } })) : el('b', {}, big);
  const to = BOXES.includes(id) && { role: 'button', tabIndex: 0, title: say('Click: open the boxes', 'คลิก: เปิดหน้ากล่อง') };
  return el('div', { className: `cell c-${id}${call ? ' act' : ''}${to ? ' to' : ''}`, ...to }, id === 'level' ? el('b', { className: 'round' }, pic) : pic[0] === '+' ? extra(pic.slice(1)) : icon(pic), el('div', {}, el('small', {}, small), text));
}

let drawn = '';
/** status: [text, class] */
export function glance(s, name, status) {
  const now = [name, status, s ? facts(s) : []], key = JSON.stringify(now);
  if (key === drawn) return;
  drawn = key;
  $('low').replaceChildren(el('div', { className: 'cell he ' + status[1] }, extra('mocha'), el('div', {}, el('b', {}, name), el('small', {}, status[0]))), ...now[2].map(cell));
}
