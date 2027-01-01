// The menu: on the left of Mocha's page in a normal browser, or a dock in OBS (Docks > Custom Browser Docks). Viewers never see it.
// It keeps nothing itself. Mocha's page tells it how things are, and does what it asks for.
import { about } from './about.js';
import B from './balance.js';
import { big, openBig, remember } from './big.js';
import { Clicks, typeOf } from './sound.js';
import BOARDS, { ICON } from './boards.js';
import EVENTS, { stillOpen, timeLeft } from './events.js';
import { ITEM, REWARD, fresh, questText, titleOf } from './game.js';
import { glance } from './glance.js';
import ITEMS, { ALL, BUILD, RARE, SETS, SLOTS, UPGRADES, mending, pieces } from './items.js';
import { say, speak, thai } from './lang.js';
import { stage } from './floor.js';
import { Place } from './place.js';
import { RATES } from './rate.js';
import REWARDS from './rewards.js';
import { foreman, material, tools } from './site.js';
import * as behind from './behind.js';
import VERSION from './version.js';
import { THINGS, carry, pickable } from './things.js';
import { $, button, el, extra, gains, icon, names, number, picture, plus, row, svg, units } from './ui.js';

const options = new URLSearchParams(location.search), inside = options.has('in') && parent !== window;
const fake = ['localhost', '127.0.0.1'].includes(location.hostname) && options.has('fake');
const channel = new BroadcastChannel(fake ? 'mocha.practice' : 'mocha');
const send = (what, ...args) => channel.postMessage({ do: what, args });
const NAME = say('Mocha', 'มอคค่า'), clicks = new Clicks();
const view = $('view');
/** How full a bowl is: a dot for each portion. */
const thirds = (n, all) => el('span', { className: 'thirds', role: 'img', ariaLabel: `${n} / ${all}` }, ...Array.from({ length: all }, (_, i) => el('i', { className: i < n ? 'on' : '' })));
const many = (n, one, more = one + 's') => `${number(n)} ${n === 1 ? one : more}`;

let s = null, missed = 0, tab = big && options.get('tab') === 'boxes' ? 'boxes' : 'home', key = '', busy = false, dragging = false;
let got = null, unfolded = '', placing = false, code = '', seek = false;      // seek: show what is being built
let debugging = false;                                      // the Debug card: Alt + C shows and hides it
const open = new Set(['debug']);                            // <details> that stay open when the page is drawn again

// ------------------------------------------------------------------ messages from Mocha's page
channel.onmessage = ({ data }) => {
  if (data.state && data.state.thai !== thai && speak(data.state.thai ? 'th' : 'en')) location.reload();      // the streamer has just changed the language
  else if (data.state) { s = data.state; missed = 0; busy = false; if (!watch.was) watch(); render(); }
  else if (data.busy) { missed = 0; busy = true; render(); }
  else if (data.got) { got = data.got; go('boxes'); render(true); }
  else if (data.show) { if (big) go(data.show); }                                // somebody has clicked on it in the bar
  else if (data.look) live(data);
  else if (data.note) toast(data);
  else if (data.code) backup(data);
};
send('hello');
// Four questions without an answer: he is gone. Counted, not timed: a browser lets a hidden page run slowly, and then a long time means nothing.
setInterval(() => {
  if (s && ++missed > 4) { s = null; put(false); render(); }
  send('hello');
  if (placing && tab === 'settings') send('editing');
  watch();
}, 2500);
setTimeout(() => s || render(true), 900);

function toast({ note, bad, undo }) {
  const t = $('toast');
  t.replaceChildren(el('span', {}, note), ...(undo ? [button(say('Undo', 'เลิกทำ'), () => { send('undo'); t.hidden = true; })] : []));
  t.className = bad ? 'bad' : '';
  t.hidden = false;
  clearTimeout(toast.end);
  toast.end = setTimeout(() => { t.hidden = true; }, undo ? 20e3 : 5000);
}

/** A question in a popup. The safe answer comes first and has the focus. */
const ask = (title, text, yes, { no = say('Cancel', 'ยกเลิก'), danger = false } = {}) => new Promise(ok => {
  const d = $('ask');
  d.returnValue = '';
  d.replaceChildren(el('h2', {}, title), ...[text].flat().map(t => el('p', {}, t)), row(button(no, () => d.close('')), button(yes, () => d.close('yes'), danger ? 'danger' : 'main')));
  d.onclose = () => ok(d.returnValue === 'yes');
  d.showModal();
});

// ------------------------------------------------------------------ drawing
const TABS = { home: say('Home', 'หน้าหลัก'), boxes: say('Boxes', 'กล่อง'), closet: say('Closet', 'ตู้ของ'), rewards: 'Rewards', settings: say('Settings', 'ตั้งค่า') };
function go(to) { if (to !== tab) { if (placing) { placing = false; send('doneEditing'); } tab = to; view.scrollTop = 0; render(true); } }

/** Is everything all right? [text, class] */
const status = () => [!s ? say('Not running right now', 'ตอนนี้ยังไม่ได้ทำงาน') : s.twitch.name !== 'live' ? say('Not connected to Twitch', 'ยังไม่ได้เชื่อมต่อ Twitch') : s.away ? say('Not on screen. He plays when back', 'ไม่ได้อยู่บนจอ กลับมาแล้วเล่นต่อ') : say('Connected to ', 'เชื่อมต่อกับ ') + s.twitch.channel,
  s?.twitch.name === 'live' && s.awake ? 'good' : s ? 'bad' : ''];

function render(force) {
  if (document.body.classList.contains('low')) return glance(s, NAME + (s?.asleep ? say(' is napping', ' กำลังนอน') : ''), status());
  if (dragging || !force && maps().some(m => places.get(m)?.busy)) return;       // a new drawing would pull it out of the hand
  const now = JSON.stringify([tab, busy, placing, unfolded, s?.event && timeLeft(s.event.until), s]);
  if (!force && now === key) return;
  const on = document.activeElement;
  if (!force && view.contains(on) && on.matches('input:not([type=checkbox]), textarea, select')) { on.addEventListener('blur', () => setTimeout(render), { once: true }); return; }
  key = now;
  if (hand && (!s || busy || !s.can[hand.pay])) put(false);
  [$('status').textContent, $('status').className] = status();
  $('purse').replaceChildren(...(s ? [['bones', s.game.bones, say('bones', 'กระดูก')], ['ticket', s.game.tickets, say('golden tickets', 'ตั๋วทอง')]].map(([id, n, name]) => el('span', { title: name, 'aria-label': `${number(n)} ${name}` }, extra(id), number(n))) : []));
  $('tabs').replaceChildren(...Object.entries(TABS).map(([id, name]) => button(name, () => go(id), id === tab ? 'on' : '', {
    role: 'tab', 'aria-selected': String(id === tab), 'data-news': String(!!s && (id === 'home' && s.game.gift && s.counts || id === 'boxes' && s.can.bones + s.can.ticket > 0)) })));
  const at = view.scrollTop, focus = on?.dataset?.key, held = view.contains(on) && on.dataset.move;
  view.replaceChildren(...[s ? views[tab]() : lost()].flat(3).filter(Boolean));
  view.scrollTop = at;
  if (focus) view.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus();
  drawMaps();
  if (held) view.querySelector(`[data-map] [data-move="${held}"]`)?.focus();
  if (seek && s?.site) { seek = false; [...view.querySelectorAll('.work')].at(-1)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
}

/** What a thing does shows below it when the pointer is on it, or above it when there is no room below. */
for (const type of ['pointerover', 'focusin']) view.addEventListener(type, e => {
  const host = e.target.closest?.('.item, .got li, .event li'), p = host?.querySelector('.pop');
  if (!p) return;
  p.classList.remove('up');
  p.style.setProperty('--tall', host.offsetHeight + 'px');
  p.classList.toggle('up', p.getBoundingClientRect().bottom > innerHeight - 4);
});

const card = (title, ...kids) => el('section', { className: 'card' }, title && el('h2', {}, title), ...kids);
const small = (...t) => el('p', { className: 'small' }, ...t);
/** The screen stays clean: a small ? that explains when one points at it or clicks it. Several texts become several lines. */
const fps = n => n + '\u00a0FPS';
const tip = (...text) => el('button', { type: 'button', className: 'tip', 'aria-label': text.filter(Boolean).join(' '), 'data-key': 'tip ' + text[0] }, '?', el('span', { 'aria-hidden': 'true' }, ...text.filter(Boolean).map(t => el('span', {}, t))));
const bar = (x, label) => el('div', { className: 'bar', role: 'progressbar', 'aria-label': label, 'aria-valuenow': Math.round(x * 100) }, el('i', { css: { transform: `scaleX(${Math.min(1, x)})` } }));
const list = (cls, items) => el('ul', { className: cls }, ...items.map(t => el('li', {}, t)));
/** Long lists come as a function: they are only made while somebody looks at them. */
function fold(id, title, ...kids) {
  const long = typeof kids[0] === 'function', was = open.has(id);
  const d = el('details', { className: 'card', open: was }, el('summary', {}, title), ...(long ? (was ? [kids[0]()] : []) : kids));
  d.ontoggle = () => { if (d.open === open.has(id)) return; d.open ? open.add(id) : open.delete(id); if (long) render(true); };
  return d;
}
function toggle(name, on, change, more = {}) {
  const b = button('', () => { b.setAttribute('aria-checked', !on); change(!on); }, 'switch', { role: 'switch', 'aria-checked': String(on), 'aria-label': name, 'data-key': 'switch ' + name, ...more });
  return b;
}
function address(path, label) {
  const url = new URL(path, location.href).href + (fake ? '?fake' : '');
  const box = el('input', { value: url, readOnly: true, 'aria-label': label, onfocus: () => box.select() });
  return el('div', { className: 'copy' }, box, button(say('Copy', 'คัดลอก'), () => copy(url)));
}
/** The guide with moving pictures. */
const guide = () => row(el('a', { className: 'button main', href: 'setup.html' + (fake ? '?fake' : ''), target: '_blank', rel: 'noopener' }, say('Show me how', 'ดูวิธีทีละขั้น')));
/** Works in a normal browser and in an OBS dock, where the modern way is often blocked. */
async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el('textarea', { value: text });
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    if (!ok) return toast({ note: say('Copying is blocked here. Select the text and press Ctrl+C.', 'คัดลอกตรงนี้ไม่ได้ เลือกข้อความแล้วกด Ctrl+C แทน'), bad: true });
  }
  toast({ note: say('Copied.', 'คัดลอกแล้ว') });
}

