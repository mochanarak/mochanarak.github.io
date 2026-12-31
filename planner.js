// The planner: rate-up events for every streamer. It writes events.json in Mocha's public repository, and every Mocha looks at that file
// every five minutes (planning() in app.js). The key is never part of the game: it is typed in once and stays in this browser.
import EVENTS, { dayOf, eventAt, plan, stillOpen } from './events.js';
import ITEMS from './items.js';
import { say, thai } from './lang.js';
import { $, button, el, icon, picture, row } from './ui.js';

const fake = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('fake');
const OWNER = 'mochanarak', REPO = 'mochanarak.github.io', KEY = fake ? 'mocha.practice.github' : 'mocha.github';
const FILE = `${fake ? '/github' : 'https://api.github.com'}/repos/${OWNER}/${REPO}/contents/events.json`;
const NEW = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Mocha rate-up', description: 'Plans the rate-up events', target_name: OWNER, expires_in: 365, contents: 'write' });
const ME = { name: 'Mocha', email: 'mocha@example.invalid' };                          // or GitHub would write the real name and address into the public history
const KINDS = EVENTS.filter((e, i) => EVENTS.findIndex(x => x.id === e.id) === i), DAY = 864e5, view = $('view');

let key = '', list = null, busy = false, picking = false;
try { key = localStorage.getItem(KEY) ?? ''; } catch { /* storage is switched off: the key is asked for every time */ }
const today = () => dayOf(Date.now()), end = p => new Date(Date.parse(p.from) + p.days * DAY).toISOString().slice(0, 10);
const nice = day => new Date(day).toLocaleDateString(thai ? 'th-TH-u-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fresh = () => ({ id: KINDS[0].id, from: today(), days: 7, up: [...KINDS[0].up] });
let made = fresh();

const WRONG = {
  401: () => say('GitHub does not know this key, or it has run out. Make a new one.', 'GitHub ไม่รู้จักคีย์นี้ หรือคีย์หมดอายุแล้ว สร้างใหม่ได้เลย'),
  403: () => say(`This key may not change ${REPO}. Contents must be "Read and write".`, `คีย์นี้แก้ ${REPO} ไม่ได้ Contents ต้องเป็น Read and write`),
};
let hide;
function toast(note, bad) {
  Object.assign($('toast'), { hidden: false, textContent: note, className: bad ? 'bad' : '' });
  clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, bad ? 9000 : 6000);
}

async function github(method, body) {
  const r = await fetch(FILE + (body ? '' : '?ref=main'), { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
  if (r.ok || !body && r.status === 404) return r.ok ? r.json() : null;
  throw Object.assign(Error(r.status), { code: r.status });
}
async function read() {
  const file = await github('GET');
  let had;
  try { had = JSON.parse(atob(file.content.replace(/\s/g, ''))).events; } catch { /* no file yet, or somebody broke it: begin again */ }
  return { sha: file?.sha, events: plan(had).map(({ id, from, days, up }) => ({ id, from, days, up })) };
}
/** Always on top of what is online now: another window may have changed it. */
async function save(change) {
  for (let last = false; ; last = true) {
    const { sha, events } = await read(), now = change(events).filter(p => end(p) > today()).sort((a, b) => a.from < b.from ? -1 : 1);
    try {
      await github('PUT', { message: 'Rate-up events', content: btoa(JSON.stringify({ events: now }, null, 1)), sha, branch: 'main', author: ME, committer: ME });
      list = now;
      return;
    } catch (x) { if (last || ![409, 422].includes(x.code)) throw x; }
  }
}
async function work(what, done) {
  if (busy) return;
  busy = true; $('toast').hidden = true; draw();
  try { await what(); if (done) toast(done); return true; } catch (x) {
    toast(WRONG[x.code]?.() ?? (x.code === 404 ? WRONG[403]() : say('GitHub did not answer. Try again.', 'ติดต่อ GitHub ไม่ได้ ลองอีกครั้ง')), true);
    if (x.code === 401) forget();
  } finally { busy = false; draw(); }
}
function forget() { key = ''; list = null; try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ } draw(); }
const enter = () => work(async () => { list = (await read()).events; try { localStorage.setItem(KEY, key); } catch { /* only until the page is closed */ } });

const card = (title, ...kids) => el('section', { className: 'card' }, el('h2', {}, title), ...kids);
const label = (text, field) => el('label', {}, text, field);
const goods = up => el('ul', {}, ...up.map(id => { const i = ITEMS.find(x => x.id === id); return el('li', { className: 'c' + i.rare }, picture(id), el('span', {}, i.name)); }));

function login() {
  const field = el('input', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: 'github_pat_…' });
  return [card(say('Rate-up for everybody', 'Rate up ของทุกคน'),
    el('p', {}, say('The first time, this needs a key from GitHub.', 'ครั้งแรกต้องใส่คีย์จาก GitHub')),
    el('ol', {},
      el('li', {}, say('Open GitHub. Most of it is filled in.', 'เปิด GitHub ส่วนใหญ่กรอกไว้ให้แล้ว'), row(el('a', { className: 'button', href: NEW, target: '_blank', rel: 'noopener' }, say('Make a key', 'สร้างคีย์')))),
      el('li', {}, 'Repository access: ', el('b', {}, 'Only select repositories'), ' > ', el('b', {}, REPO)),
      el('li', {}, say('Click ', 'กด '), el('b', {}, 'Generate token'), say(', copy it and paste it here.', ' แล้วคัดลอกมาวางที่นี่'))),
    el('form', { onsubmit: e => { e.preventDefault(); key = field.value.trim(); if (key) enter(); } }, field, row(el('button', { type: 'submit', className: 'main', disabled: busy }, say('Use this key', 'ใช้คีย์นี้')))),
    el('p', { className: 'small' }, say('It stays in this browser. Never show it on stream.', 'คีย์เก็บไว้ในเบราว์เซอร์นี้เท่านั้น อย่าให้เห็นบนสตรีม')))];
}

