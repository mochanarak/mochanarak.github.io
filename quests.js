// Daily quests. stat: what is counted. share: how much of a normal hour and a half of rewards this may ask for. least/most: limits.
// needs: a reward or a feature that has to be switched on.
import { thai } from './lang.js';

const QUESTS = [
  { id: 'pet',     text: n => `Pet Mocha ${n} times`,                       stat: 'pet',     share: 0.22, least: 3, most: 25, needs: 'pet' },
  { id: 'water',   text: n => `Fill his water bowl ${n} times`,             stat: 'water',   share: 0.14, least: 2, most: 8,  needs: 'water' },
  { id: 'feed',    text: n => `Fill his food bowl ${n} times`,              stat: 'feed',    share: 0.10, least: 2, most: 6,  needs: 'feed' },
  { id: 'veg',     text: n => `Bring Mocha his favourite veggies ${n} times`, stat: 'veg', share: 0.08, least: 2, most: 8,  needs: 'veg' },
  { id: 'lick',    text: n => `Give Mocha ${n} lick treats`,                stat: 'lick',    share: 0.08, least: 2, most: 8,  needs: 'lick' },
  { id: 'ball',    text: n => `Throw the ball ${n} times`,                  stat: 'ball',    share: 0.12, least: 2, most: 15, needs: 'ball' },
  { id: 'brush',   text: n => `Brush Mocha ${n} times`,                     stat: 'brush',   share: 0.08, least: 2, most: 10, needs: 'brush' },
  { id: 'clean',   text: n => `Clean up ${n} ${n > 1 ? 'messes' : 'mess'}`, stat: 'clean',   share: 0.10, least: 2, most: 6,  needs: 'clean' },
  { id: 'gym',     text: n => `Do sport with Mocha ${n} times`,             stat: 'gym',     share: 0.08, least: 2, most: 8,  needs: 'gym' },
  { id: 'wish',    text: n => `Grant ${n} wishes`,                          stat: 'wish',    share: 0.25, least: 3, most: 10, needs: 'wishes' },
  { id: 'kinds',   text: n => `Try ${n} different rewards`,                 stat: 'kinds',   share: 0.25, least: 4, most: 6 },
  { id: 'any',     text: n => `Play with Mocha ${n} times`,                 stat: 'any',     share: 0.70, least: 8, most: 80 },
  { id: 'friends', text: n => `${n} different viewers play`,                stat: 'friends', crowd: 0.8,  least: 3, most: 40 },
  { id: 'levels',  text: n => `Reach ${n} new levels`,                      stat: 'levels',  share: 0.15, least: 2, most: 4 },
];

const TH = {
  pet: 'ลูบมอคค่า # ครั้ง', water: 'เติมน้ำให้มอคค่า # ครั้ง', feed: 'เติมข้าวให้มอคค่า # ครั้ง', veg: 'ให้ผักโปรดมอคค่า # ครั้ง', lick: 'ป้อนขนมเลีย # ครั้ง', ball: 'ปาบอล # ครั้ง', brush: 'แปรงขนมอคค่า # ครั้ง',
  clean: 'เก็บอึ # ครั้ง', gym: 'พามอคค่าออกกำลังกาย # ครั้ง', wish: 'ทำตามคำขอ # ครั้ง', kinds: 'ลอง Reward # แบบ',
  any: 'เล่นกับมอคค่า # ครั้ง', friends: 'มีเพื่อนมาเล่น # คน', levels: 'อัป # Level',
};
export default QUESTS.map(q => (thai ? { ...q, text: n => TH[q.id].replace('#', n) } : q));