function lost() {
  return [card(say('Mocha is not running', 'มอคค่ายังไม่ได้ทำงาน'),
    el('p', {}, say('Add him to OBS and this panel wakes up.', 'เพิ่มมอคเข้า OBS แล้วแผงนี้จะพร้อมใช้งาน')),
    guide(),
    address('./', say("Address of Mocha's page", 'ที่อยู่หน้าของมอคค่า')),
    small(say('Already added? Then his source is switched off, or it is not in the scene you are using.', 'เพิ่มแล้วแต่ไม่ขึ้น? อาจปิด Source อยู่ หรือไม่ได้อยู่ใน Scene ที่ใช้')))];
}

const views = {
  // ---------------------------------------------------------------- home
  home() {
    const g = s.game, next = g.level + 1, t = s.twitch, out = [];
    if (t.name !== 'live') out.push(connect(t));
    out.push(card(null, el('div', { className: 'level' }, el('b', {}, g.level), el('div', {}, el('h2', {}, titleOf(g.level), !s.counts && el('small', { className: 'when' }, say('Only while you stream', 'นับตอนสตรีม'))), bar(g.hearts / g.need, say('Hearts for the next level', 'หัวใจสำหรับ Level ถัดไป')), el('div', { className: 'brings' }, el('span', {}, say(`Level ${next}`, `ถึง Level ${next}`)), brings({ bones: B.levelBones(next), ticket: +B.levelTicket(next) }))))));
    if (g.gift) {
      const day = (g.days - 1) % B.giftBones.length;
      out.push(card([say("Today's gift from Mocha", 'ของขวัญวันนี้จากมอคค่า'), tip(say('One for every day you stream. Days off lose nothing.', 'สตรีมวันไหนได้วันนั้น วันหยุดก็ไม่เสียอะไร'))], el('ol', { className: 'week' }, ...B.giftBones.map((n, i) => el('li', { className: i < day ? 'had' : i === day ? 'now' : '' }, extra(n ? 'bones' : 'ticket'), n || 1))),
        row(button(s.counts ? say('Take it', 'รับเลย') : say('Take it on stream', 'รับได้ตอนสตรีม'), () => send('gift'), 'main', { disabled: !s.counts }))));
    }
    if (s.can.bones + s.can.ticket) out.push(el('button', { type: 'button', className: 'card call', onclick: () => go('boxes') }, extra(s.can.ticket ? 'gold' : 'plain'), el('b', {}, say(`You can open ${many((s.can.bones + s.can.ticket), 'box', 'boxes')}`, `เปิดกล่องได้ ${(s.can.bones + s.can.ticket)} กล่อง`)), el('span', {}, say('Go', 'ไปเปิด'))));
    const now = [
      s.asleep && ['asleep', say('Napping', 'กำลังนอน')],
      ...s.bowls.map(([id, n, needs, all]) => [ICON[id], [thirds(n, all), needs && el('span', { title: say('He wants some', 'มอคกำลังรอ') }, icon('eyes'))]]),
      g.poop && ['poop', `× ${g.poop}`],
      s.wish && ['thought', [icon(ICON[s.wish.id]), REWARD[s.wish.id].wish]],
    ].filter(Boolean);
    if (debugging && now.length) out.push(card(say('Right now', 'ตอนนี้'), el('ul', { className: 'lines' }, ...now.map(([i, x]) => el('li', {}, icon(i), x)))));
    // how he feels, in numbers. Only the streamer sees this
    const feels = (id, name, x, note, ...tries) => el('li', {}, icon(id), el('div', {}, el('span', {}, name, el('b', {}, note)), x === null ? null : bar(x, name)), ...tries.map(([t, ...what]) => button(t, () => send('debug', ...what), 'tiny', { 'data-key': `debug ${id} ${t}` })));
    const { round: [slim, ball], least } = B.weight, part = x => Math.round(x * 100) + ' %';
    if (debugging) out.push(card(say('For all streamers', 'ของสตรีมเมอร์ทุกคน'), row(el('a', { className: 'button main', href: 'events.html' + (fake ? '?fake' : ''), target: '_blank', rel: 'noopener' }, say('Events and prices', 'Event กับราคา')))));
    if (debugging) out.push(fold('debug', 'Debug', el('ul', { className: 'feels' },
      feels('food', say('Full', 'ความอิ่ม'), g.belly.feed, part(g.belly.feed), [say('Hungry', 'หิว'), 'feed', B.hungryAt], [say('Full', 'อิ่ม'), 'feed', 1]),
      feels('drop', say('Not thirsty', 'ความชุ่มคอ'), g.belly.water, part(g.belly.water), [say('Thirsty', 'หิวน้ำ'), 'water', B.hungryAt], [say('Full', 'อิ่ม'), 'water', 1]),
      feels('bolt', say('Energy', 'แรง'), 1 - g.tired, part(1 - g.tired), [say('Tired', 'เหนื่อย'), 'tired', 1], [say('Fresh', 'สดชื่น'), 'tired', 0]),
      feels('scale', say('Weight', 'น้ำหนัก'), (g.weight - least) / (ball - least), g.weight.toFixed(2) + ' kg', ['−1', 'kilos', -1], ['+1', 'kilos', 1]),
      feels('asleep', say('Sleep', 'การนอน'), s.asleep || s.comfy ? 1 : 0, s.asleep ? say('asleep', 'หลับอยู่') : s.comfy ? say('comfy, sleeps soon', 'สบายตัว ใกล้หลับแล้ว') : say('not comfy yet', 'ยังไม่สบายตัว'), [s.asleep ? say('Wake', 'ปลุก') : say('Sleep', 'ให้หลับ'), 'nap']),
      feels('trophy', say('Leaderboards', 'อันดับ'), null, `${s.leaders.length} / ${BOARDS.length}`, [say('Show one', 'แสดง'), 'board'])),
      small(say(`He goes to his bowls at ${part(B.hungryAt)}. Worn out he uses them up ${B.tiredNeeds} times as fast. He falls asleep when both are above ${part(B.comfyAt)} and he is rested.`, `ต่ำกว่า ${part(B.hungryAt)} มอคจะเดินไปที่ชาม ยิ่งเหนื่อยข้าวกับน้ำยิ่งลดเร็ว สูงสุด ${B.tiredNeeds} เท่า ส่วนจะหลับเมื่อข้าวกับน้ำเกิน ${part(B.comfyAt)} และหายเหนื่อยแล้ว`)),
      el('ul', { className: 'toggles' }, el('li', {}, icon('clover'), el('div', {}, el('b', {}, say('Cheat', 'โหมดโกง')), tip(say('What you redeem counts like a viewer. Quests and the gift also count without a stream.', 'ที่คุณแลกเองนับเหมือนคนดู Quest กับของขวัญนับแม้ไม่ได้สตรีม'))), toggle(say('Cheat', 'โหมดโกง'), g.set.cheat, on => send('set', { cheat: on })))),
      g.set.cheat && el('ul', { className: 'feels cheats' },
        feels('bones', say('Bones', 'กระดูก'), null, number(g.bones), ['+10', 'bones', 10], ['+100', 'bones', 100]),
        feels('ticket', say('Golden tickets', 'ตั๋วทอง'), null, number(g.tickets), ['+1', 'tickets', 1], ['+10', 'tickets', 10]),
        feels('salt', say('Salt', 'เกลือ'), null, number(g.salt), ['+10', 'salt', 10], ['+100', 'salt', 100]),
        feels('wood', say('Material', 'วัสดุ'), null, number(g.stuff), ['+10', 'stuff', 10], ['+50', 'stuff', 50]),
        feels('star', 'Level', null, number(g.level), ['+1', 'level']),
        feels('calendar', say('Day', 'วันที่'), null, number(g.days), [say('Next day', 'ข้ามวัน'), 'day']),
        feels('gold', say('Next box', 'กล่องถัดไป'), null, '', [say('Item', 'ของ'), 'sure'], [RARE[2], 'epic'], [RARE[3], 'legend']),
        feels('clover', say('Items', 'ของ'), null, `${ITEMS.filter(i => g.items[i.id]).length} / ${ITEMS.length}`, [say('Get all', 'เอาครบ'), 'items'], [say('Build all', 'สร้างครบ'), 'built']),
        feels('hammer', say('Broken', 'ของพัง'), null, String(Object.keys(g.broken).length), [say('Break one', 'ทำพัง'), 'break'], [say('Repair', 'ซ่อม'), 'mend'])),
      g.set.cheat && fold('every board', say(`All leaderboards (${BOARDS.length})`, `อันดับทั้งหมด (${BOARDS.length})`), everyBoard),
      g.set.cheat && fold('every thing', say(`All items, material and salt (${ALL.length})`, `ของ วัสดุ และเกลือทั้งหมด (${ALL.length})`), everyThing)));
    out.push(card([say("Today's quests", 'Quest วันนี้'), !s.counts && el('small', { className: 'when' }, say('Only while you stream', 'นับตอนสตรีม')), g.allDone && tip(say('Bonus quests keep coming as long as you stream.', 'ระหว่างสตรีมจะมี Quest โบนัสมาเรื่อย ๆ'))], el('ul', { className: 'quests' },
      ...g.quests.map(q => el('li', { className: q.done ? 'done' : '' },
        el('span', {}, (q.bonus ? say('Bonus: ', 'โบนัส: ') : '') + questText(q)), brings(q.bonus ? { bones: B.bonusBones } : { bones: B.questBones, stuff: s.wanting && B.loot.quest }),
        bar(q.have / q.n, questText(q)), el('b', {}, q.done ? say('Done', 'สำเร็จ') : `${q.have} / ${q.n}`))),
      el('li', { className: 'all' + (g.allDone ? ' done' : '') }, el('span', {}, (g.allDone ? '✓ ' : '') + say('All three', 'ครบทั้งสาม Quest')), brings({ bones: B.questAllBones, stuff: s.wanting && B.loot.allDone })))));
    if (g.set.boards && s.leaders.length) out.push(fold('boards', say(`Leaderboards (${s.leaders.length})`, `อันดับ (${s.leaders.length})`),
      el('ul', { className: 'boards' }, ...s.leaders.map(b => el('li', {}, icon(b.icon), el('div', {}, el('small', {}, b.title), el('b', {}, b.name)), el('span', {}, b.unit && units(b.n, b.unit)),
        button(say('Hide', 'ซ่อน'), () => send('hide', b.who, true), 'tiny', { 'aria-label': say(`Never show the name ${b.name}`, `ไม่ต้องแสดงชื่อ ${b.name} อีก`) })))),
      small(say('They take turns on the info card. "Hide" never shows that viewer\'s name again.', 'สลับกันขึ้นบนการ์ดข้อมูล กด "ซ่อน" แล้วจะไม่แสดงชื่อคนนั้นอีก'))));
    if (s.hidden.length) out.push(card(say('Hidden viewers', 'คนดูที่ซ่อนไว้'), el('ul', { className: 'boards' }, ...s.hidden.map(([id, name]) => el('li', {}, el('div', {}, el('b', {}, name)), button(say('Show again', 'แสดงอีกครั้ง'), () => send('hide', id, false), 'tiny'))))));
    return out;
  },

  // ---------------------------------------------------------------- boxes
  boxes() {
    const g = s.game, all = s.can.bones + s.can.ticket, [plain, , gold] = B.boxes;
    const box = (pay, look, name, price, note) => {
      const e = el('button', { type: 'button', className: `box ${pay} ${hand?.pay === pay ? 'held' : ''} ${pay === 'bones' && g.salted ? 'salted' : ''}`, disabled: busy || !s.can[pay], 'data-key': 'box ' + pay }, look, el('b', {}, name), el('span', { className: 'price' }, extra(pay === 'ticket' ? 'ticket' : 'bones'), price), el('small', {}, note));
      e.onpointerdown = ev => grab(pay, e, ev);
      e.onclick = c => {
        const back = hand?.pay === pay;
        if (e.dragged) return;
        put(false);
        if (back) return;
        if (!beside() || !c.detail) return send('open', pay);       // no play area to drop it on, or the keyboard: it falls from above
        take(pay);
        hold(c);
      };
      return e;
    };
    const ready = n => say(`${n} ready`, `เปิดได้ ${n}`);
    const shelf = el('div', { className: 'shelf' + (s.can.ticket ? '' : ' one') },
      box('bones', extra(plain.id), say('Mystery Box', 'กล่องสุ่ม'), B.boxPrice, s.can.bones ? ready(s.can.bones) : say(`${B.boxPrice - g.bones} more bones`, `ขาดอีก ${B.boxPrice - g.bones} ชิ้น`)),
      s.can.ticket ? box('ticket', extra(gold.id), gold.name, 1, ready(s.can.ticket)) : null);
    const event = s.event && el('section', { className: 'card event' },
      el('h2', {}, icon(s.event.icon), s.event.name, el('small', {}, stillOpen(s.event.until))),
      el('ul', {}, ...s.event.up.map(([id, x]) => {
        const { name, rare } = ITEM[id], found = !!g.items[id], text = [`${name}: ${RARE[rare]}`, ...about(id, g.items)];
        return el('li', { className: `c${rare} ${found ? 'found' : ''}`, tabIndex: 0, 'aria-label': [...text, found ? say('you have it', 'มีแล้ว') : chance(x)].filter(Boolean).join('. '), 'data-key': 'up ' + id }, picture(id), el('span', {}, (found ? '✓ ' : '') + name), found || !x ? null : el('b', {}, chance(x)), el('span', { className: 'pop', 'aria-hidden': 'true' }, ...text.map(t => el('span', {}, t))));
      })));
    return [
      event,
      card([busy ? say('Mocha is on it', 'มอคค่ากำลังแกะกล่อง') : say('A box for Mocha', 'กล่องของมอคค่า'), tip(beside() ? say('Take a box and drop it where Mocha plays.', 'หยิบกล่องไปปล่อยในสนามของมอคค่า') : say('Click a box to give it to Mocha.', 'คลิกกล่องเพื่อส่งให้มอคค่า'))], shelf,
        el('small', { className: 'promise' }, say('Guaranteed within', 'การันตีภายใน')),
        el('ul', { className: 'sure' }, ...[[0, s.sure.item, say('Item', 'ของ')], [2, s.sure.epic, say('Epic or better', 'Epic ขึ้นไป')], [3, s.sure.legend, RARE[3]]].filter(([rare]) => ITEMS.some(i => i.rare >= rare && !g.items[i.id])).map(([rare, n, what]) => el('li', { className: 'c' + rare }, el('small', {}, what), el('b', {}, n === 1 ? say('next box!', 'กล่องถัดไป!') : say(`${n} boxes`, `${n} กล่อง`))))),
        saltRow(),
        all > 1 ? row(button(say(`Open all ${all}`, `เปิดทั้งหมด ${all} กล่อง`), () => send('openAll'), 'main', { disabled: busy })) : null),
      got && results(),
    ];
  },

  // ---------------------------------------------------------------- closet
  closet() {
    const g = s.game, mine = ITEMS.filter(i => g.items[i.id]), have = mine.length, sets = SETS.filter(c => c.items.some(i => g.items[i]));
    if (!have) return [...workshop(), bowls(), card(say('Nothing in here yet', 'ยังไม่มีอะไรเลย'), el('p', {}, say('Whatever comes out of his boxes lands here.', 'ของที่ออกจากกล่องจะมาอยู่ที่นี่')), row(button(say('To the boxes', 'ไปเปิดกล่อง'), () => go('boxes'), 'main')))];
    return [
      ...workshop(), bowls(),
      card(say(`${have} of ${ITEMS.length} things found`, `เก็บได้ ${have} จาก ${ITEMS.length} ชิ้น`), bar(have / ITEMS.length, say('Collection', 'ของสะสม'))),
      ...Object.entries(SLOTS).filter(([slot]) => mine.some(i => i.slot === slot)).map(([slot, name]) => card([name, slot === 'floor' ? tip(['islands', 'full'].includes(g.set.ground) ? say('Nothing in use: grass.', 'ถ้าไม่เลือกจะเป็นพื้นหญ้า') : say('Settings > His floor decides how much of it one sees.', 'เลือกว่าจะเห็นพื้นแค่ไหนได้ที่ ตั้งค่า > พื้นของมอค')) : null], el('div', { className: 'grid' }, ...mine.filter(i => i.slot === slot).map(i => tile(i))))),
      sets.length ? card(say('Collections', 'ชุดสะสม'), el('ul', { className: 'sets' }, ...sets.map(c => {
        const done = g.sets.includes(c.id);
        return el('li', { className: done ? 'done' : '' }, el('b', {}, c.name, el('span', {}, `${c.items.filter(i => g.items[i]).length} / ${c.items.length}`)),
          el('div', {}, ...c.items.map(i => (g.items[i] ? el('span', { className: 'part', title: ITEM[i].name }, picture(i)) : secret()))),
          el('div', { className: 'prize' }, el('small', {}, done ? say('Got it', 'รับแล้ว') : say('Reward', 'รางวัล')), brings({ ticket: 1 })));
      }))) : null,
    ];
  },

  // ---------------------------------------------------------------- rewards
  rewards() {
    const live = s.twitch.name === 'live', mine = Object.fromEntries(s.rewards.map(r => [r.kind, r]));
    const line = r => {
      const m = mine[r.id], wide = unfolded === r.id;
      return el('li', { className: wide ? 'wide' : '' }, icon(r.gear ?? ICON[r.id]),
        el('div', {}, el('b', {}, m?.title ?? r.title), el('small', {}, say(`${number(m?.cost ?? s.costs[r.id])} points`, `${number(m?.cost ?? s.costs[r.id])} Points`), m?.on && !m.seen && s.awake ? ` · ${{ mess: say('shows when there is a mess', 'ขึ้นเมื่อมีอึบนพื้น'), build: say('shows while something is under construction', 'ขึ้นตอนวางของที่ยังสร้างไม่เสร็จ'), fix: say('shows when something is broken', 'ขึ้นตอนมอคทำของพัง'), gear: say('broken, back after the repair', 'พังอยู่ ซ่อมแล้วขึ้นใหม่'), bowl: say('back when there is room in his bowl', 'ชามเต็มอยู่ พร่องแล้วขึ้นใหม่') }[r.when] ?? say('hidden', 'ซ่อนอยู่')}` : '')),
        r.id === 'build' && !s.site || r.id === 'fix' && !s.wreck || s.game.broken[r.gear] >= 0 ? null : button(say('Test', 'ทดสอบ'), () => send('test', r.id), 'tiny', { 'aria-label': say(`Test ${r.title}. Nothing is sent to Twitch`, `ทดสอบ ${r.title} โดยไม่ส่งไป Twitch`), 'data-key': 'test ' + r.id }),
        m ? button(wide ? say('Close', 'ปิด') : say('Edit', 'แก้ไข'), () => { unfolded = wide ? '' : r.id; render(true); }, 'tiny', { 'data-key': 'edit ' + r.id }) : null,
        !live ? null : m ? toggle(m.title, m.on, on => send('turn', r.id, on)) : button(say('Add', 'เพิ่ม'), () => send('add', [r.id]), 'tiny main'),
        wide && m ? form(r, m) : null);
    };
    return [
      live ? card([say(`${s.rewards.filter(r => offers().some(o => o.id === r.kind)).length} of ${offers().length} rewards are on your channel`, `มี ${s.rewards.filter(r => offers().some(o => o.id === r.kind)).length} จาก ${offers().length} Reward บนช่อง`), tip(say('Viewers see his rewards as long as Mocha runs. When you close him they disappear, and waiting viewers get their points back.', 'Reward จะขึ้นตลอดที่มอคค่าทำงานอยู่ ปิดมอคค่าเมื่อไหร่ก็หายไปเอง คนที่รออยู่ได้แต้มคืน'), say('What you redeem yourself plays too, but only your viewers move his game forward.', 'ที่คุณแลกเอง มอคก็เล่นด้วย แต่จะคืบหน้าได้ต้องให้แชตช่วย'))], row(...adders(), s.other ? button(say('Use the English names', 'เปลี่ยนชื่อเป็นภาษาไทย'), () => send('rename')) : null))
        : card([say('Connect Twitch first', 'เชื่อมต่อ Twitch ก่อน'), tip(say('Then you can add these to your channel. Testing them works right now.', 'แล้วค่อยเพิ่มพวกนี้ลงช่อง ตอนนี้กดทดสอบได้เลย'))], row(button(say('Connect', 'เชื่อมต่อ'), () => go('home'), 'main'))),
      ...[['care', say('Care', 'ดูแลมอค')], ['fun', say('Fun', 'สนุก ๆ')], ['build', [say('Building and repairs', 'สร้างและซ่อม'), tip(say('Put down something that is not finished, and viewers can help: one piece for each redemption.', 'วางของที่ยังสร้างไม่เสร็จไว้ แล้วคนดูช่วยสร้างได้ แลกหนึ่งครั้งต่อหนึ่งชิ้น'), say('Now and then Mocha breaks one of his things, and viewers can repair it.', 'บางทีมอคทำของพัง คนดูก็ช่วยซ่อมได้'))]], ['gym', [say('Sport', 'ออกกำลังกาย'), tip(say('Each thing for sport brings a reward along once it is built. It burns fat.', 'เครื่องออกกำลังกายทุกชิ้นสร้างเสร็จแล้วปลดล็อก Reward ใหม่ ช่วยให้มอคพุงยุบ'))]]].map(([g, name]) => [name, offers().filter(r => r.group === g)]).filter(([, l]) => l.length).map(([name, l]) => card(name, el('ul', { className: 'rewards' }, ...l.map(line)))),
      s.game.set.poop && (!live || s.rewards.some(r => r.kind === 'clean' && r.on)) ? card([say('His own ideas', 'มอคคิดเอง'), tip(say('Every now and then Mocha leaves a mess that viewers can clean up.', 'บางทีมอคค่าก็อึไว้ ให้คนดูช่วยเก็บ'))], row(button(say('Test a mess', 'ลองให้มอคอึ'), () => send('mess')))) : null,
    ];
  },

  // ---------------------------------------------------------------- settings
  settings() {
    const { set } = s.game, t = s.twitch;
    const range = (name, label, min, max, step) => {
      const i = el('input', { type: 'range', min, max, step, value: set.floor[name], 'data-key': name });
      let still = true;
      i.oninput = () => { if (still) { still = false; send('mark'); } change({ floor: { ...s.game.set.floor, [name]: +i.value } }); };
      i.addEventListener('change', () => { still = true; });
      return el('label', { className: 'slide' }, label, i);
    };
    const arrow = (way, name, k) => { const b = button('', () => send('step', way), 'arrow', { disabled: !s.steps?.[way < 0 ? 0 : 1], title: `${name} (Ctrl+${k})`, 'aria-label': name, 'data-key': 'step ' + way }); b.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: way < 0 ? 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3' : 'M15 5l5 5-5 5M20 10H10a5 5 0 0 0 0 10h3' }))); return b; };
    /** Three ways, always the one with the biggest picture: next to a wide menu, in OBS itself, or on the small map. */
    const where = () => {
      const title = say('Where Mocha plays', 'ที่เล่นของมอคค่า'), again = button(say('Start over', 'เริ่มใหม่'), () => { const f = fresh().set; send('mark'); change({ floor: f.floor, info: f.info, things: {} }); render(true); });
      const sizes = [range('size', say('Size of Mocha', 'ขนาดของมอคค่า'), 0.06, 0.5, 0.002), range('view', say('Look from higher up', 'มองจากมุมสูงขึ้น'), 12, 60, 1)];
      const parts = [say('Orange corners: the floor he may walk on', 'มุมสีส้ม: พื้นที่มอคเดินได้'), say('Small + on an edge: drag it for a new corner. Double-click a corner to remove it', 'จุด + บนเส้น: ลากเพื่อเพิ่มมุม ดับเบิลคลิกที่มุมเพื่อลบ'), say('Info card: pull its dot to make it bigger or smaller', 'การ์ดข้อมูล: ลากจุดที่มุมเพื่อปรับขนาด'), say('Small boxes with a name: his bed, bowls and decoration. Mocha walks to wherever they stand', 'กรอบเล็กที่มีชื่อ: ที่นอน ชาม และของแต่งบ้าน มอคจะเดินไปหาเอง')];
      if (s.obs && !beside()) return card([title, tip(say('Then this menu has the whole play area next to it, as big as you like.', 'แล้วข้างเมนูนี้จะมีสนามเล่นทั้งหมด ใหญ่เท่าที่ต้องการ'), say('It is only for you. Your viewers do not see this window.', 'มีแค่คุณที่เห็น คนดูไม่เห็นหน้าต่างนี้'))],
        row(button(say('Open the big window', 'เปิดหน้าต่างใหญ่'), () => openBig(), 'main')), sizes, row(again));
      if (!placing) return card([title, tip(say('Choose the floor he walks on, and how big he is.', 'เลือกพื้นที่เดิน และขนาดของมอค'), beside() && say('His bed, bowls and decoration can be dragged in the picture next to this menu.', 'ที่นอน ชาม และของแต่งบ้าน ลากในภาพข้างเมนูนี้ได้เลย'))], row(button(say('Move things around', 'จัดตำแหน่ง'), () => { placing = true; send('editing'); render(true); }, 'main')));
      return card([title, tip(...parts, say('The lines are also on your stream now, so you can see them on top of your scene. They go away when you choose Done.', 'ตอนนี้เส้นขึ้นบนสตรีมด้วย จะได้เทียบกับฉากจริง กดเสร็จแล้วเส้นจะหายไป'))],
        beside() ? null : el('div', { className: 'map edit', css: { 'aspect-ratio': String(s.aspect) } }, svg('svg', { 'data-map': 'place', preserveAspectRatio: 'none', role: 'group', 'aria-label': say('Your stream', 'สตรีมของคุณ') })),
        !inside && beside() ? el('div', { className: 'shot' }, row(button(behind.picture() ? say('Change the stream picture', 'เปลี่ยนภาพสตรีม') : say('Show my stream behind it', 'ใส่ภาพสตรีมเป็นพื้นหลัง'), () => behind.choose(backdrop), '', { 'data-key': 'shot' }), behind.picture() ? button(say('Remove', 'เอาออก'), () => backdrop(null), '', { 'data-key': 'no shot' }) : null),
          tip(say('In OBS, right-click the big picture and choose "Save Preview Screenshot". Then choose that file here. It is in your Videos folder.', 'ใน OBS คลิกขวาที่จอภาพใหญ่ แล้วเลือก "ภาพหน้าจอ (ตัวอย่าง)" (Save Preview Screenshot) แล้วเลือกไฟล์นั้นที่นี่ ไฟล์อยู่ในโฟลเดอร์ Videos'), say('Or copy a screenshot and press Ctrl+V here.', 'หรือก๊อปภาพหน้าจอ แล้วกด Ctrl+V ที่นี่'), say('Only you see it, and it stays on this computer.', 'มีแค่คุณที่เห็น และภาพอยู่ในเครื่องนี้เท่านั้น'))) : null,
        sizes, row(button(say('Done', 'เสร็จแล้ว'), () => { placing = false; send('doneEditing'); render(true); }, 'main'), arrow(-1, say('Undo', 'เลิกทำ'), 'Z'), arrow(1, say('Redo', 'ทำซ้ำ'), 'Y'), again));
    };
    const volume = () => {
      const i = el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: set.loud, 'data-key': 'loud' });
      i.onchange = () => { send('set', { loud: +i.value }); clicks.play('main', +i.value); };
      return el('label', { className: 'slide' }, say('How loud', 'ความดัง'), i);
    };
    const on = (id, name, text) => el('li', {}, el('div', {}, el('b', {}, name), tip(text)), toggle(name, set[id], v => send('set', { [id]: v })));
    return [
      where(),
      card([say('His floor', 'พื้นของมอค'), tip(say('Small islands: a piece of floor under him and his things.', 'เกาะเล็ก ๆ: พื้นใต้มอคค่าและของของมอค'), say('Everything: all of the floor you have marked.', 'เต็มพื้นที่: เห็นพื้นทั้งหมดที่กำหนดไว้'), say('Paw prints: only his steps, they fade.', 'รอยเท้า: มีแค่รอยเท้าจาง ๆ'), say('Nothing: only a soft shadow.', 'ไม่มี: มีแค่เงาบาง ๆ'))], el('div', { className: 'pick two', role: 'group', 'aria-label': say('His floor', 'พื้นของมอค') }, ...[['islands', say('Small islands', 'เกาะเล็ก ๆ')], ['full', say('Everything', 'เต็มพื้นที่')], ['paws', say('Paw prints', 'รอยเท้า')], ['off', say('Nothing', 'ไม่มี')]].map(([id, name]) =>
        button(name, () => send('set', { ground: id }), set.ground === id ? 'on' : '', { 'aria-pressed': String(set.ground === id), 'data-key': 'ground ' + id })))),
      card([say('Running in the background', 'การทำงานเบื้องหลัง'), tip(
        say(`Highest: ${fps(RATES.smooth)}`, `สูงที่สุด: ${fps(RATES.smooth)}`),
        say(`Automatic: ${RATES.auto.low}–${fps(RATES.auto.high)}, as needed`, `อัตโนมัติ: ${RATES.auto.low}–${fps(RATES.auto.high)} ปรับให้เอง`),
        say(`Lowest: ${fps(RATES.light)}`, `ต่ำที่สุด: ${fps(RATES.light)}`))],
        el('div', { className: 'pick', role: 'group', 'aria-label': say('Running in the background', 'การทำงานเบื้องหลัง') }, ...[['smooth', say('Highest', 'สูงที่สุด')], ['auto', say('Automatic', 'อัตโนมัติ')], ['light', say('Lowest', 'ต่ำที่สุด')]].map(([id, name]) =>
        button(name, () => send('set', { motion: id }), set.motion === id ? 'on' : '', { 'aria-pressed': String(set.motion === id), 'data-key': 'motion ' + id }))),
        set.motion === 'auto' && s.busy ? small(say('Right now your computer is busy, so he lowers his FPS.', 'ตอนนี้คอมทำงานหนัก มอคเลยลด FPS ให้')) : null),
      clicks.any ? card(say('Button sounds', 'เสียงปุ่ม'), volume()) : null,
      card(say('What happens on stream', 'สิ่งที่เกิดขึ้นบนสตรีม'), el('ul', { className: 'toggles' },
        on('poop', say('Little accidents', 'อึบนพื้น'), say('A surprise on the floor that viewers clean up', 'เซอร์ไพรส์ให้คนดูช่วยเก็บ')),
        on('breaks', say('Broken things', 'มอคทำของพัง'), say('Now and then Mocha breaks one of his things. It works again after a repair.', 'นาน ๆ ทีมอคทำของบนพื้นพัง ซ่อมแล้วใช้ได้เหมือนเดิม')),
        on('boards', say('Leaderboards', 'อันดับ'), say('Random awards for viewers', 'รางวัลชมเชยแบบสุ่มสำหรับคนดู')),
        on('names', say('Viewer names', 'ชื่อคนดู'), say('Off: nobody\'s name shows on stream', 'ถ้าปิด จะไม่มีชื่อใครขึ้นบนสตรีม')), on('card', say('Info card', 'การ์ดข้อมูล'), say('Level, quests and leaderboards on the stream', 'Level, Quest และอันดับบนสตรีม')))),
      card([say('Language', 'ภาษา'), tip(say('Mocha goes away for a few seconds and comes back in the other language.', 'มอคค่าจะหายไปไม่กี่วินาที แล้วกลับมาในภาษาที่เลือก'))], el('div', { className: 'pick two', role: 'group', 'aria-label': say('Language', 'ภาษา') }, ...[['th', 'ไทย'], ['en', 'English']].map(([id, name]) =>
        button(name, () => (id === 'th') !== thai && send('language', id), (id === 'th') === thai ? 'on' : '', { lang: id, 'aria-pressed': String((id === 'th') === thai), 'data-key': 'lang ' + id })))),
      card(say('Add Mocha to OBS', 'เพิ่มมอคค่าเข้า OBS'), guide(),
        el('h3', {}, say('Mocha', 'มอคค่า')), address('./', say("Address of Mocha's page", 'ที่อยู่หน้าของมอคค่า')), el('h3', {}, say('This panel', 'แผงควบคุม')), address('panel.html', say('Address of this panel', 'ที่อยู่ของแผงนี้'))),
      card([say('Saved progress', 'ข้อมูลที่บันทึกไว้'), tip(say('Everything is kept in this browser, on this computer. A backup moves it to another one.', 'ทุกอย่างเก็บไว้ในเบราว์เซอร์นี้ บนคอมเครื่องนี้ ถ้าจะย้ายเครื่องให้ใช้ข้อมูลสำรอง'))],
        row(button(say('Copy a backup', 'คัดลอกข้อมูลสำรอง'), () => send('backup', 'copy')), button(say('Save as a file', 'บันทึกเป็นไฟล์'), () => send('backup', 'file'))),
        code ? el('textarea', { readOnly: true, value: code, rows: 3, 'aria-label': say('Your backup', 'ข้อมูลสำรองของคุณ'), onfocus: e => e.target.select() }) : null,
        fold('restore', say('Bring back an older game', 'กู้คืนเกมเก่า'), s.old ? el('p', {}, say(`The game before your last reset or backup, level ${s.old}: `, `เกมก่อนรีเซ็ตหรือกู้คืนครั้งล่าสุด Level ${s.old}: `), button(say('Bring it back', 'กู้คืน'), () => send('undo'), 'tiny')) : null, restorer()),
        row(button(say('Reset all progress', 'รีเซ็ตทั้งหมด'), reset, 'danger'))),
      t.name === 'live' ? card('Twitch', el('p', {}, say(`Connected to ${t.channel}.`, `เชื่อมต่อกับ ${t.channel}`)), row(button(say('Disconnect', 'ยกเลิกการเชื่อมต่อ'), leave))) : null,
      el('p', { className: 'version' }, 'v' + VERSION),
    ];
  },
};