function planner() {
  plan(list);
  const now = eventAt(Date.now()), kind = KINDS.find(e => e.id === made.id);
  const running = el('section', { className: 'card event' }, el('h2', {}, icon(now.icon), now.name, el('small', {}, stillOpen(now.until))), goods(now.up), el('p', { className: 'small' }, say('Next: ', 'ถัดไป: ') + now.next));
  const pick = id => { const has = made.up.includes(id); if (has ? made.up.length > 1 : made.up.length < 10) made.up = has ? made.up.filter(x => x !== id) : [...made.up, id]; draw(); };
  const start = el('input', { type: 'date', value: made.from, min: today(), required: true, onchange: () => { made.from = start.value; } });
  const days = el('input', { type: 'number', value: made.days, min: 1, max: 60, required: true, onchange: () => { made.days = +days.value; } });
  const form = el('form', { onsubmit: async e => {
    e.preventDefault();
    const one = { id: made.id, from: start.value, days: +days.value, up: made.up };
    if (await work(() => save(all => [...all.filter(p => p.from !== one.from), one]), say('Sent. Every Mocha changes in about 15 minutes at the latest.', 'ส่งแล้ว มอคค่าของทุกคนจะเปลี่ยนภายในประมาณ 15 นาที'))) { made = fresh(); draw(); }
  } },
    label('Event', el('select', { onchange: e => { made.id = e.target.value; made.up = [...KINDS.find(k => k.id === made.id).up]; draw(); } }, ...KINDS.map(k => el('option', { value: k.id, selected: k.id === made.id }, k.name)))),
    el('div', { className: 'two' }, label(say('Starts', 'เริ่ม'), start), label(say('Days', 'กี่วัน'), days)),
    el('div', { className: 'event' }, goods(made.up)),
    row(button(picking ? say('Close', 'ปิด') : say('Change items', 'เปลี่ยนของ'), () => { picking = !picking; draw(); }), String(made.up) !== String(kind.up) && button(say('Usual items', 'ของเดิม'), () => { made.up = [...kind.up]; draw(); })),
    picking && el('div', { className: 'picks' }, ...ITEMS.map(i => el('button', { type: 'button', className: 'c' + i.rare, title: i.name, 'aria-label': i.name, 'aria-pressed': String(made.up.includes(i.id)), onclick: () => pick(i.id) }, picture(i.id)))),
    row(el('button', { type: 'submit', className: 'main', disabled: busy }, busy ? say('Sending…', 'กำลังส่ง…') : say('Apply for everybody', 'ใช้กับทุกคน'))),
    el('p', { className: 'small' }, say('Days change at 5 AM Thai time. Starting today means right away.', 'วันเปลี่ยนตอนตี 5 เวลาไทย ถ้าเลือกวันนี้จะเริ่มทันที')));
  const plans = list.map(p => {
    const e = KINDS.find(k => k.id === p.id);
    return el('li', {}, icon(e.icon), el('div', {}, el('b', {}, e.name), el('small', {}, `${nice(p.from)} – ${nice(end(p))}`)), button(say('Delete', 'ลบ'), () => work(() => save(all => all.filter(x => x.from !== p.from)), say('Deleted for everybody.', 'ลบของทุกคนแล้ว')), 'tiny', { disabled: busy }));
  });
  return [running, card(say('New event', 'เพิ่ม Event'), form),
    card(say('Planned', 'ที่วางไว้'), plans.length ? el('ul', { className: 'plans' }, ...plans) : el('p', { className: 'small' }, say('Nothing. The events take turns by themselves.', 'ยังไม่มี Event จะวนไปเองตามปกติ'))),
    row(button(say('Remove the key from this browser', 'ลบคีย์ออกจากเบราว์เซอร์นี้'), forget, 'tiny'))];
}
function draw() { const top = view.scrollTop; view.replaceChildren(...(list ? planner() : login())); view.scrollTop = top; }

document.documentElement.lang = say('en', 'th');
draw();
if (key) enter();
