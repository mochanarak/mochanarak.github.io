// Every reward Mocha knows. Viewers see title, prompt and cost on Twitch.
//   play: what he does. Small words are whole scenes (feed, ball ...), "Animation*times" plays an animation, "@360" turns him around.
//   hearts: happiness it gives. cooldown: seconds before anyone can redeem it again (Twitch shows it from 60 up).
//   when: only offered while it makes sense (bowl: while there is room in it, gear: when it is built, build: while the streamer has something standing there that is not finished, fix: while something is broken). wish: what it is called in his thought bubble.
//   gear: the thing it needs, from a box (items.js). burn: kilos he loses. tall: he goes up high, the picture needs the room.
// He sleeps, eats and drinks by himself: nobody can send him to bed or wake him up.
// The Thai texts are in the table at the end. A reward keeps working under both names, so the language can change at any time.
// Streamers can change price, cooldown and limits in Mocha's panel or on Twitch. Only the title has to stay the same:
// points spent on a renamed reward are given back.
import { ALL, BUILD, mending } from './items.js';
import { thai } from './lang.js';

/** One colour behind all of them, a mocha brown, so viewers see at a glance which rewards are his. A picture is nothing a game can set, only the streamer on Twitch. */
const BROWN = '#6F4327', WAS = { build: '#C98F5A', care: '#F2A65A', fun: '#F2A65A', gym: '#6FB7E9', ball: '#F2C14E', clean: '#7CC29A', veg: '#7CC29A' };        // the colours from before. What the streamer has chosen stays