// ------------------------------------------------------------------ parts of the pages
/** Something he has not found yet. What it is stays a surprise: no name, no picture, not even how rare. */
/** A chance, 0 to 1, in numbers one can compare: 0.85% */
const chance = x => (x * 100).toFixed(2) + '%';
/** What one gets for something: pictures with numbers. */
const brings = ({ bones, ticket, stuff }) => el('span', { className: 'gives' }, bones ? el('span', { title: say('bones', 'กระดูก') }, ...plus(bones, 'bones')) : null, ticket ? el('span', { title: say('golden ticket', 'ตั๋วทอง') }, ...plus(ticket, 'ticket')) : null, stuff ? el('span', { title: say('material', 'วัสดุ') }, ...plus(stuff, 'wood')) : null);
/** Salt from the boxes with nothing in them. Over the next box it brings luck. */
function saltRow() {
  const { salt, salted } = s.game;
  if (!salt && !salted) return null;
  return el('div', { className: 'salt' + (salted ? ' on' : '') }, extra('salt'), el('div', {}, el('b', {}, `${say('Salt', 'เกลือ')} ${number(salt)}`), el('small', {}, say('Item chance ', 'โอกาสได้ของ '), el('b', {}, Math.round(s.luck * 100) + '%'))),
    button(salted ? say('On the box', 'โรยแล้ว') : say(`Shake ${B.shakeSalt}`, `โรย ${B.shakeSalt}`), () => send('shake'), 'tiny' + (s.shakes ? ' main' : ''), { disabled: busy || !s.shakes, 'data-key': 'shake' }));
}
const secret = () => el('span', { className: 'secret', title: say('Not found yet', 'ยังไม่เจอ') }, '?');
/** The rewards he can offer now. Those for sport stay a secret until he has the thing for it, found and built. */
const offers = () => REWARDS.filter(r => !r.gear || s.game.items[r.gear] && !s.plans.includes(r.gear));
/** Found in a box, but not on the channel yet. */
const adders = () => {
  const have = s.rewards.map(r => r.kind), miss = offers().filter(r => !have.includes(r.id)), n = miss.length;
  return n ? [button(have.length ? say(`Add the last ${n}`, `เพิ่มอีก ${n} อันที่เหลือ`) : say(`Add his ${n} rewards`, `เพิ่ม Reward ทั้ง ${n} อัน`), () => send('add', miss.map(r => r.id)), 'main')] : [];
};

