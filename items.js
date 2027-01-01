// Everything that can be in a present. The model or colour with the same id lives in Tools/blender/props.py (fur and trail: MochaCloset.cs, how a floor looks under him: MochaFloor.shader).
//   rare: 0 common, 1 rare, 2 epic, 3 legendary
import { say } from './lang.js';

export const RARE = ['Common', 'Rare', 'Epic', 'Legendary'];
export const SLOTS = {
  head: say('Hats', 'หมวก'), face: say('Faces', 'ใบหน้า'), neck: say('Neck', 'รอบคอ'), back: say('Back', 'บนหลัง'), fur: say('Fur colours', 'สีขน'), cut: say('Haircuts', 'ทรงขน'), trail: say('Trails', 'ลูกเล่นตามตัว'),
  ball: say('Balls', 'ลูกบอล'), bowl: say('Bowls', 'ชามข้าว'), bed: say('Beds', 'ที่นอน'), decor: say('Decorations', 'ของแต่งบ้าน'), gym: say('Sport', 'ออกกำลังกาย'), scale: say('Scales', 'ตาชั่ง'), floor: say('Floors', 'พื้น'),
};

// | a new line may start here, + never here: small cards should not break a word in two
const TH = {
  PartyHat: 'หมวกปาร์ตี้', Beanie: 'หมวก|ไหม+พรม', Bow: 'โบว์ชมพู', StrawHat: 'หมวกฟาง', Propeller: 'หมวกใบพัด', ChefHat: 'หมวกเชฟ', FlowerCrown: 'มงกุฎดอกไม้',
  Headphones: 'หูฟัง|สตรีม+เมอร์', SantaHat: 'หมวก|ซาน+ต้า', WitchHat: 'หมวกแม่มด', Halo: 'วงแหวนนางฟ้า', FrogHat: 'หมวก|น้อง+กบ', Crown: 'มงกุฎราชา',
  RedNose: 'จมูกแดง', Glasses: 'แว่น|เด็ก+เรียน', Shades: 'แว่นดำสุดเท่', HeartGlasses: 'แว่นหัวใจ', Monocle: 'แว่นตาเดียว',
  Bandana: 'ผ้าผูกคอแดง', BowTie: 'หูกระต่าย', Bell: 'กระดิ่ง|ห้อย+คอ', Scarf: 'ผ้าพันคอ', Lei: 'มาลัยดอกไม้', Medal: 'เหรียญเด็กดี',
  Backpack: 'เป้ใบจิ๋ว', BeeWings: 'ปีกผึ้งน้อย', Shell: 'กระดองเต่า', Cape: 'ผ้าคลุมฮีโร่', AngelWings: 'ปีกนางฟ้า',
  BeachBall: 'บอลชายหาด', Yarn: 'ก้อน|ไหม+พรม', Donut: 'โดนัทบีบได้', Duck: 'เป็ดยาง', Planet: 'ดาวจิ๋ว',
  BowlBlue: 'ชามสีฟ้า', BowlPink: 'ชามชมพู|ลาย+จุด', BowlRamen: 'ชามราเมน', BowlGold: 'ชามทอง',
  Cushion: 'เบาะนุ่ม', Box: 'กล่องลัง', DonutBed: 'เตียงโดนัท', Cloud: 'เตียง|ก้อน+เมฆ',
  Plant: 'กระถางต้นไม้', Sign: 'ป้ายเด็กดี', House: 'บ้าน|มอค', Campfire: 'กองไฟอุ่น',
  Hurdle: 'รั้วกระโดด', JumpRope: 'เชือกกระโดด', Trampoline: 'แทรม+โพลีน', Treadmill: 'ลู่วิ่ง', Pool: 'สระน้ำ|เป่าลม', Wheel: 'วงล้อยักษ์', Scale: 'ตาชั่ง|มอค',
  FeedTray: 'ชามข้าว|ใบ+ใหญ่', Feeder: 'เครื่องให้|อาหาร', WaterTray: 'ชามน้ำ|ใบ+ใหญ่', BerryBush: 'พุ่มบลู|เบอร์+รี',
  Cocoa: 'สีดาม', Vanilla: 'สีวานิลลา', Strawberry: 'สีสตรอว์|เบอร์รี', Matcha: 'สีมัทฉะ', Midnight: 'สีเที่ยงคืน', Golden: 'สีทอง', LionCut: 'ทรงสิงโต',
  Bubbles: 'ฟองสบู่', Hearts: 'หัวใจลอย', Petals: 'กลีบซากุระ', Snow: 'หิมะโปรย', Stars: 'ดาวระยิบ',
  FloorWood: 'พื้นไม้', FloorSand: 'ทรายชายหาด', FloorTiles: 'พื้นตาราง', FloorRug: 'พรมนุ่ม', FloorSnow: 'หิมะฟู', FloorLeaves: 'ใบไม้ร่วง', FloorFlowers: 'ทุ่งดอกไม้',
  FloorCake: 'เค้กสตรอว์|เบอร์รี', FloorPond: 'บึงดอกบัว', FloorLava: 'พื้นลาวา', FloorRainbow: 'ถนนสายรุ้ง', FloorDisco: 'ฟลอร์ดิสโก้', FloorGalaxy: 'กาแล็กซีจิ๋ว',
};
/** There is only room for one of these. Of everything else he can wear, use and have on his floor as much as the streamer likes. */
export const ONE = ['fur', 'cut', 'bowl', 'floor'];
/** These come out of a box as a plan, or make his bowls better. How many pieces each needs: one is one material of the streamer's, or one viewer who helps. */
export const BUILD = { Hurdle: 20, Scale: 20, House: 35, Trampoline: 38, Treadmill: 45, Campfire: 45, Pool: 60, FeedTray: 15, Feeder: 45, WaterTray: 15, BerryBush: 45, Wheel: 88 };
/** Until 2026-12-31 they needed so many times fewer. A game from before that keeps what is finished, and how far the rest is. */
export const GREW = 2.5;
export const pieces = id => BUILD[id] ?? 0;
/** What he can break: everything that stands on his floor except his bowls. And how many pieces a repair needs, a small part of what it took to build it. */
export const FRAGILE = ['bed', 'decor', 'gym', 'scale'];
export const mending = id => (FRAGILE.includes(ITEMS.find(i => i.id === id)?.slot) ? Math.max(2, Math.round(pieces(id) * 0.08)) : 0);

