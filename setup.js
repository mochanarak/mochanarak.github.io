// The setup guide: Mocha's page shows it the first time somebody opens it in a normal browser, and Settings in the panel opens it again.
// It looks like a video, but is made of real pictures of OBS and a pointer that moves over them. So it stays sharp and small,
// speaks both languages, and shows the real addresses of this page. Mocha himself does not run here: two of him would answer the same viewer.
import { say, speak, thai } from './lang.js';
import { $, button, el, row, svg } from './ui.js';

const KEY = 'mocha.setup';                                  // the step the streamer is at, or 'done': then Mocha's page no longer comes here
const fake = new URLSearchParams(location.search).has('fake');
const address = path => { const u = new URL(path, location.href); return u.origin + u.pathname + (fake ? '?fake' : ''); };
const MOCHA = address('./'), PANEL = address('panel.html'), L = say('en', 'th'), NAME = say('Mocha', 'มอคค่า'), CODE = say('MOCHA377', 'MOCHA247');
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

// ------------------------------------------------------------------ what happens
// Places are pixels of the OBS window in the picture (1166 x 753). at: the pointer goes there and clicks. look: what the camera shows (x, y, how near).
// on: the pictures that are visible after the click, after: when the mouse lets go. twice: a double click. type and paste: text for a field.
// drag: the pointer pulls his panel there. low: it makes the pinned panel low. win: his big window (big.js) opens, grow: and gets bigger.
const [W, H] = [1166, 753], ALL = [583, 376, 1];
const PLACE = { main: [0, 0], with: [0, 0], add: [62, 51], browser: [62, 51], props: [212, 61], menu: [118, 57], docks: [180, 175], panel: [352, 61], twitch: [313, 150], top: [0, 0], pinned: [0, 0], tall: [285, 58] };
const HOME = [60, 61], SMALL = [462, 632], MID = [830, 520], BIG = [1002, 652], TALL = [268, 85];      // his big window: where it is, SMALL: the panel as OBS opens it, MID and BIG: the big window. Pinned at the top: how high at first, and as a bar
const inPanel = (x, y) => [HOME[0] + 1 + x, HOME[1] + 31 + y], BAR = [620, 110], CLOSE = [HOME[0] + BIG[0] - 23, HOME[1] + 16];
const STEPS = [
  { name: say('Add Mocha', 'เพิ่มมอคค่า'), start: { on: ['main'] }, thaiObs: 'Sources = แหล่ง, Add a new Browser = เพิ่ม Browser ใหม่', beats: [
    { text: say('Find the Sources box at the bottom left. Press + below it.', 'หากล่อง Sources ทางซ้ายล่าง แล้วกด + ข้างใต้'), at: [17, 702], look: [300, 540, 1.7], on: ['main', 'add'] },
    { text: say('Choose Browser in the list.', 'เลือก Browser ในรายการ'), at: [129, 235], look: [420, 250, 1.45], on: ['main', 'browser'] },
    { text: say('Press Add a new Browser.', 'กด Add a new Browser'), at: [707, 167], look: [520, 260, 1.3], on: ['main', 'props'] },
  ], note: say('You have more than one scene? First choose the one you stream with, under Scenes.', 'มีหลาย Scene ให้เลือกอันที่ใช้สตรีมในกล่อง Scenes ก่อน') },
  { name: say('Tell OBS where he is', 'ใส่ที่อยู่ของมอคค่า'), start: { on: ['main', 'props'] }, thaiObs: 'OK = ตกลง', beats: [
    { text: say('URL: delete what is there and paste this address.', 'ช่อง URL ลบของเดิม แล้ววางที่อยู่นี้'), copy: MOCHA, at: [622, 417], paste: ['url', MOCHA], again: true, look: [573, 470, 1.6] },
    { text: say('Width: 1920', 'Width ใส่ 1920'), at: [600, 457], type: ['width', '1920'] },
    { text: say('Height: 1080', 'Height ใส่ 1080'), at: [600, 499], type: ['height', '1080'] },
    { text: say('Leave everything else as it is and press OK.', 'ช่องอื่นไม่ต้องแก้ กด OK'), at: [817, 643], look: [573, 440, 1.3], on: ['with'] },
    { text: say('Wait a few seconds. Mocha comes out at the bottom!', 'รอไม่กี่วินาที มอคค่าจะออกมาด้านล่าง!'), look: [717, 260, 1.7] },
  ] },
  { name: say('Add his control panel', 'เพิ่มแผงควบคุม'), start: { on: ['with'] }, thaiObs: 'Docks = ถาดงาน, Custom Browser Docks = ถาดงานเบราว์เซอร์แบบปรับแต่งเอง, Apply = นำไปใช้, Close = ปิด', beats: [
    { text: say('Open the Docks menu at the top.', 'กดเมนู Docks ด้านบน'), at: [143, 44], look: [350, 220, 1.7], on: ['with', 'menu'] },
    { text: say('Choose Custom Browser Docks.', 'เลือก Custom Browser Docks'), at: [216, 163], on: ['with', 'docks'] },
    { text: say('Dock Name: Mocha', 'Dock Name พิมพ์ มอคค่า'), at: [377, 305], type: ['name', NAME], look: [573, 370, 1.45] },
    { text: say('URL: paste this address.', 'ช่อง URL วางที่อยู่นี้'), copy: PANEL, at: [746, 305], paste: ['dock', PANEL] },
    { text: say('Press Apply. His panel opens.', 'กด Apply แผงควบคุมจะเปิดขึ้นมา'), at: [849, 530], look: ALL, on: ['with', 'docks', 'panel'] },
    { text: say('Press Close in the small window.', 'กด Close ในหน้าต่างเล็ก'), at: [921, 530], on: ['with', 'panel'] },
  ], note: say('Only you see this panel. Your viewers do not.', 'แผงนี้มีแค่คุณที่เห็น คนดูไม่เห็น') },
  { name: say('Pin the panel on top', 'ปักแผงไว้ด้านบน'), start: { on: ['with', 'panel'], place: [352, 108] }, beats: [
    { text: say('Hold the panel by its title and pull it to the top edge of the black picture, below the menu. When a space opens there, let go.', 'กดแถบชื่อของแผงค้างไว้ แล้วลากไปที่ขอบบนของจอดำ ใต้เมนู พอมีช่องเปิดให้ปล่อย'), at: [740, 123], drag: [448, 84], after: ['top', 'tall'] },
    { text: say('Pull the lower edge of the panel up until only a small bar is left. It shows just what matters.', 'ลากขอบล่างของแผงจอขึ้นให้เหลือแถบเล็กๆ จะโชว์แค่ข้อมูลสำคัญ'), at: [725, 327], low: [725, 145], after: ['top'] },
    { text: say('Double-click this bar and make the window any size you like. This is where you do things with Mocha.', 'ดับเบิลคลิกบนแถบนี้แล้วปรับขนาดตามใจชอบ หน้านี้เอาไว้กดทำนู่นทำนี่'), at: BAR, twice: true, on: ['top', 'panel'], win: true, grow: true },
    { text: say('Press X to close it and keep your screen tidy. Double-click the bar to open it again, in the same size.', 'กด X เพื่อปิด จะได้ไม่รก ดับเบิลคลิกบนแถบอีกครั้งเพื่อเปิด ขนาดเท่าเดิม'), at: CLOSE, on: ['top'] },
  ], note: say('Double-click in the bar, not on its title above. The bar came loose? Double-click its title to pin it again.', 'ดับเบิลคลิกตรงข้อมูลในแถบ ไม่ใช่ตรงชื่อด้านบน ถ้าแถบหลุดออกมา ดับเบิลคลิกที่ชื่อเพื่อปักกลับ') },
  { name: say('Connect Twitch', 'เชื่อมต่อ Twitch'), start: { on: ['top'], panel: 'connect' }, beats: [
    { text: say('Double-click the bar to open the big window.', 'ดับเบิลคลิกบนแถบ เพื่อเปิดหน้าต่างใหญ่'), at: BAR, twice: true, on: ['top', 'panel'], win: true },
    { text: say('Press Connect Twitch. Above it you can read what Mocha may and may not do.', 'กด เชื่อมต่อ Twitch ข้างบนมีบอกว่ามอคค่าทำอะไรได้และไม่ได้'), at: inPanel(...say([87, 601], [90, 603])), look: [330, 470, 1.45], up: true, panel: 'code' },
    { text: say('Press Copy link and paste it into the browser where you are logged in to Twitch, such as Edge or Chrome.', 'กด คัดลอกลิงก์ แล้ววางในเบราว์เซอร์ที่ล็อกอิน Twitch อยู่ เช่น Edge หรือ Chrome'), at: inPanel(...say([69, 432], [79, 449])), look: [480, 376, 1.12], on: ['top', 'panel', 'twitch'], twitch: 'activate' },
    { text: say('Check that the address starts with twitch.tv and the code is the same. Press Activate.', 'ดูว่าอยู่บน twitch.tv และรหัสตรงกัน แล้วกด Activate'), at: [583, 431], look: [583, 330, 1.5], twitch: 'authorize' },
    { text: say('Twitch only asks about Channel Points. Press Authorize.', 'Twitch จะถามแค่เรื่อง Channel Points กด Authorize'), at: [583, 431], on: ['pinned', 'panel'], panel: 'live' },
    { text: say('Back in OBS, the window says it is connected.', 'กลับมาที่ OBS หน้าต่างจะขึ้นว่าเชื่อมต่อแล้ว'), look: [330, 260, 1.45] },
  ], note: say('Mocha needs Channel Points. You do not have them yet? Open your Twitch Creator Dashboard > Monetization > Setup and finish step 1.', 'มอคค่าต้องใช้ Channel Points ถ้ายังไม่มี ไปที่ Twitch Creator Dashboard > Monetization > Setup แล้วทำขั้นที่ 1 ให้เสร็จ') },
  { name: say('Try a reward', 'ลอง Reward'), start: { on: ['pinned', 'panel'], win: true, panel: 'live' }, beats: [
    { text: say('Mocha has added his rewards to your channel by himself. Open the Rewards page to see them.', 'มอคค่าเพิ่ม Reward ลงช่องให้เองแล้ว กดหน้า Rewards เพื่อดู'), at: inPanel(...say([270, 77], [272, 84])), look: [420, 330, 1.35], panel: 'added' },
    { text: say('On the Rewards page, press Test next to Pet Mocha.', 'ในหน้า Rewards กด ทดสอบ ข้าง ลูบมอคค่า'), at: inPanel(...say([228, 242], [259, 262])), pet: true },
    { text: say('A hand pets him? Then everything works!', 'มีมือมาลูบมอคค่าไหม ถ้ามีก็ใช้ได้แล้ว!'), look: [750, 430, 1.75] },
    { text: say('Done? Close the window with X. The bar stays, and Mocha keeps playing on your stream.', 'เสร็จแล้วกด X ปิดหน้าต่างได้เลย แถบยังอยู่ และมอคค่ายังเล่นบนสตรีมต่อ'), at: CLOSE, look: [700, 200, 1.2], on: ['pinned'] },
  ], note: say('Your viewers can redeem his rewards now. Switch off what you do not want on the Rewards page. They show while Mocha runs, and hide when you close OBS.', 'คนดูแลก Reward ได้แล้ว อันไหนไม่อยากได้ปิดได้ในหน้า Rewards Reward จะเปิดตอนมอคค่าทำงาน และซ่อนตอนปิด OBS') },
];