function connect(t) {
  const facts = () => [
    el('h3', {}, say('What Mocha can do', 'สิ่งที่มอคค่าทำได้')),
    list('can', [say('Add his own rewards to your channel, and remove them again', 'เพิ่ม Reward ของตัวเองลงช่อง และลบออกได้'), say('Switch them on while he runs, and off when you close him', 'เปิด Reward ตอนมอคค่าทำงาน และปิดตอนคุณปิดมอคค่า'), say('See when a viewer redeems a reward, and their name', 'เห็นว่าใครแลก Reward อะไร'), say('See whether your stream is on, like everybody can', 'เห็นว่าคุณกำลังสตรีมอยู่ไหม เหมือนที่ทุกคนเห็น'), say('Give points back if he misses one', 'คืนแต้มให้ถ้าพลาดไป')]),
    el('h3', {}, say('What Mocha cannot do', 'สิ่งที่มอคค่าทำไม่ได้')),
    list('cannot', [say('Change or delete rewards you made yourself. Twitch blocks it.', 'แก้หรือลบ Reward ที่คุณสร้างเอง Twitch ไม่อนุญาต'), say('See your password, email, earnings or messages', 'เห็นรหัสผ่าน อีเมล รายได้ หรือข้อความ'), say('Chat, post, ban, or change your stream', 'แชต โพสต์ แบน หรือแก้ไขสตรีม')]),
  ];
  if (!s.client) return card(say('Almost ready', 'เกือบพร้อมแล้ว'), el('p', {}, say('Mocha needs a Twitch Client ID before anyone can connect. Paste it into config.js. SETUP.md shows where to get one.', 'ต้องมี Twitch Client ID ก่อนถึงจะเชื่อมต่อได้ ใส่ไว้ใน config.js ดูวิธีขอได้ใน SETUP.md')));
  if (t.name === 'code') {
    const link = /^https:\/\/www\.twitch\.tv\//.test(t.url) || fake ? t.url : 'https://www.twitch.tv/activate';
    return card(say('Approve on Twitch', 'อนุญาตบน Twitch'), el('ol', {}, el('li', {}, s.obs ? say('Copy the link and paste it into the browser where you are logged in to Twitch, or type ', 'คัดลอกลิงก์ไปวางในเบราว์เซอร์ที่ล็อกอิน Twitch อยู่ หรือพิมพ์ ') : say('Open Twitch with the button, or type ', 'กดปุ่มเปิด Twitch หรือพิมพ์ '), el('b', {}, 'twitch.tv/activate'), say(' into any browser or phone', ' ในเบราว์เซอร์หรือมือถือ')), el('li', {}, say('Check that it shows this code, or type it in', 'ดูว่าขึ้นรหัสนี้ไหม ถ้าไม่ขึ้นให้พิมพ์เอง')), el('li', {}, say('Choose Activate, then Authorize', 'กด Activate แล้วกด Authorize'))),
      el('div', { className: 'code' }, t.code), small(say('Do not show this code on stream. Mocha never asks for your password; only type it on twitch.tv.', 'อย่าให้รหัสนี้ขึ้นบนสตรีม มอคค่าไม่เคยขอรหัสผ่าน พิมพ์รหัสผ่านบน twitch.tv เท่านั้น')),
      // OBS opens links in a window of its own: without an address to check, and not logged in. So there the link is for the normal browser.
      row(s.obs ? button(say('Copy link', 'คัดลอกลิงก์'), () => copy(link), 'main') : el('a', { className: 'button main', href: link, target: '_blank', rel: 'noopener noreferrer' }, say('Open Twitch', 'เปิด Twitch')), button(say('Cancel', 'ยกเลิก'), () => send('cancelLogin'))));
  }
  if (t.name === 'connecting') return card(say('Connecting to Twitch', 'กำลังเชื่อมต่อ Twitch'), el('p', {}, say('This takes a few seconds.', 'รอไม่กี่วินาที')));
  if (t.name === 'problem') {
    const [title, text] = {
      login: [say('Please connect again', 'เชื่อมต่ออีกครั้ง'), say('Twitch ended the connection. That happens after a password change, after 30 days without Mocha, or if you removed Mocha in your Twitch settings.', 'Twitch ตัดการเชื่อมต่อ มักเกิดหลังเปลี่ยนรหัสผ่าน ไม่ได้ใช้มอคค่าเกิน 30 วัน หรือลบมอคค่าออกจากการตั้งค่า Twitch')],
      expired: [say('The code ran out', 'รหัสหมดอายุแล้ว'), say('Codes work for 30 minutes, or Authorize was not chosen. Get a new one and try again.', 'รหัสใช้ได้ 30 นาที หรืออาจยังไม่ได้กด Authorize ขอรหัสใหม่แล้วลองอีกครั้ง')],
      points: [say('Turn on Channel Points first', 'เปิด Channel Points ก่อน'), say('This channel does not have Channel Points yet. In your Twitch Creator Dashboard, open Monetization > Setup and finish step 1. The page can stay empty for a while after that, so try again later.', 'ช่องนี้ยังไม่มี Channel Points ไปที่ Twitch Creator Dashboard เปิด Monetization > Setup แล้วทำขั้นที่ 1 ให้เสร็จ หน้านั้นอาจว่างอยู่สักพัก ไว้ค่อยลองใหม่')],
      client: [say('Mocha is not set up yet', 'ยังตั้งค่ามอคค่าไม่เสร็จ'), say('Twitch does not know this Client ID. Whoever publishes Mocha needs to check config.js.', 'Twitch ไม่รู้จัก Client ID นี้ คนที่เผยแพร่มอคค่าต้องตรวจ config.js')],
      offline: [say('Twitch did not answer', 'Twitch ไม่ตอบกลับ'), say('Check the internet connection and try again.', 'เช็กอินเทอร์เน็ตแล้วลองใหม่')],
      twitch: [say('Twitch had a problem', 'Twitch มีปัญหา'), say('Wait a minute and try again.', 'รอสักนาทีแล้วลองใหม่')],
    }[t.why];
    return card(title, el('p', {}, text), row(t.again && t.why !== 'expired' ? button(say('Try again', 'ลองใหม่'), () => send('retry'), 'main') : button(say('Connect Twitch', 'เชื่อมต่อ Twitch'), () => send('connect'), 'main')));
  }
  return card(say('Let your viewers play with Mocha', 'ให้คนดูมาเล่นกับมอคค่า'), el('p', {}, say('They spend Channel Points, Mocha reacts on your stream and gets happier with every one.', 'คนดูใช้ Channel Points แล้วมอคค่าจะตอบสนองบนสตรีม ยิ่งเล่นมอคยิ่งมีความสุข')), ...facts(),
    small(say('You approve once, on twitch.tv. Twitch calls it managing Channel Points rewards. Your login stays on this computer, and you can disconnect at any time.', 'อนุญาตครั้งเดียวบน twitch.tv โดย Twitch เรียกว่าการจัดการ Reward ของ Channel Points ข้อมูลล็อกอินอยู่ในคอมเครื่องนี้ และยกเลิกได้ทุกเมื่อ')),
    row(button(say('Connect Twitch', 'เชื่อมต่อ Twitch'), () => send('connect'), 'main'), button(say('Try it first', 'ลองเล่นก่อน'), () => go('rewards'))));
}

