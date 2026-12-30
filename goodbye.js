// Stays behind when Mocha's page is gone. A page that is closed by force or crashes cannot tidy up after itself, so this does:
// it switches his rewards off and gives waiting viewers their points back. It never touches anything else.
// How it knows: the page holds a lock for as long as it lives. When this gets the lock, the page is gone.
import { Twitch } from './twitch.js';

addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));

const news = new Map();
addEventListener('message', e => e.waitUntil(watch(e.data)));

async function watch({ lock, clientId, at, token, me, forget }) {
  news.get(lock)?.abort();                            // the page is still there and sent something newer
  news.delete(lock);
  if (forget) return;                                 // another copy of the page plays now
  const wait = new AbortController();
  news.set(lock, wait);
  const end = setTimeout(() => wait.abort(), 270e3);  // browsers allow 5 minutes. The page calls again long before that
  await navigator.locks.request(lock, { signal: wait.signal }, async () => {
    news.delete(lock);
    const twitch = new Twitch({ clientId, at, store: { getItem: () => token } });
    twitch.refresh = async () => false;               // renewing would end the login the page saved
    twitch.me = me;
    await twitch.learn();
    await twitch.turnAll(false);
    for (const id of twitch.mine.keys()) await twitch.sweep(id);
  }).catch(() => {});
  clearTimeout(end);
}
