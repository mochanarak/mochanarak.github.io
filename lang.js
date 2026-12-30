// Thai or English. Both texts stand next to each other in the code: say('Hello', 'สวัสดี'). Lists have their Thai names in a table below them.
// The streamer chooses in the panel: Settings > Language. The page loads again after that, so a text never changes while it is on screen.
//
// How Mocha speaks Thai: friendly, short, like in the chat. No ค่ะ, no นะคะ. น้าบ only for a warm moment that is rare enough
// (a new level, all quests done, goodbye until tomorrow), never in buttons, warnings or anything that comes every minute.
// Words everybody knows stay English: Level, Quest, Channel Points, Epic, OBS. His own name is always มอคค่า, without spaces around it.
const KEY = 'mocha.lang';
let chosen = globalThis.mochaLang;                                     // for tests
try { chosen ??= localStorage.getItem(KEY); } catch { /* storage is switched off, or this is not a page */ }

export const thai = globalThis.document || chosen ? chosen !== 'en' : false;
export const say = (en, th) => (thai ? th : en);
/** Returns false when the browser does not keep it. */
export function speak(lang) { try { localStorage.setItem(KEY, lang); return localStorage.getItem(KEY) === lang; } catch { return false; } }

if (globalThis.document) document.documentElement.lang = say('en', 'th');