/** One thing in the closet. For the bowls also what it belongs to, and how good that is now: those cannot be put away, only made better. */
function tile(i, of, level) {
  const g = s.game;
  const plan = s.plans.includes(i.id), on = plan ? s.site?.id === i.id : g.worn.includes(i.id), bad = Object.hasOwn(g.broken, i.id), all = bad ? mending(i.id) : pieces(i.id), done = (bad ? g.broken : g.built)[i.id] ?? 0;
  const text = [bad && say(`Broken. Repaired ${done} of ${all} pieces.`, `พังอยู่ ซ่อมแล้ว ${done}/${all} ชิ้น`), plan && (on ? say(`Under construction: ${done} of ${all} pieces. Click to use your material.`, `กำลังสร้าง ${done}/${all} ชิ้น คลิกเพื่อใช้วัสดุ`) : of ? say(`${done} of ${all} pieces. Click to start building.`, `สร้างแล้ว ${done}/${all} ชิ้น คลิกเพื่อเริ่มสร้าง`) : say(`Still a plan: ${done} of ${all} pieces. Click to put it down and start building.`, `ยังเป็นแบบแปลน ${done}/${all} ชิ้น คลิกเพื่อวางแล้วเริ่มสร้าง`)), of && `${of}: Level ${level}`, ...about(i.id, g.items)].filter(Boolean);
  return el('button', { type: 'button', className: `item c${i.rare} ${on ? 'on' : ''} ${plan ? 'plan' : ''} ${bad ? 'bad' : ''} ${of && !plan ? 'made' : ''}`, 'aria-pressed': String(on), 'data-key': i.id, 'aria-label': [`${i.name}, ${RARE[i.rare]}`, ...text].join('. '), onclick: () => { seek = plan; if (plan && on) render(true); else send('wear', i.id); } }, of ? el('small', { className: 'lv' }, `Lv. ${level}`) : null, picture(i.id), el('span', {}, i.name), plan || bad ? el('i', { className: 'done', css: { '--done': done / all } }, icon('hammer')) : null,
    text.length ? el('span', { className: 'tail', 'aria-hidden': 'true' }, el('span', { className: 'pop' }, el('b', {}, `${i.name} · ${RARE[i.rare]}`), ...text.map(t => el('span', {}, t)))) : null);
}