const make = (slot, rows) => rows.map(([id, name, rare]) => { const names = [name, TH[id].replace('|', '\u200b').replace('+', '\u2060')]; return { id, name: say(...names), names, slot, rare }; });
const ITEMS = [
  ...make('head', [
    ['PartyHat', 'Party Hat', 0], ['Beanie', 'Cosy Beanie', 0], ['Bow', 'Big Pink Bow', 0], ['StrawHat', 'Straw Hat', 0],
    ['Propeller', 'Propeller Cap', 1], ['ChefHat', 'Chef Hat', 1], ['FlowerCrown', 'Flower Crown', 1], ['Headphones', 'Streamer Headphones', 1], ['SantaHat', 'Santa Hat', 1],
    ['WitchHat', 'Witch Hat', 2], ['Halo', 'Angel Halo', 2], ['FrogHat', 'Froggy Hat', 2], ['Crown', 'Royal Crown', 3]]),
  ...make('face', [['RedNose', 'Red Nose', 0], ['Glasses', 'Smart Glasses', 0], ['Shades', 'Cool Shades', 1], ['HeartGlasses', 'Heart Glasses', 1], ['Monocle', 'Fancy Monocle', 2]]),
  ...make('neck', [['Bandana', 'Red Bandana', 0], ['BowTie', 'Bow Tie', 0], ['Bell', 'Bell Collar', 0], ['Scarf', 'Stripy Scarf', 1], ['Lei', 'Flower Garland', 1], ['Medal', 'Good Boy Medal', 2]]),
  ...make('back', [['Backpack', 'Little Backpack', 1], ['BeeWings', 'Bee Wings', 1], ['Shell', 'Turtle Shell', 2], ['Cape', 'Hero Cape', 2], ['AngelWings', 'Angel Wings', 3]]),
  ...make('ball', [['BeachBall', 'Beach Ball', 0], ['Yarn', 'Ball of Yarn', 0], ['Donut', 'Squeaky Donut', 1], ['Duck', 'Rubber Duck', 1], ['Planet', 'Tiny Planet', 3]]),
  ...make('bowl', [['BowlBlue', 'Blue Bowl', 0], ['BowlPink', 'Pink Polka Bowl', 0], ['BowlRamen', 'Ramen Bowl', 1], ['BowlGold', 'Golden Bowl', 2]]),
  ...make('bed', [['Cushion', 'Soft Cushion', 0], ['Box', 'Cardboard Box', 0], ['DonutBed', 'Donut Bed', 1], ['Cloud', 'Cloud Bed', 2]]),
  ...make('decor', [['Plant', 'Potted Plant', 0], ['Sign', 'Good Boy Sign', 0], ['House', 'Dog House', 1], ['Campfire', 'Cosy Campfire', 2]]),
  ...make('gym', [['Hurdle', 'Little Hurdle', 0], ['JumpRope', 'Jump Rope', 0], ['Trampoline', 'Trampoline', 1], ['Treadmill', 'Treadmill', 1], ['Pool', 'Paddling Pool', 2], ['Wheel', 'Giant Wheel', 3]]),        // each brings a reward along, see rewards.js
  ...make('scale', [['Scale', 'Doggy Scales', 0]]),                                  // shows his weight on the stream while he stands on it
  ...make('fur', [['Cocoa', 'Cocoa Fur', 0], ['Vanilla', 'Vanilla Fur', 0], ['Strawberry', 'Strawberry Fur', 1], ['Matcha', 'Matcha Fur', 1], ['Midnight', 'Midnight Fur', 2], ['Golden', 'Golden Fur', 3]]),
  ...make('cut', [['LionCut', 'Lion Cut', 1]]),
  ...make('trail', [['Bubbles', 'Bubble Trail', 0], ['Hearts', 'Heart Trail', 0], ['Petals', 'Cherry Petals', 1], ['Snow', 'Snowfall', 1], ['Stars', 'Star Trail', 2]]),
  ...make('floor', [
    ['FloorWood', 'Wooden Floor', 0], ['FloorSand', 'Beach Sand', 0], ['FloorTiles', 'Checkered Tiles', 0],
    ['FloorRug', 'Cosy Rug', 1], ['FloorSnow', 'Fresh Snow', 1], ['FloorLeaves', 'Autumn Leaves', 1], ['FloorFlowers', 'Flower Meadow', 1],
    ['FloorCake', 'Strawberry Cake', 2], ['FloorPond', 'Lily Pond', 2], ['FloorLava', 'The Floor Is Lava', 2],
    ['FloorRainbow', 'Rainbow Road', 3], ['FloorDisco', 'Disco Floor', 3], ['FloorGalaxy', 'Little Galaxy', 3]]),
];
export default ITEMS;