// ------------------------------------------------------------------ the film: everything on screen follows from the step and the time
const GLIDE = 0.85, ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), mix = (a, b, k) => a + (b - a) * k;
for (const s of STEPS) {
  let t = 0;
  for (const b of s.beats) {
    b.from = t;
    b.act = (b.at ? GLIDE : 0) + 0.12;                                        // when the click works
    b.work = b.grow ? 3 : b.type ? 0.5 + b.type[1].length * 0.11 : b.paste ? 1.7 : b.drag || b.low ? 1.2 : b.twice ? 0.6 : b.pet ? 1 : 0;
    t += b.long = Math.max(b.act + b.work + 1.5, 1.4 + b.text.length / 15);   // long enough to read it
  }
  s.long = t + 1.2;
}

const world = $('world'), picture = n => el('img', { src: `setup/${n}.webp`, alt: '', draggable: false }), field = (id, x, y, w) => el('span', { className: 'field', 'data-field': id, css: { left: x + 'px', top: y + 'px', width: w + 'px' } });
const panels = Object.fromEntries(['connect', 'code', 'live', 'added'].map(n => [n, picture(`big${n}-${L}`)])), docked = Object.assign(picture(`connect-${L}`), { className: 'dock' }), pets = el('i', { css: { 'background-image': `url(setup/pet-${L}.webp)` } });
const sketch = { site: el('b', {}, 'twitch.tv/activate'), text: el('p'), code: el('div', { className: 'code' }, CODE), press: el('span', { className: 'press' }) };
const title = el('div', { className: 'bar' }, NAME), frame = el('div', { className: 'bar win' }, say('Mocha\'s panel', 'แผงควบคุมมอคค่า'), svg('svg', { viewBox: '0 0 138 31', 'aria-hidden': 'true' }, svg('path', { d: 'M18 15.5h10M64.5 10.5h9v9h-9zM110 10.5l10 10M120 10.5l-10 10' })));
const layer = Object.fromEntries(Object.entries({
  main: picture('main'), with: [picture('with'), thai ? null : el('img', { src: 'setup/card-en.webp', alt: '', className: 'card' })], add: picture('add'), browser: picture('browser'),
  props: [picture('props'), field('url', 137, 341, 545), field('width', 137, 381, 520), field('height', 137, 423, 520)], menu: picture('menu'),
  top: picture(`top-${L}`), pinned: picture(`pinned-${L}`), tall: picture(`tall-${L}`),
  docks: [picture('docks'), field('name', 13, 117, 366), field('dock', 382, 117, 366)],
  panel: [title, frame, docked, ...Object.values(panels), pets],
  twitch: [el('div', { className: 'site' }, sketch.site), sketch.text, sketch.code, sketch.press],
}).map(([n, kids]) => [n, el('div', { className: 'layer in-' + n, css: { left: PLACE[n][0] + 'px', top: PLACE[n][1] + 'px' } }, kids)]));
const ring = el('i', { id: 'ring' }), keys = el('span', { id: 'keys' });
const pointer = svg('svg', { id: 'pointer', viewBox: '0 0 24 24' }, svg('path', { d: 'M4 2l15 11.2-6.7.8 3.9 7.2-3 1.6-3.8-7.3L4 20.2z' }));
const gap = el('i', { id: 'gap', css: { left: PLACE.tall[0] + 'px', top: PLACE.tall[1] + 'px', width: '881px', height: TALL[0] + 'px' } });       // where the panel will go when the mouse lets go
layer.with.append(gap);
world.append(...Object.values(layer), ring, pointer, keys);
const fields = Object.fromEntries([...world.querySelectorAll('.field')].map(f => [f.dataset.field, f]));
const BEFORE = { url: 'https://obsproject.com/browser-source', width: '800', height: '600', name: '', dock: '' };