/** His two bowls are there from the start, and get better. */
function bowls() {
  return card([say('His bowls', 'ชามของมอค'), tip(say('Build them up with material or with help from your viewers.', 'อัปเกรดได้ด้วยวัสดุ หรือให้คนดูช่วย'))], el('div', { className: 'grid' }, ...Object.entries(UPGRADES).map(([id, parts]) => {
    const t = s.trays[id];
    return tile(ITEM[t.next || parts.at(-1)], THINGS[id], t.level);
  })));
}

/** What is broken, what is being built, and the streamer's material. Viewers help with a reward of their own, that needs no material. */
function workshop() {
  const works = [['fix', s.wreck], ['build', s.site]].filter(([, work]) => work);
  return works.length ? works.map(w => bench(...w)) : s.plans.length || s.game.stuff ? [bench('build')] : [];
}
function bench(kind, site) {
  const g = s.game, fix = kind === 'fix', ask = !s.rewards.some(r => r.kind === kind);
  const c = card([site ? (fix ? say('Under repair', 'กำลังซ่อม') : say('Under construction', 'กำลังสร้าง')) : say('Material', 'วัสดุ'), tip(say('Material to build or upgrade things for Mocha.', 'วัสดุสำหรับสร้างหรืออัพเกรดสิ่งของให้มอค'))],
    site ? el('div', { className: 'site' + (fix ? ' fix' : '') }, picture(site.id), el('div', {}, el('b', {}, ITEM[site.id].name, el('span', {}, `${site.done} / ${site.all}`)), bar(site.done / site.all, ITEM[site.id].name),
      el('small', {}, site.helpers.length ? say(`Helped so far: ${names(site.helpers)}`, `คนที่ช่วยแล้ว: ${names(site.helpers)}`) : say('Nobody has helped yet', 'ยังไม่มีใครมาช่วย')))) : null,
    material({ site, stuff: g.stuff, using: s.using }),
    site ? tools({ site, kind }, { craft: () => send('craft', kind), away: () => send('wear', site.id) }) : null,
    site && ask && s.twitch.name === 'live' ? row(button(say('Let viewers help: add the reward', 'ให้คนดูช่วยได้: เพิ่ม Reward'), () => send('add', [kind]))) : null,
    fake ? row(button('+3', () => send('help', 'stuff'), 'tiny', { 'data-key': 'help stuff ' + kind }), button(say('A viewer helps', 'คนดูมาช่วย'), () => send('help', kind), 'tiny', { 'data-key': 'help ' + kind })) : null);
  c.classList.add('work');
  return c;
}