/** His two bowls are there from the start. These make them better, one after the other: viewers and the streamer build them like the big things, no box needed. */
export const PARTS = [
  ...make('feed', [['FeedTray', 'Big Food Bowl', 0], ['Feeder', 'Auto Feeder', 2]]),
  ...make('water', [['WaterTray', 'Big Water Bowl', 0], ['BerryBush', 'Blueberry Bush', 2]]),
];
export const UPGRADES = { feed: ['FeedTray', 'Feeder'], water: ['WaterTray', 'BerryBush'] };
/** Everything there is a picture of, in the order of items.webp. */
export const ALL = [...ITEMS, ...PARTS];

// Own all three and get a golden ticket, once.
export const SETS = [
  { id: 'angel',  name: say('Little Angel', 'นางฟ้าตัวน้อย'), items: ['Halo', 'AngelWings', 'Cloud'] },
  { id: 'royal',  name: say('Royal Highness', 'เจ้าชายน้อย'), items: ['Crown', 'Medal', 'BowlGold'] },
  { id: 'summer', name: say('Summer Holiday', 'เที่ยวหน้าร้อน'), items: ['StrawHat', 'Lei', 'BeachBall'] },
  { id: 'winter', name: say('Winter Wonder', 'หน้าหนาวแสนสุข'), items: ['SantaHat', 'Scarf', 'Snow'] },
  { id: 'garden', name: say('Garden Party', 'ปาร์ตี้ในสวน'), items: ['FlowerCrown', 'BeeWings', 'Plant'] },
  { id: 'hero',   name: say('Secret Hero', 'ฮีโร่ลับ'), items: ['Shades', 'Cape', 'Box'] },
  { id: 'camp',   name: say('Camping Trip', 'ไปแคมป์ปิ้ง'), items: ['Beanie', 'Backpack', 'Campfire'] },
  { id: 'space',  name: say('Lost in Space', 'หลงในอวกาศ'), items: ['FloorGalaxy', 'Planet', 'Stars'] },
  { id: 'pond',   name: say('Pond Life', 'ชีวิตริมบึง'), items: ['FloorPond', 'FrogHat', 'Duck'] },
  { id: 'bakery', name: say('Little Bakery', 'ร้านขนมจิ๋ว'), items: ['FloorCake', 'Donut', 'ChefHat'] },
  { id: 'party',  name: say('Party Animal', 'สายปาร์ตี้'), items: ['FloorDisco', 'PartyHat', 'Headphones'] },
  { id: 'sport',  name: say('Little Athlete', 'นักกีฬาตัวน้อย'), items: ['Treadmill', 'JumpRope', 'Trampoline'] },
];