/** On the last page the film only repeats the end: Mocha gets petted. */
const begin = () => (step === STEPS.length ? STEPS.at(-1).beats[1].from : 0);
let step = 0, time = 0, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, shown = -1, last = 0;

function draw() {
  const s = STEPS[Math.min(step, STEPS.length - 1)], text = { ...BEFORE }, now = { panel: 'connect', twitch: 'activate', win: false, big: 1, pet: -1, low: 0, gap: false, ...s.start };
  let at = [760, 640], eye = ALL, hint = '', ripple = -1, held = '', i = 0;
  now.place ??= PLACE.panel;
  s.beats.forEach((b, n) => {
    const t = time - b.from;
    if (t < 0) return;
    i = n;
    const old = at, seen = eye, go = ease(t / GLIDE), done = t - b.act;
    if (b.at) at = [mix(old[0], b.at[0], go), mix(old[1], b.at[1], go)];
    if (b.look) eye = seen.map((v, k) => mix(v, b.look[k], ease(t / (GLIDE + 0.15))));
    held = '';
    if (done < 0) return;
    if (b.at) ripple = b.twice && done > 0.24 ? done - 0.24 : done;
    if (b.twice && done < 0.24) return;
    for (const k of ['on', 'panel', 'twitch', 'win']) if (b[k]) now[k] = b[k];
    if (b.type) { const [id, word] = b.type, n = Math.floor((done - 0.5) / 0.11) + 1; n > 0 ? text[id] = word.slice(0, n) : held = id; }
    if (b.paste) {
      const [id, word] = b.paste, all = b.again && done < 0.8;
      if (done > 0.2 && done < 1.7) hint = all ? 'Ctrl + A' : 'Ctrl + V';
      done > (b.again ? 1 : 0.6) ? text[id] = word : held = b.again && done > 0.2 ? id : '';
    }
    const pull = ease((done - 0.1) / 1);
    const to = b.drag ?? b.low;
    if (to) at = b.at.map((v, k) => mix(v, to[k], pull));
    if (b.drag) { now.place = s.start.place.map((v, k) => v + at[k] - b.at[k]); now.gap = pull > 0.75; }
    if (b.low) now.low = pull;
    if (b.after && done > b.work + 0.1) { now.on = b.after; now.gap = false; }
    if (b.win) now.big = b.grow ? ease((done - 1.8) / 1) : 1;
    if (b.grow) at = b.at.map((v, k) => mix(v, HOME[k] + MID[k] - 3, ease((done - 0.9) / 0.8)) + (BIG[k] - MID[k]) * now.big);
    if (b.pet) now.pet = done;
  });
  for (const [n, l] of Object.entries(layer)) l.hidden = !now.on.includes(n);
  const { win } = now, size = win ? MID.map((v, k) => mix(v, BIG[k], now.big)) : SMALL, spot = win ? HOME : now.place;
  for (const [n, p] of Object.entries(panels)) p.hidden = !win || n !== now.panel;
  docked.hidden = title.hidden = win;
  frame.hidden = !win;
  Object.assign(layer.panel.style, { left: spot[0] + 'px', top: spot[1] + 'px', width: size[0] + 'px', height: size[1] + 'px' });
  layer.tall.style.height = mix(...TALL, now.low) + 'px';
  gap.hidden = !now.gap;
  pets.hidden = now.pet < 0;
  pets.style.backgroundPositionX = -598 * Math.min(11, Math.floor(Math.max(0, now.pet) / 0.22)) + 'px';
  const asks = now.twitch === 'authorize';
  sketch.text.textContent = asks ? say('Mocha would like to manage your Channel Points rewards', 'มอคค่าขอจัดการ Reward ของ Channel Points') : say('Does this code match?', 'รหัสตรงกันไหม');
  sketch.code.hidden = asks;
  sketch.press.textContent = asks ? 'Authorize' : 'Activate';
  for (const [id, f] of Object.entries(fields)) { f.textContent = text[id]; f.classList.toggle('held', held === id); }
  const zoom = eye[2], fit = $('film').clientWidth / W, x = Math.min(0, Math.max(W * (1 - zoom), W / 2 - eye[0] * zoom)), y = Math.min(0, Math.max(H * (1 - zoom), H / 2 - eye[1] * zoom));
  world.style.transform = `scale(${fit}) translate(${x}px, ${y}px) scale(${zoom})`;
  const small = 1 / (zoom * Math.max(0.6, fit));                             // the pointer keeps its size when the camera goes near
  pointer.style.transform = `translate(${at[0]}px, ${at[1]}px) scale(${small})`;
  ring.style.transform = `translate(${at[0]}px, ${at[1]}px) scale(${small * (0.3 + Math.min(1, ripple / 0.45))})`;
  ring.style.opacity = ripple < 0 || ripple > 0.45 ? 0 : 1 - ripple / 0.45;
  keys.hidden = !hint;
  keys.textContent = hint;
  keys.style.transform = `translate(${at[0] + 22 * small}px, ${at[1] + 20 * small}px) scale(${small})`;
  $('time').value = Math.round(time / s.long * 1000);
  if (shown !== i) {
    shown = i;
    $('caption').textContent = s.beats[i].text;
    $('caption').classList.toggle('up', !!s.beats[i].up);                    // the button is at the bottom
    $('film').ariaLabel = s.beats[i].text;
    document.querySelectorAll('#todo li').forEach((l, n) => l.classList.toggle('now', n === i));
  }
}
function tick(t) {
  if (!playing) return;
  const s = STEPS[Math.min(step, STEPS.length - 1)];
  time += Math.min(0.1, (t - last) / 1000 || 0);
  last = t;
  if (time >= s.long) time = begin();
  draw();
  requestAnimationFrame(tick);
}
function run(on) {
  const was = playing && last;
  playing = on;
  $('play').replaceChildren(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z' })));
  $('play').ariaLabel = on ? say('Pause', 'หยุด') : say('Play', 'เล่น');
  if (on && !was) { last = performance.now(); requestAnimationFrame(tick); }
  if (!on) last = 0;
}
const seek = t => { time = t; draw(); };

// ------------------------------------------------------------------ what to do, next to the film
const remember = v => { try { localStorage.setItem(KEY, v); } catch { /* storage is switched off */ } };
async function copy(text, b) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = el('textarea', { value: text });
    document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  b.textContent = say('Copied', 'คัดลอกแล้ว');
  clearTimeout(b.end);
  b.end = setTimeout(() => { b.textContent = say('Copy', 'คัดลอก'); }, 2000);
}
function go(to, focus = true) {
  step = to; time = begin(); shown = -1;
  const over = step === STEPS.length, s = STEPS[step];
  remember(over ? 'done' : step);
  $('caption').hidden = over;
  $('steps').replaceChildren(el('ol', {}, STEPS.map((x, n) => el('li', { className: n < step ? 'did' : '' }, button(x.name, () => go(n), '', { 'aria-current': n === step ? 'step' : null })))));
  $('todo').replaceChildren(...(over ? [
    el('h2', {}, say('Mocha is ready!', 'มอคค่าพร้อมแล้ว!')),
    el('ul', {},
      el('li', {}, say('You can close this page now. OBS remembers everything: Mocha comes back each time you open OBS.', 'ปิดหน้านี้ได้เลย OBS จำทุกอย่างไว้ เปิด OBS เมื่อไหร่มอคค่าก็มา')),
      el('li', {}, say('Open Mocha only in OBS. If he also runs in a browser, both answer the same viewer.', 'เปิดมอคค่าใน OBS ที่เดียวพอ ถ้าเปิดในเบราว์เซอร์ด้วย จะตอบคนดูซ้ำกัน')),
      el('li', {}, say('Double-click the bar to open the big window. There you can drag boxes to him, move his things and open Settings. It remembers its size and place.', 'ดับเบิลคลิกบนแถบเพื่อเปิดหน้าต่างใหญ่ ลากกล่องให้มอค ย้ายของ และเปิดหน้าตั้งค่าได้ หน้าต่างจำขนาดและตำแหน่งไว้ให้')),
      local ? el('li', {}, say('Mocha runs from this computer right now. Start his server first, then OBS.', 'ตอนนี้มอคค่าทำงานจากคอมเครื่องนี้ ให้เปิด Server ของมอคก่อน แล้วค่อยเปิด OBS')) : null),
    row(button(say('Back', 'ย้อนกลับ'), () => go(step - 1))),
  ] : [
    el('h2', {}, `${step + 1}. ${s.name}`),
    el('ol', { className: 'do' }, s.beats.map(b => el('li', {},
      button(b.text, () => { seek(b.from + 0.01); run(true); }, 'say', { title: say('Show me', 'ดูตรงนี้') }),
      b.copy ? copyBox(b.copy) : null))),
    s.note ? el('p', { className: 'note' }, s.note) : null,
    thai && s.thaiObs ? el('p', { className: 'note' }, 'ถ้า OBS เป็นภาษาไทย: ' + s.thaiObs) : null,
    row(step ? button(say('Back', 'ย้อนกลับ'), () => go(step - 1)) : null, button(step === STEPS.length - 1 ? say('It works', 'ใช้ได้แล้ว') : say('Done, next', 'ทำแล้ว ไปต่อ'), () => go(step + 1), 'main')),
  ]).filter(Boolean));
  draw();
  if (focus) { $('todo').focus({ preventScroll: true }); run(true); }
}
function copyBox(text) {
  const box = el('input', { value: text, readOnly: true, 'aria-label': say('Address', 'ที่อยู่'), onfocus: () => box.select() }), b = button(say('Copy', 'คัดลอก'), () => copy(text, b), 'main');
  return el('div', { className: 'copy' }, box, b);
}

document.title = $('title').textContent = say('Put Mocha into OBS', 'ตั้งค่ามอคค่าใน OBS');
$('steps').ariaLabel = say('Steps', 'ขั้นตอน');
$('time').ariaLabel = say('Place in the film', 'ตำแหน่งในวิดีโอ');
$('time').oninput = e => { run(false); seek(e.target.value / 1000 * STEPS[Math.min(step, STEPS.length - 1)].long); };
$('play').onclick = () => run(!playing);
$('film').onclick = () => run(!playing);
$('lang').append(button(say('ไทย', 'English'), () => { speak(say('th', 'en')); location.reload(); }, '', { lang: say('th', 'en') }),
  button(say('Just try him in this browser', 'ลองเล่นในเบราว์เซอร์ก่อน'), () => { remember('done'); location.href = fake ? './?fake' : './?try'; }));
addEventListener('resize', draw);
let was = 0;
try { was = Math.min(STEPS.length - 1, parseInt(localStorage.getItem(KEY)) || 0); } catch { /* storage is switched off */ }
go(was, false);
run(playing);