const REWARDS = [
  // care: cheap, for everybody, all the time
  // petting never waits in line, see petting.js. That is why it has no cooldown. cooldownWas: what it used to be, a channel that still has it gets the new one. promptWas: the same for the text
  { id: 'pet',     group: 'care', title: 'Pet Mocha',              cost: 200,  hearts: 8,   cooldown: 0,   cooldownWas: 5, play: 'pet', wish: 'some petting', prompt: 'Head, back or bottom, all at the same time if you like. It never interrupts him, not even when he sleeps.',
    promptWas: ['หัว หลัง หรือก้น ลูบพร้อมกันกี่คนก็ได้ ไม่ขัดจังหวะน้องเลย หลับอยู่ก็ลูบได้'] },
  { id: 'water',   group: 'care', title: 'Give Mocha Water',       cost: 250,  hearts: 10,  cooldown: 10,  play: 'water',   prompt: 'Fills his bowl. He drinks whenever he is thirsty.', when: 'bowl',
    promptWas: ['เติมชามน้ำไว้ หิวน้ำเมื่อไหร่เดี๋ยวน้องเดินมาดื่มเอง'] },
  { id: 'feed',    group: 'care', title: 'Feed Mocha',             cost: 350,  hearts: 14,  cooldown: 10,  play: 'feed',    prompt: 'Fills his bowl. He eats whenever he is hungry. What goes in must come out.', when: 'bowl',
    promptWas: ['เติมชามข้าวไว้ หิวเมื่อไหร่เดี๋ยวน้องเดินมากินเอง กินแล้วเดี๋ยวก็ต้องออกมานะ'] },
  { id: 'veg',     group: 'care', title: 'Crunchy Veggies for Mocha', cost: 550, hearts: 32, cooldown: 30, play: 'veg',    wish: 'something crunchy', prompt: 'Lettuce, cabbage or cucumber: his favourites in the whole world. Crunch! And hardly any calories.' },
  { id: 'lick',    group: 'care', title: 'Lick Treat for Mocha',   cost: 600, hearts: 32,  cooldown: 30,  play: 'lick',    wish: 'a lick treat', prompt: 'Straight out of the tube. A little filling, too.',
    promptWas: ['His favourite in the whole world. A little filling, too.', 'ของโปรดอันดับหนึ่งของน้อง ฟินสุด ๆ แถมอิ่มขึ้นนิดนึงด้วย'] },
  { id: 'ball',    group: 'care', title: 'Throw a Ball for Mocha', cost: 400,  hearts: 16,  cooldown: 10,  play: 'ball',    wish: 'a ball game',  burn: 0.015, prompt: 'He runs, he catches, he brings it back. Usually. Good for his tummy, too.' },
  { id: 'clean',   group: 'care', title: 'Clean Up After Mocha',   cost: 150,  hearts: 15,  cooldown: 5,   play: 'clean',   prompt: 'Mocha left something on the floor. Somebody has to.', when: 'mess' },
  { id: 'brush',   group: 'care', title: 'Brush Mocha',            cost: 500, hearts: 20,  cooldown: 20,  play: 'brush',   wish: 'a good brush', prompt: 'So fluffy. So shiny.' },

  // fun: something to save up for
  { id: 'treat',   group: 'fun',  title: 'Fancy Steak for Mocha',  cost: 1250, hearts: 55,  cooldown: 60,  play: 'treat',   prompt: 'Medium rare, on a silver plate.' },

  // building: while one of the big things from his boxes stands there unfinished. Viewers bring a piece each, the streamer uses material for it instead
  { id: 'build',   group: 'build', title: 'Help Mocha Build',      cost: 2500, hearts: 105, cooldown: 0,   play: 'build',   when: 'build', prompt: 'Something big is going up on his floor. One piece each, all of you together.' },
  // and while he has broken one of his things. Cheap, so that it does not stay broken for long
  { id: 'fix',     group: 'build', title: 'Help Mocha Repair',     cost: 300,  hearts: 16,  cooldown: 0,   play: 'fix',     when: 'fix',   prompt: 'Oops, Mocha broke something. One piece each, all of you together.' },

  // sport: each one comes with a thing out of a box, built by viewers. Until then nobody sees it
  { id: 'hurdles', group: 'gym',  title: 'Hurdle Race for Mocha',  cost: 500, hearts: 22,  cooldown: 30,  play: 'gym:Hurdle',     gear: 'Hurdle',     when: 'gear', burn: 0.03, wish: 'a hurdle race',   prompt: 'Run, jump, run, jump. Every hurdle makes his tummy a little smaller.' },
  { id: 'rope',    group: 'gym',  title: 'Jump Rope with Mocha',   cost: 550, hearts: 24,  cooldown: 30,  play: 'gym:JumpRope',   gear: 'JumpRope',   when: 'gear', burn: 0.035, wish: 'to jump rope',    prompt: 'Hop, hop, hop, and the tummy goes along.' },
  { id: 'bounce',  group: 'gym',  title: 'Trampoline for Mocha',   cost: 650, hearts: 28,  cooldown: 30,  play: 'gym:Trampoline', gear: 'Trampoline', when: 'gear', burn: 0.035, tall: true, wish: 'the trampoline', prompt: 'Boing. Higher. Boing!' },
  { id: 'run',     group: 'gym',  title: 'Treadmill for Mocha',    cost: 700, hearts: 30,  cooldown: 30,  play: 'gym:Treadmill',  gear: 'Treadmill',  when: 'gear', burn: 0.045, wish: 'the treadmill',   prompt: 'He runs and runs and stays where he is.' },
  { id: 'swim',    group: 'gym',  title: 'Swimming with Mocha',    cost: 800, hearts: 36,  cooldown: 30,  play: 'gym:Pool',       gear: 'Pool',       when: 'gear', burn: 0.05, wish: 'a swim',          prompt: 'Doggy paddle, the original.' },
  { id: 'wheel',   group: 'gym',  title: 'Giant Wheel for Mocha',  cost: 1000, hearts: 46,  cooldown: 60,  play: 'gym:Wheel',      gear: 'Wheel',      when: 'gear', burn: 0.065, tall: true, wish: 'the giant wheel', prompt: 'Like a hamster, only much fluffier.' },
];

