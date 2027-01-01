import { thai } from './lang.js';

// The silly leaderboards. Each shows one name. of(v) reads a number from a viewer, the biggest wins. stat: what is counted for it, see bump() in game.js.
// Without a unit the number is not shown: how many hearts something gives is for the viewers to guess.
const count = (id, icon, title, unit, stat = id) => ({ id, icon, title, unit, stat, of: v => v.s[stat] });
const BOARDS = [
  { id: 'hearts', icon: 'heart', title: "Mocha's Favourite Human", unit: '', stat: 'hearts', of: v => v.s.hearts },
  { id: 'today',  icon: 'star', title: 'Favourite of the Day', unit: '', of: (v, day) => (v.day === day ? v.today : 0) },
  count('pet', 'hand', 'Golden Hand', 'pats'),
  count('feed', 'food', 'Head Chef', 'meals'),
  count('water', 'drop', 'Water Bearer', 'drinks'),
  count('veg', 'lettuce', 'Greengrocer', 'veggies'),
  count('lick', 'treat', 'Treat Dealer', 'lick treats'),
  count('ball', 'ball', 'Strongest Arm', 'throws'),
  count('clean', 'broom', 'Chief Poop Officer', 'clean-ups'),
  count('wake', 'clock', 'Nap Ruiner', 'ruined naps'),
  count('brush', 'brush', 'Personal Hairdresser', 'brushes'),
  count('treat', 'steak', 'Steak Sponsor', 'steaks'),
  count('build', 'hammer', 'Master Builder', 'pieces'),
  count('gym', 'dumbbell', 'Personal Trainer', 'workouts'),
  count('hurdles', 'Hurdle', 'Hurdle Judge', 'races'),
  count('rope', 'JumpRope', 'Rope Swinger', 'rounds'),
  count('bounce', 'Trampoline', 'Bounce Buddy', 'bounces'),
  count('run', 'Treadmill', 'Treadmill Boss', 'runs'),
  count('swim', 'Pool', 'Lifeguard', 'swims'),
  count('wheel', 'Wheel', 'Wheel Spinner', 'spins'),
  count('burn', 'scale', 'Tummy Shrinker', 'grams lighter'),
  count('fed', 'scale', 'Tummy Builder', 'grams heavier'),
  count('wish', 'thought', 'Mind Reader', 'wishes granted'),
  count('quest', 'scroll', 'Quest Hero', 'quest steps'),
  count('days', 'calendar', 'Regular Guest', 'days'),
  count('points', 'coin', 'Big Spender', 'points spent'),
];

// # is the number. Many of these are inside jokes of the channel: the spelling is on purpose, never correct it.
const TH = {
  hearts: ['คนโปรดของมอคค่า', ''],
  today: ['คนโปรดประจำวัน', ''],
  pet: ['ราชาถูหวย', 'ลูบไป # ครั้ง'],
  feed: ['ขุนให้อ้วง', 'ให้ข้าว # มื้อ'],
  water: ['เติห์มน้าม', 'ให้น้ำ # ครั้ง'],
  veg: ['ของโปรดมอค', 'ให้ผัก # ครั้ง'],
  lick: ['แผล่บๆๆๆ', 'ป้อนไป # ซอง'],
  ball: ['แขนเหล็ก', 'ปาบอล # ครั้ง'],
  clean: ['หน่วยเก็บกู้ระโบด', 'เก็บ # ครั้ง'],
  wake: ['คนจาหลับจานอนนน', 'ปลุก # ครั้ง'],
  build: ['วิศวกรประจำช่อง', 'ช่วยสร้างกับซ่อม # ชิ้น'],
  gym: ['เทรนเนอร์ส่วนตัว', 'พาออกกำลัง # ครั้ง'],
  hurdles: ['ยังโดดไหวว', 'พาวิ่ง # รอบ'],
  rope: ['คนแกว่งเชือก', 'แกว่ง # รอบ'],
  bounce: ['หมูเด้ง', 'พาเด้ง # รอบ'],
  run: ['ม่ายไหวแล้ว', 'พาวิ่ง # รอบ'],
  swim: ['ไลฟ์การ์ดประจำสระ', 'พาว่ายน้ำ # รอบ'],
  wheel: ['หมูปั่นจักร', 'พาหมุน # รอบ'],
  burn: ['เกือบเห็นซิกแพค', 'ลดไป # กรัม'],
  fed: ['อาจจะแค่บวมน้ำ', 'เพิ่มไป # กรัม'],
  brush: ['ช่างทำขนส่วนตัว', 'แปรงขน # ครั้ง'],
  treat: ['กินหรู กินเหลา', 'เลี้ยง # จาน'],
  wish: ['นักอ่านใจ', 'ทำตามคำขอ # ครั้ง'],
  quest: ['ราชาปั่นเควส', 'ปั่นไป # ครั้ง'],
  days: ['ขาประจำ', 'มาแล้ว # วัน'],
  points: ['สุลต่าน', '# Points'],
};
/** The picture of each reward is the one of its board. */
export const ICON = { ...Object.fromEntries(BOARDS.map(b => [b.id, b.icon])), fix: 'hammer' };
export default BOARDS.map(b => (thai ? { ...b, title: TH[b.id][0], unit: TH[b.id][1] } : b));
