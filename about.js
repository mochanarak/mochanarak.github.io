// What is special about a thing: what he does with it, what it gives, what it belongs to. For the panel, when the pointer is on it. Plain clothes and colours have nothing to tell.
// How many hearts something gives is never in here: that is for the viewers to guess.
import B from './balance.js';
import { ALL, SETS } from './items.js';
import { say } from './lang.js';
import REWARDS from './rewards.js';

const ITEM = Object.fromEntries(ALL.map(i => [i.id, i]));
const longer = Math.round((B.lasting[1] - 1) * 100);
const OWN = {
  FeedTray: say(`Holds ${B.bowl[1]} portions instead of ${B.bowl[0]}, and every meal keeps him full ${longer} % longer.`, `จุข้าวได้ ${B.bowl[1]} ส่วน จากเดิม ${B.bowl[0]} และอิ่มนานขึ้น ${longer}%`),
  Feeder: say(`Adds a portion by itself every ${B.feederEvery} minutes.`, `เติมข้าวให้เองทุก ${B.feederEvery} นาที`),
  WaterTray: say(`Holds ${B.bowl[1]} portions instead of ${B.bowl[0]}, and he stays fresh ${longer} % longer.`, `จุน้ำได้ ${B.bowl[1]} ส่วน จากเดิม ${B.bowl[0]} และอิ่มนานขึ้น ${longer}%`),
  BerryBush: say('When viewers fill his water, a blueberry may fall in. It makes his next drink extra happy.', 'ตอนคนดูเติมน้ำ บางทีมีบลูเบอร์รีหล่นลงชาม มอคดื่มครั้งต่อไปจะมีความสุขเป็นพิเศษ'),
  Scale: say('Shows his weight on stream. Mocha steps on it himself after sport.', 'โชว์น้ำหนักบนสตรีม มอคจะขึ้นไปชั่งเองหลังออกกำลังกาย'),
  House: say(`Bonus while it is out: his dreams are ${B.houseDreams} times sweeter.`, `โบนัสตอนวางไว้: ฝันหวานขึ้น ${B.houseDreams} เท่า`),
  Campfire: say(`Bonus while it is out: he gets his breath back ${B.fireRest} times faster.`, `โบนัสตอนวางไว้: หายเหนื่อยเร็วขึ้น ${B.fireRest} เท่า`),
  Bubbles: say('Bubbles rise up behind him wherever he walks.', 'เดินไปไหนก็มีฟองลอยตาม'), Hearts: say('Hearts rise up behind him wherever he walks.', 'เดินไปไหนก็มีหัวใจลอยตาม'),
  Petals: say('Petals fall wherever he walks.', 'เดินไปไหนก็มีกลีบซากุระร่วง'), Snow: say('Snow falls wherever he walks.', 'เดินไปไหนก็มีหิมะโปรย'), Stars: say('Stars twinkle behind him wherever he walks.', 'เดินไปไหนก็มีดาวระยิบ'),
};
const EACH = {
  ball: say('Mocha fetches it when viewers throw a ball. Of several balls, a random one.', 'ตอนคนดูปาบอล มอคจะคาบลูกนี้ ถ้ามีหลายลูกจะสุ่ม'),
  bowl: say('He eats out of it. Viewers fill it.', 'มอคกินข้าวจากชามนี้ คนดูช่วยเติม'),
  bed: say('He sleeps on it. Of several beds, a random one.', 'มอคจะมานอนบนนี้ ถ้ามีหลายที่จะสุ่ม'),
  decor: say('He comes by to have a look at it.', 'มอคจะแวะมานั่งดูเป็นพัก ๆ'),
};

/** items: what the streamer has found. A collection stays a secret until he has something from it. Returns lines, or none. */
export function about(id, items = {}) {
  const { slot } = ITEM[id], sport = REWARDS.find(r => r.gear === id), set = SETS.find(s => s.items.includes(id) && s.items.some(i => items[i]));
  return [
    sport && say(`Unlocks a reward for viewers: ${sport.title}`, `ปลดล็อก Reward ให้คนดู: ${sport.title}`),
    sport && say(`Burns about ${Math.round(sport.burn * 1000)} g each time, more when he is round.`, `ลดน้ำหนักครั้งละราว ${Math.round(sport.burn * 1000)} กรัม ยิ่งอ้วนยิ่งลดเยอะ`),
    OWN[id] ?? EACH[slot],
    set && say(`Collection ${set.name}: ${set.items.filter(i => items[i]).length} of ${set.items.length}. All of them give a golden ticket.`, `ชุด${set.name} ${set.items.filter(i => items[i]).length}/${set.items.length} ครบชุดได้ตั๋วทอง`),
  ].filter(Boolean);
}