// wish comes after "Mocha อยาก".
const TH = {
  pet:     { title: 'ลูบมอคค่า', was: ['ลูบหัวมอคค่า'], wish: 'ให้ลูบตัว',   prompt: 'หัว หลัง หรือก้น ลูบพร้อมกันกี่คนก็ได้ ไม่ขัดจังหวะมอคเลย หลับอยู่ก็ลูบได้' },
  water:   { title: 'ให้น้ำมอคค่า',             prompt: 'เติมชามน้ำไว้ หิวน้ำเมื่อไหร่เดี๋ยวมอคเดินมาดื่มเอง' },
  feed:    { title: 'ให้ข้าวมอคค่า',            prompt: 'เติมชามข้าวไว้ หิวเมื่อไหร่เดี๋ยวมอคเดินมากินเอง กินแล้วเดี๋ยวก็ต้องออกมานะ' },
  veg:     { title: 'ป้อนผักโปรดให้มอคค่า',      wish: 'กินผักกรอบ ๆ', prompt: 'ผักกาดหอม กะหล่ำปลี หรือแตงกวา ของโปรดอันดับหนึ่งของมอค กรุบ ๆ แถมไม่อ้วน' },
  lick:    { title: 'ป้อนขนมเลียให้มอคค่า',     wish: 'กินขนมเลีย',  prompt: 'เลียเพลิน ๆ จากซอง แถมอิ่มขึ้นนิดนึงด้วย' },
  ball:    { title: 'ปาบอลให้มอคค่า',           wish: 'เล่นปาบอล',   prompt: 'วิ่งไปรับ คาบกลับมาคืน (เกือบทุกครั้งนะ) พุงยุบด้วย' },
  clean:   { title: 'เก็บอึให้มอคค่า',          prompt: 'มอคค่าทำเลอะไว้บนพื้น ใครก็ได้ช่วยเก็บที' },
  brush:   { title: 'แปรงขนให้มอคค่า',          wish: 'ให้แปรงขน',   prompt: 'ฟูสุด ๆ เงาสุด ๆ' },
  treat:   { title: 'เลี้ยงสเต๊กมอคค่า',        prompt: 'มีเดียมแรร์ เสิร์ฟบนจานเงิน' },
  build:   { title: 'ช่วยมอคค่าสร้างของ',       prompt: 'มีของชิ้นใหญ่กำลังสร้างอยู่ ช่วยกันคนละชิ้น เดี๋ยวก็เสร็จ' },
  fix:     { title: 'ช่วยมอคค่าซ่อมของ',        prompt: 'อุ๊ย มอคทำของพัง ช่วยกันซ่อมคนละชิ้น เดี๋ยวก็ใช้ได้แล้ว' },
  hurdles: { title: 'พามอคค่าวิ่งข้ามรั้ว',      wish: 'วิ่งข้ามรั้ว',   prompt: 'วิ่ง กระโดด วิ่ง กระโดด ข้ามไปกี่รั้ว พุงก็ยุบเท่านั้น' },
  rope:    { title: 'ชวนมอคค่ากระโดดเชือก',      wish: 'กระโดดเชือก',   prompt: 'ฮึบ ฮึบ ฮึบ พุงเด้งตามไปด้วย' },
  bounce:  { title: 'พามอคค่าเล่นแทรมโพลีน',    wish: 'เล่นแทรมโพลีน', prompt: 'ดึ๋ง สูงอีก ดึ๋ง!' },
  run:     { title: 'พามอคค่าขึ้นลู่วิ่ง',        wish: 'วิ่งบนลู่',      prompt: 'วิ่งเท่าไหร่ก็อยู่ที่เดิม' },
  swim:    { title: 'พามอคค่าว่ายน้ำ',           wish: 'ว่ายน้ำ',        prompt: 'ท่าลูกหมาตกน้ำ ต้นตำรับแท้ ๆ' },
  wheel:   { title: 'ให้มอคค่าวิ่งวงล้อยักษ์',    wish: 'วิ่งวงล้อยักษ์', prompt: 'เหมือนหนูแฮมสเตอร์ แต่ฟูกว่าเยอะ' },
};
/** names: how it is called in every language, prompts the same way. The last one is from when the Thai names had "Mocha" in them. */
const before = t => t.replace(/([ก-๛])มอคค่า/g, '$1 มอคค่า').replace(/มอคค่า([ก-๛])/g, 'มอคค่า $1').replace('มอคค่า', 'Mocha');
/** What he does after a reward, as a surprise: nobody can redeem these. Some end well: he is only grumpy or touched for a moment. */
export const REACTIONS = {
  sit: 'Sit*1', kiss: 'Lick*1', hop: 'Hop*3', eyes: 'PuppyEyes*1', wow: 'Wow*1', drool: 'Hungry*1', smirk: 'Smirk*1', smug: 'Smug*1', wiggle: 'TailWiggle*1', dance: 'Dance*3',
  shock: 'Shock*1', angry: 'Angry*1,TailWiggle*1', cry: 'Cry*1,TailWiggle*1',
};
/** Which ones fit after what. At least four each, because he never repeats one of his last three. Nothing after petting: that never interrupts him, his body shows how he likes it.
 *  wake: something has just woken him up. */
export const AFTER = {
  water: ['hop', 'kiss', 'sit', 'eyes', 'smirk'], feed: ['drool', 'hop', 'wow', 'sit', 'dance'],
  veg: ['dance', 'wow', 'hop', 'smug', 'kiss'], lick: ['drool', 'eyes', 'smug', 'wow', 'dance'], ball: ['smug', 'wow', 'eyes', 'dance', 'kiss', 'wiggle'], clean: ['smirk', 'shock', 'eyes', 'wow', 'hop'],
  wake: ['shock', 'angry', 'sit', 'hop', 'eyes'], brush: ['smug', 'wow', 'hop', 'dance', 'kiss'], treat: ['cry', 'dance', 'wow', 'hop', 'eyes'],
  build: ['wow', 'hop', 'wiggle', 'smirk', 'sit'], fix: ['kiss', 'hop', 'wiggle', 'eyes', 'sit'],
  hurdles: ['smug', 'wow', 'wiggle', 'dance'], rope: ['smug', 'wow', 'eyes', 'wiggle'], bounce: ['wow', 'shock', 'smug', 'wiggle'], run: ['smug', 'eyes', 'wow', 'wiggle'], swim: ['wow', 'smug', 'kiss', 'wiggle'], wheel: ['shock', 'wow', 'smug', 'wiggle'],
  eat: ['smug', 'wiggle', 'wow', 'hop'], drink: ['smug', 'sit', 'hop', 'eyes'],
};