/** Everything there is, with numbers: easy to say which one should go or change. Only while trying things out, or there would be no surprise left. */
function everyBoard() {
  const now = Object.fromEntries(s.leaders.map(b => [b.id, b]));
  return el('ul', { className: 'every' }, ...BOARDS.map((b, i) => el('li', {}, el('i', {}, i + 1), icon(b.icon),
    el('div', {}, el('b', {}, b.title), el('small', {}, now[b.id] ? [now[b.id].name, b.unit && units(now[b.id].n, b.unit)].filter(Boolean).join(' · ') : b.unit ? (b.unit.includes('#') ? b.unit.replace('#', '–') : '– ' + b.unit) : say('shows no number', 'ไม่โชว์ตัวเลข'))),
    button(say('Show', 'แสดง'), () => send('debug', 'board', b.id), 'tiny', { 'data-key': 'show ' + b.id }))));
}
function everyThing() {
  const g = s.game, { loot } = B, luck = x => (x < 1 ? Math.round(x * 100) + '%' : `+${x}`), part = x => Math.round(x * 100) + '%';
  const from = [[loot.quest, say('a quest', 'Quest')], [loot.allDone, say('all three quests', 'ครบสาม Quest')], [loot.bonus, say('a bonus quest', 'Quest โบนัส')], [loot.wish, say('a granted wish', 'ทำตามคำขอ')]].filter(([n]) => n).map(([n, what]) => `, ${what} ${luck(n)}`).join('');
  const line = (n, look, name, rare, text, act) => el('li', { className: rare === null ? '' : 'c' + rare }, el('i', {}, n), look, el('div', {}, el('b', {}, name), ...text.filter(Boolean).map(t => el('small', {}, t))), act);
  let n = 0;
  return el('ul', { className: 'every' },
    line('', icon('wood'), say('Material', 'วัสดุ'), null, [
      say(`From: ${part(B.stuffChance)} of the boxes, 1 to ${B.stuffMost}${from}. ${B.startLoot} at the start.`, `ได้จาก: กล่อง ${part(B.stuffChance)} ครั้งละ 1-${B.stuffMost} ชิ้น${from} เริ่มเกมมี ${B.startLoot}`),
      say(`Everything together takes ${Object.values(BUILD).reduce((a, b) => a + b, 0)}.`, `สร้างครบทุกอย่างใช้ ${Object.values(BUILD).reduce((a, b) => a + b, 0)}`)], null),
    line('', icon('salt'), say('Salt', 'เกลือ'), null, [
      say(`From: the other boxes. ${B.salt.map(x => `+${x.n} (${x.chance}%)`).join(', ')}.`, `ได้จาก: กล่องที่ไม่มีของ ${B.salt.map(x => `+${x.n} (${x.chance}%)`).join(', ')}`),
      say(`Items: ${part(B.itemChance)} of the boxes, ${B.shakeTimes} times as likely with ${B.shakeSalt} salt, within ${B.itemWithin} boxes at the latest.`, `ของ: ${part(B.itemChance)} ของกล่อง โรยเกลือ ${B.shakeSalt} ได้ ${B.shakeTimes} เท่า การันตีภายใน ${B.itemWithin} กล่อง`)], null),
    ...ALL.flatMap((i, at) => {
      const part = !!UPGRADES[i.slot], has = part || !!g.items[i.id], open = pieces(i.id) > (g.built[i.id] ?? 0), on = g.worn.includes(i.id), set = SETS.find(c => c.items.includes(i.id)), when = EVENTS.filter(e => e.up.includes(i.id)).map(e => e.name);
      const act = (text, ...what) => button(text, () => send(...what), 'tiny', { 'data-key': 'every ' + i.id });
      return [i.slot !== ALL[at - 1]?.slot && el('h3', {}, SLOTS[i.slot] ?? say('His bowls', 'ชามของมอค')), line(++n, picture(i.id), i.name, i.rare, [
        [RARE[i.rare], pieces(i.id) && say(`${pieces(i.id)} pieces to build`, `สร้าง ${pieces(i.id)} ชิ้น`), set && say(`collection ${set.name}`, `ชุด${set.name}`)].filter(Boolean).join(' · '),
        ...about(i.id), when.length > 0 && say(`Events: ${when.join(', ')}`, `อีเวนต์: ${when.join(', ')}`)],
        !has ? act(say('Get', 'เอา'), 'debug', 'item', i.id) : open ? act(say('Finish', 'สร้างเสร็จ'), 'debug', 'finish', i.id) : part ? el('small', {}, say('Done', 'เสร็จแล้ว')) : act(on ? say('Take off', 'เก็บ') : say('Use', 'ใช้'), 'wear', i.id))];
    }).filter(Boolean));
}

function results() {
  const things = got.filter(g => g.rare >= 0), sum = what => got.reduce((n, g) => n + (g[what] ?? 0), 0), salt = sum('salt'), stuff = sum('stuff');
  const more = (id, name, n) => n > 0 && el('li', { className: 'c0' }, icon(id), el('div', {}, el('b', {}, name)), el('b', {}, '+' + number(n)));
  return card(got.length > 1 ? say(`${got.length} boxes, ${things.length} ${things.length === 1 ? 'item' : 'items'}`, `เปิด ${got.length} กล่อง ได้ของ ${things.length} ชิ้น`) : say(`In the ${B.boxes[got[0].kind].name}`, `ใน${B.boxes[got[0].kind].name}มี`),
    el('ul', { className: 'got' }, ...things.sort((a, b) => b.rare - a.rare).map(g => {
      const i = ITEM[g.id], plan = s.plans.includes(g.id), on = plan ? s.site?.id === g.id : s.game.worn.includes(g.id), text = about(g.id, s.game.items);
      return el('li', { className: 'c' + i.rare }, picture(g.id), el('div', {}, el('b', {}, i.name), el('small', {}, RARE[i.rare], g.isNew ? (plan ? say(', a new plan', ' แบบแปลนใหม่') : say(', new', ' ของใหม่')) : say(', again', ' ซ้ำ'), ' ', ...gains(g))), button(plan ? (on ? say('Put down', 'วางแล้ว') : say('Put it down', 'วางเลย')) : on ? say('In use', 'ใช้อยู่') : say('Use it', 'ใช้เลย'), () => on || send('wear', g.id), 'tiny', { disabled: on }),
        text.length ? el('span', { className: 'pop', 'aria-hidden': 'true' }, ...text.map(t => el('span', {}, t))) : null);
    }), more('wood', say('Material', 'วัสดุ'), stuff), more('salt', say('Salt', 'เกลือ'), salt)), ...REWARDS.filter(r => got.some(g => g.isNew && g.id === r.gear) && !s.plans.includes(r.gear)).map(r => el('p', { className: 'unlock' }, icon(r.gear), el('span', {}, say('New reward: ', 'ปลดล็อก Reward: '), el('b', {}, r.title)))),
    ...got.filter(g => g.set).map(g => el('p', {}, extra('ticket'), say(` Collection complete: ${g.set}. You got a golden ticket!`, ` สะสมครบชุด: ${g.set} ได้ตั๋วทอง 1 ใบ!`))));
}

function form(r, m) {
  const num = (name, label, value, min = 0) => el('label', {}, label, el('input', { type: 'number', name, value, min, max: 604800, step: 1, required: true }));
  const f = el('form', { onsubmit: e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)), to = { title: d.title.trim(), cost: +d.cost, cooldown: +d.cooldown, stream: +d.stream, user: +d.user };
    const news = Object.fromEntries(Object.entries(to).filter(([k, v]) => v !== m[k]));
    document.activeElement.blur();
    unfolded = '';
    if (Object.keys(news).length) send('edit', r.id, news); else render(true);
  } },
    el('label', { className: 'long' }, say('Name on Twitch', 'ชื่อบน Twitch'), el('input', { name: 'title', value: m.title, maxLength: 45, required: true })),
    num('cost', say('Price in points', 'ราคา (Points)'), m.cost, 1), num('cooldown', say('Cooldown, seconds', 'Cooldown (วินาที)'), m.cooldown), num('stream', say('Most per stream', 'สูงสุดต่อสตรีม'), m.stream), num('user', say('Most per viewer', 'สูงสุดต่อคน'), m.user),
    row(el('button', { className: 'main' }, say('Save on Twitch', 'บันทึกบน Twitch')), tip(say('0 means no limit. If Twitch greys a reward out while you are offline, set these three to 0.', '0 คือไม่จำกัด ถ้า Twitch ทำให้ Reward เป็นสีเทาตอนออฟไลน์ ให้ตั้งสามช่องนี้เป็น 0'))));
  return f;
}

// ------------------------------------------------------------------ backup, reset, disconnect
function backup({ code: text, how }) {
  if (how === 'copy') { code = text; copy(text); return render(true); }
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: `mocha-level-${s.game.level}.txt` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function restorer() {
  const text = el('textarea', { rows: 3, placeholder: say('A backup: paste the text that starts with MOCHA1', 'วางข้อมูลสำรองที่ขึ้นต้นด้วย MOCHA1'), 'aria-label': say('Backup text', 'ข้อความสำรอง') });
  const file = el('input', { type: 'file', accept: '.txt,text/plain', 'aria-label': say('Backup file', 'ไฟล์สำรอง'), onchange: async () => { text.value = await file.files[0].text(); } });
  return [text, file, row(button(say('Bring it back', 'กู้คืน'), async () => { if (text.value.trim() && await ask(say('Bring back this backup?', 'กู้คืนข้อมูลสำรองนี้ไหม?'), say('It takes the place of the game you have now.', 'จะแทนที่เกมที่เล่นอยู่ตอนนี้'), say('Bring it back', 'กู้คืน'))) send('restore', text.value); }))];
}
async function reset() {
  const g = s.game, n = Object.keys(g.items).length;
  if (await ask(say('Reset all progress?', 'รีเซ็ตทั้งหมดไหม?'), [say(`Level ${g.level}, ${many(n, 'thing')} in the closet, ${many(g.bones, 'bone')} and all leaderboards go back to zero.`, `Level ${g.level} ของในตู้ ${n} ชิ้น กระดูก ${number(g.bones)} ชิ้น และอันดับทั้งหมดจะกลับไปเริ่มใหม่`), say('Your settings and your Twitch rewards stay as they are.', 'การตั้งค่าและ Reward บน Twitch ยังอยู่เหมือนเดิม')], say('Reset everything', 'รีเซ็ตเลย'), { no: say('Keep everything', 'เก็บไว้เหมือนเดิม'), danger: true })) { got = null; send('reset'); }
}
async function leave() {
  const d = $('ask');
  const end = remove => { d.close(); send('disconnect', remove); };
  d.replaceChildren(el('h2', {}, say('Disconnect Mocha?', 'ยกเลิกการเชื่อมต่อมอคค่าไหม?')), el('p', {}, say('Viewers who are still waiting get their points back. Rewards you made yourself stay as they are. Mocha keeps his level.', 'คนที่รออยู่จะได้แต้มคืน Reward ที่คุณสร้างเองไม่เปลี่ยน และมอคค่ายังอยู่ Level เดิม')),
    row(button(say('Stay connected', 'เชื่อมต่อไว้'), () => d.close()), button(say('Remove his rewards and disconnect', 'ลบ Reward ของมอคแล้วยกเลิก'), () => end(true), 'main'), button(say('Hide his rewards and disconnect', 'ซ่อน Reward ของมอคแล้วยกเลิก'), () => end(false))));
  d.onclose = null;
  d.showModal();
}

// ------------------------------------------------------------------ the little map in the settings
function change(part) {
  Object.assign(s.game.set, part);
  send('set', part);
  drawMaps();
}
/** One of his things follows the hand: here at once, in the game a moment later. */
const scene = () => ({ view: stage(s.game.set.floor, s.aspect), all: s.stand });
function move(kind, at) {
  const now = scene();
  s.stand = carry(now.view, now.all, kind, at);
  send('move', kind, at);
  drawMaps();
}
let places = new WeakMap();
/** The small one in the menu, or the play area next to it. */
const maps = () => [...view.querySelectorAll('[data-map]'), ...(s && placing && !inside && beside() ? [$('edit')] : [])];
function drawMaps() {
  $('edit').toggleAttribute('hidden', !maps().includes($('edit')));
  if (!inside) behind.show(yard, maps().includes($('edit')));
  for (const m of maps()) {
    if (!places.has(m)) places.set(m, new Place(m, { mark: () => send('mark'), change, move, put: () => send('put'), done: () => setTimeout(render) }));
    places.get(m).draw(s.game.set, s.aspect, s.stand);
  }
}

/** Another picture of the stream behind the play area, or none. */
async function backdrop(file) {
  if (!await behind.keep(file)) return toast({ note: say('That is not a picture.', 'ไฟล์นี้ไม่ใช่รูปภาพ'), bad: true });
  render(true);
}
document.addEventListener('paste', e => {
  const file = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith('image/'));
  if (!file || inside || !placing || !beside()) return;
  e.preventDefault();
  backdrop(file);
});

