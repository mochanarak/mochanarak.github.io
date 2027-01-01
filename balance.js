// Every number that decides how the game feels. Change one, then run: node Tools/balance/simulate.mjs
import { say } from './lang.js';

export default {
  // Happiness (hearts). It only ever goes up.
  trickle: 1,                   // hearts a minute just for having Mocha on screen during a stream, so a quiet chat still moves forward
  napTrickle: 2,                // sweet dreams count double
  newFriend: 10,                // extra hearts the first time a viewer ever plays with him
  quiet: 30,                    // minutes without a viewer until the clock stops: no hearts for a PC that runs all night

  // Wishes: the reason to look at Mocha every few minutes.
  wishEvery: [3.5, 5.5],        // minutes until the next wish
  wishFor: 7,                   // minutes until he changes his mind and wishes for something else
  wishTimes: 3,                 // a granted wish is worth this many times the hearts

  // His belly: how full he is and how much he has drunk, both from 1 down to 0. Viewers only fill his bowls, he eats and drinks by himself. One reward is one portion.
  // Together that is about 24 rewards in a stream of 3 hours, a fifth of what a normal chat spends on him. A full bowl lasts about 45 minutes (food) or 30 (water).
  // His bowls get better when they are built up, see PARTS in items.js. At level 1, 2 and 3:
  bowl: [3, 5, 5],              // portions that fit in
  lasting: [1, 1.25, 1.25],     // a meal or a drink lasts so many times longer
  feederEvery: 45,              // level 3, food: minutes until the feeder adds a portion by itself, as much as one reward
  berry: 0.5,                   // level 3, water: how likely a blueberry falls in when a viewer fills it. The one who makes the bowl full always brings one
  berryHearts: 40,              // and what it is worth when he drinks it
  hungryAt: 0.25,               // so full or less: he goes to his bowl
  eatEvery: [13, 19],           // minutes from full to hungry
  drinkEvery: [8, 12],
  asleepNeeds: 0.5,             // asleep it takes twice as long
  tiredNeeds: 4,                // worn out he gets hungry and thirsty so many times faster, half tired half of that extra. A round of sport costs him about a tenth of a meal
  fills: { lick: 0.3, veg: 0.15 },      // a treat, as a part of a meal
  sadFor: 6,                    // minutes he waits at an empty bowl before he may lie down instead

  // His weight, in kilos. The heavier he is, the less a meal adds and the more sport helps: he finds his own balance, and never gets thin or ill.
  weight: {
    start: 6, least: 5, most: 16,
    meal: 0.10, treat: 0.18, lick: 0.04, veg: 0.01,
    hungry: 0.008,              // less every minute while he is hungry and his bowl is empty. What sport takes: burn in rewards.js
    round: [6, 13],             // in this range he gets rounder and rounder, see MochaShape.cs
  },
  gymItem: 1,                   // his first item is something for sport: it brings a new kind of reward along

  // Building. The big things come out of a box as a plan. The streamer puts one down, and it is built in two ways: with the material the streamer has, and by viewers,
  // who bring a piece for each redemption (its price: rewards.js, what each thing needs: items.js).
  // Material is rare, or viewers would have nothing left to build: one for all three quests of a day, and now and then one or two in a box. Never more than is still needed.
  loot: { quest: 0, bonus: 0, allDone: 1, wish: 0 },    // pieces: the part after the point is luck
  startLoot: 6,                 // so that the first thing can be started at once
  builtHearts: 2,               // hearts for a finished thing, for each piece of it
  // Now and then he breaks one of his things. It does nothing until it is repaired with a few pieces, the same way as building. Only one is broken at a time.
  breakFirst: 300,              // minutes of a stream with viewers until the first time. Only while something stands there that he could break
  breakEvery: [240, 480],       // and until the next time
  breakRest: 90,                // something was just built or repaired: at least so long nothing happens
  spare: 8,                     // material the streamer may keep for repairs when everything is built
  // What a finished thing does for him while it stands on his floor
  houseDreams: 1.5,             // dog house: sweet dreams count so many times more
  fireRest: 2,                  // campfire: he is fresh again so many times faster

  // Tired: 0 fresh, 1 done. After sport he pants for about 18 seconds (BreathTime in MochaBreath.cs), then he looks normal again, however tired he still is.
  tires: { ball: 0.2, gym: 0.45 },
  restFor: 5,                   // minutes from done to fresh
  tiredAt: 0.5,                 // from here on a ball game leaves him out of breath, too

  // Poop and naps. Nobody sends him to bed: he lies down when he is comfy, so not tired, and with enough in his belly.
  poopEvery: [9, 14],           // minutes
  poopAfterFood: [1.5, 3.5],    // minutes after a meal
  poopMax: 3,
  comfyAt: 0.45,                // so full at least, food and water
  restedAt: 0.25,               // so tired at most
  napAfter: [2, 4],             // quiet minutes until he lies down. Petting is quiet
  napFor: [6, 10],              // minutes until he wakes up by himself. Hunger and thirst wake him too

  // Levels. A level takes about this many minutes of whatever your chat normally does, so it fits 10 viewers and 1000.
  levelMinutes: level => Math.min(45, 2 + 3.2 * Math.sqrt(level - 1)),
  levelLeast: level => Math.min(120, 15 + 7 * level),      // but never fewer hearts than this
  levelBones: level => 4 + (level % 5 ? 0 : 6),
  levelTicket: level => level === 10 || level % 50 === 0,  // a golden ticket

  // Boxes (the gacha). Most are salty: nothing but salt, and sometimes material. Those are always cardboard. A box with an item turns into one of the three below.
  // Nobody can choose a better one; only a golden ticket, which cannot be bought, is always a Golden Box with an item.
  // Paid with bones and golden tickets only. Twitch does not allow gambling with Channel Points, so viewers can never buy one.
  boxPrice: 10,                 // bones
  itemChance: 0.06,             // something to keep
  itemWithin: 10,               // and at the latest in this many boxes. The very first box always has something
  stuffChance: 0.1,             // material instead, from one piece to so many
  stuffMost: 2,
  // Everything else is salt: how much, and how often in percent. The models are in Tools/blender/props.py
  salt: [{ id: 'SaltPinch', n: 1, chance: 60 }, { id: 'SaltBag', n: 2, chance: 30 }, { id: 'SaltSack', n: 5, chance: 10 }],
  shakeSalt: 10,                // so much salt over the next box, and something to keep in it is
  shakeTimes: 3,                // so many times as likely. It never buys anything
  // For a box with an item. chance: how often it is this box. odds: what is inside, common, rare, epic, legendary. All in percent, from the worst box to the best
  boxes: [
    { id: 'plain', name: say('Cardboard Box', 'กล่องธรรมดา'), chance: 75, odds: [75, 22, 2.7, 0.3] },
    { id: 'fancy', name: say('Fancy Box', 'กล่องสุดหรู'), chance: 20, odds: [0, 78, 19, 3] },
    { id: 'gold', name: say('Golden Box', 'กล่องทอง'), chance: 5, odds: [0, 0, 85, 15] },
  ],
  startBones: 20,
  epicWithin: 40,               // a Golden Box (epic or better) at the latest when this many boxes had nothing like it
  legendWithin: 150,
  eventShare: 0.5,              // rate-up event: this often it is one of its things that he does not have yet. Common, rare, epic and legendary stay as likely as ever
  double: [1, 2, 4, 10],        // bones for something he already has: common, rare, epic, legendary. That only happens when he has everything. There is no store, things only come out of boxes
  giftBones: [10, 3, 3, 6, 3, 3, 0],   // daily gift, a week of them. The 7th is a golden ticket. Missing a day loses nothing

  // Daily quests
  quests: 3,
  questBones: 2,
  questMinutes: 4,              // hearts for a quest: as much as this many minutes of normal play
  questAllBones: 4,             // when all three are done
  bonusBones: 1,                // then one small quest after another, as long as the stream lasts
  dayStarts: 5,                 // o'clock in Thailand, on every computer. Late night streams count as the same day
  dayZone: 7,                   // Thailand is 7 hours ahead of UTC, all year
};