/** Rewards that are not in the game any more, with every name they had. Where Mocha still finds one of his on a channel, he gives waiting points back and removes it. */
export const GONE = [
  ['wake', 'Wake Mocha Up', 'ปลุกมอคค่า'], ['nap', 'Mocha Nap Time', 'พามอคค่าเข้านอน'],
  ['zoomies', 'Mocha Zoomies', 'ปล่อยมอคค่าวิ่งซิ่ง'], ['dress', 'Dress Up Mocha', 'เปลี่ยนชุดให้มอคค่า'], ['party', 'Mocha Party!', 'จัดปาร์ตี้ให้มอคค่า!'],
  ['sit', 'Mocha, Sit!', 'มอคค่านั่ง!'],
  ['kiss', 'Mocha Kisses', 'ขอจุ๊บจากมอคค่า'],
  ['hop', 'Hop, Mocha!', 'มอคค่ากระโดด!'],
  ['eyes', 'Mocha Puppy Eyes', 'มอคค่าทำตาอ้อน'],
  ['shiny', 'Show Mocha Something Shiny', 'โชว์ของวิบวับให้มอคค่า'],
  ['snack', 'Show Mocha a Snack', 'โชว์ขนมให้มอคค่า'],
  ['secret', 'Tell Mocha a Secret', 'กระซิบความลับกับมอคค่า'],
  ['best', 'Call Mocha the Best Dog', 'ชมว่ามอคค่าเก่งที่สุด'],
  ['spook', 'Spook Mocha', 'แกล้งให้มอคค่าตกใจ'],
  ['steal', "Steal Mocha's Treat", 'ขโมยขนมมอคค่า'],
  ['movie', 'Play Mocha a Sad Movie', 'เปิดหนังเศร้าให้มอคค่า'],
].map(([id, en, th]) => ({ id, names: [en, th, before(th)] }));
/** The rewards for building and for repairs say what it is about, in both languages. Without the marks that keep a word on one line. */
const called = list => list.map(i => [i.id, i.names.map(n => n.replace(/[\u200b\u2060]/g, ''))]);
const BUILT = called(ALL.filter(i => BUILD[i.id])), FIXED = called(ALL.filter(i => mending(i.id)));
const TITLES = { build: Object.fromEntries(BUILT.map(([id, [en, th]]) => [id, ['Help Build the ' + en, 'ช่วยสร้าง' + th]])), fix: Object.fromEntries(FIXED.map(([id, [en, th]]) => [id, ['Help Repair the ' + en, 'ช่วยซ่อม' + th]])) };
/** What a reward should be called right now, when that changes with the game. */
export const titleNow = (kind, work) => (work && TITLES[kind]?.[work.id]?.[+thai]) ?? '';
const all = kind => Object.values(TITLES[kind] ?? {});
/** own: what it may be called in the language of now. names: in any. */
const ALL_OF_THEM = REWARDS.map(r => ({ ...r, usual: r.cost, ...(thai && TH[r.id]), color: BROWN, colorWas: WAS[r.id] ?? WAS[r.group], own: [thai ? TH[r.id].title : r.title, ...all(r.id).map(t => t[+thai])],
  names: [r.title, ...[TH[r.id].title, ...TH[r.id].was ?? []].flatMap(t => [t, before(t)]), ...all(r.id).flat()], prompts: [r.prompt, TH[r.id].prompt, before(TH[r.id].prompt)] }));
export default ALL_OF_THEM;

/** The prices for all streamers, from events.json: { at, cost: { feed: 350 ... } }. at: when they were applied. They become the prices of this list. Returns what is usable, or null. */
export function price(p) {
  const cost = Object.fromEntries(ALL_OF_THEM.map(r => [r.id, p?.cost?.[r.id]]).filter(([, n]) => Number.isInteger(n) && n >= 1 && n <= 1e6)), good = Number.isInteger(p?.at) && Object.keys(cost).length > 0;
  for (const r of ALL_OF_THEM) r.cost = good && cost[r.id] || r.usual;
  return good ? { at: p.at, cost } : null;
}