// ------------------------------------------------------------------ a box in the hand
// Two ways: drag it and let go, or click it and click again where it should fall. Over the play area the real box follows the hand,
// Mocha runs after it. Esc, a click in the menu or the same box again put it back.
const yard = inside ? parent.document.getElementById('play') : $('play');
const beside = () => (inside ? parent.document.body : document.body).classList.contains('beside');
let hand = null;                                      // { pay, where: [u, v] in the play area or null, ... }

function take(pay) {
  const ghost = extra(B.boxes[pay === 'ticket' ? B.boxes.length - 1 : 0].id, 'ghost');
  hand = { pay, ghost, where: null, last: 0, moved: Date.now(), still: setInterval(() => {
    if (Date.now() - hand.moved > 25e3) put(false);                                 // forgotten
    else if (hand.where) send('carry', pay, ...hand.where);
  }, 500) };
  document.body.append(ghost);
  view.querySelector('.box.' + pay)?.classList.add('held');
}

/** The pointer has moved, over this menu or over the play area. */
function hold(m) {
  let { clientX: x, clientY: y } = m;
  const menu = m.view === window;
  if (menu) hand.ghost.style.transform = `translate(${x}px, ${y}px)`;
  if (menu && inside) {
    const f = frameElement.getBoundingClientRect(), k = f.width / innerWidth;
    [x, y] = [f.left + x * k, f.top + y * k];
  }
  const r = yard.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height;
  const where = u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [u, v] : null;
  if (!where && hand.where) send('cancel');
  hand.ghost.hidden = !!where;
  yard.style.cursor = where ? 'none' : '';                                          // there the hand is in the picture, with the box
  hand.where = where;
  hand.moved = Date.now();
  if (where && hand.moved - hand.last > 30) { hand.last = hand.moved; send('carry', hand.pay, ...where); }
}

/** drop: let it fall here. Otherwise it goes back into the menu. */
function put(drop) {
  if (!hand) return;
  const { pay, ghost, where, still } = hand;
  hand = null;
  clearInterval(still);
  ghost.remove();
  yard.style.cursor = '';
  view.querySelector('.held')?.classList.remove('held');
  if (where && drop) { send('carry', pay, ...where); send('drop', pay); } else if (where) send('cancel');
}

function grab(pay, from, e) {
  from.dragged = false;
  if (e.button || from.disabled || hand) return;
  from.setPointerCapture(e.pointerId);
  from.onpointermove = m => {
    if (!from.dragged) {
      if (!beside() || Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
      from.dragged = dragging = true;
      take(pay);
    }
    if (hand) hold(m);
  };
  from.onpointerup = from.onpointercancel = up => {
    from.onpointermove = from.onpointerup = from.onpointercancel = null;
    if (!from.dragged) return;
    put(up.type === 'pointerup');
    dragging = false;
    setTimeout(() => { from.dragged = false; render(true); }, 60);
  };
}
yard.addEventListener('pointermove', m => { if (hand && !dragging) hold(m); });
yard.addEventListener('pointerdown', m => { if (hand && !dragging) { hold(m); put(!m.button); } });
document.addEventListener('pointermove', m => { if (hand && !dragging && !yard.contains(m.target)) hold(m); });
document.addEventListener('pointerdown', m => { if (hand && !yard.contains(m.target) && !m.target.closest('.box')) put(false); }, true);
for (const d of new Set([document, yard.ownerDocument])) d.addEventListener('keydown', k => {
  if (k.key === 'Escape') put(false);
  if (k.code === 'KeyC' && k.altKey && !k.ctrlKey && !k.metaKey && !k.repeat) {        // not Ctrl: AltGr is Ctrl + Alt
    k.preventDefault();
    debugging = !debugging;
    if (debugging) go('home');
    render(true);
    if (debugging) view.querySelector('.feels')?.closest('details')?.scrollIntoView({ block: 'nearest' });
  }
  const way = placing && (k.ctrlKey || k.metaKey) && !k.altKey && !k.target.matches?.('input:not([type=range]), textarea') && { KeyZ: k.shiftKey ? 1 : -1, KeyY: 1 }[k.code];        // the place of the key: with a Thai keyboard it is another letter
  if (way) { k.preventDefault(); send('step', way); }
});

// ------------------------------------------------------------------ the clicks of the buttons, not in the bar or a small dock (sound.js)
const loud = () => clicks.any && beside() ? s?.game.set.loud : 0;
let moved = -1e9;
document.addEventListener('pointermove', e => { if (e.timeStamp - moved > 1000 && loud()) { moved = e.timeStamp; clicks.wake(); } }, { passive: true });      // not pointerover: that also comes when the page changes under a still pointer
document.addEventListener('pointerdown', e => { if (e.button === 0 && typeOf(e.target) === 'box') clicks.play('box', loud()); }, true);       // it is in the hand at once
document.addEventListener('click', e => { const t = typeOf(e.target); if (t && (t !== 'box' || !e.detail)) clicks.play(t, loud()); }, true);

// ------------------------------------------------------------------ the play area next to a menu that stands alone
if (!inside) pickable(yard, { scene: () => s?.awake && !busy && !hand && !placing && { ...scene(), him }, lift: (...x) => { dragging = true; send('lift', ...x); }, rub: at => send('rub', at), move, put: () => { dragging = false; send('put'); }, outline: true,      // a click: what is being built, or how good a bowl is
  tap: foreman(yard, { get: () => s?.awake && !placing && { ...s, stuff: s.game.stuff, ...scene() }, craft: () => send('craft'), away: id => send('wear', id), place: id => send('wear', id) }) });
const roomy = matchMedia('(min-width: 800px) and (min-height: 200px)'), low = matchMedia('(max-height: 199px)');       // low: pinned at the top of OBS, it is only a bar (glance.js)
function watch() {
  if (inside) return;
  const wide = roomy.matches && !!s;
  if (placing && !wide && s?.obs) { placing = false; send('doneEditing'); }
  const flat = document.body.classList.toggle('low', low.matches) !== watch.low, turned = document.body.classList.toggle('beside', wide) !== watch.was;
  if (turned && watch.was) send('look', 0);            // no more pictures from now on
  [watch.low, watch.was] = [low.matches, wide];
  if (flat && low.matches) put(false);
  if (flat || turned) render(true);
  if (!wide) return;
  for (const id of ['info', 'over']) if (!$(id).src) $(id).src = `view.html?only=${id}${fake ? '&fake' : ''}`;
  yard.style.setProperty('--aspect', s.aspect);
  if (!document.hidden) send('look', Math.round(yard.clientWidth * devicePixelRatio));
}
for (const m of [roomy, low]) m.addEventListener('change', watch);
addEventListener('pagehide', () => {                                             // his big window was closed: no more pictures, and no lines left on the stream
  if (inside) return;
  if (placing) send('doneEditing');
  if (beside()) send('look', 0);
});
if (big) remember();
else {
  const boxes = e => e.target.closest('.to') && (openBig('boxes', show => channel.postMessage({ show })), true);
  $('low').onclick = boxes;
  $('low').onkeydown = e => { if (e.key === 'Enter') boxes(e); };
  $('low').ondblclick = e => { if (!e.target.closest('.to')) openBig(); };
}
$('low').title = big ? '' : say('Double-click: open the big window', 'ดับเบิลคลิก: เปิดหน้าต่างใหญ่');
let fits = '';
let him = null;                                       // where Mocha is in the picture
function live({ look, at, size: [w, h], him: dog }) {
  him = dog;
  const c = $('live'), now = [at.x, at.y, at.w, at.h, w, h, yard.clientWidth, look.width, look.height].join();
  if (now !== fits) {
    fits = now;
    Object.assign(c.style, { left: at.x * 100 + '%', top: at.y * 100 + '%', width: at.w * 100 + '%', height: at.h * 100 + '%' });
    [c.width, c.height] = [look.width, look.height];
    for (const id of ['info', 'over']) Object.assign($(id).style, { width: w + 'px', height: h + 'px', transform: `scale(${yard.clientWidth / w})` });
  }
  c.getContext('bitmaprenderer').transferFromImageBitmap(look);
}

// ------------------------------------------------------------------
$('face').append(extra('mocha'));
if (inside) { $('close').hidden = false; $('close').onclick = () => { placing = false; send('close'); render(true); }; }
if (thai) {
  document.title = 'แผงควบคุมมอคค่า';
  $('dog').textContent = 'มอคค่า';
  if (!s) $('status').textContent = 'กำลังหามอคค่า';
  $('close').setAttribute('aria-label', 'ปิดแผงควบคุม');
  $('tabs').setAttribute('aria-label', 'แผงควบคุมมอคค่า');
}
