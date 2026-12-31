// Talks to Twitch and to nobody else. No server and no client secret.
// The streamer approves on twitch.tv with a short code (Device Code login), so no password ever comes near this page.
// The one permission Mocha asks for: see redemptions, look after the rewards he made himself, give points back.
import { say } from './lang.js';

export const MANAGE = 'channel:manage:redemptions';

const TWITCH = {
  id: 'https://id.twitch.tv/oauth2',
  api: 'https://api.twitch.tv/helix',
  socket: 'wss://eventsub.wss.twitch.tv/ws',
  trusts: url => /^wss:\/\/([a-z0-9-]+\.)*eventsub\.wss\.twitch\.tv(\/|\?|$)/.test(url),
};
const HOUR = 3600e3;
const LATE = 5 * 60e3;                                // redemptions missed for longer than this are refunded, not played
const REWARDS = '/channel_points/custom_rewards', REDEEMED = REWARDS + '/redemptions';
// Mocha switches his rewards off as "disabled and paused". One the streamer switched off is only "disabled", so Mocha can tell
// them apart and never switches the streamer's choice back on. Twitch remembers it, so it survives a crash or another computer.
export const ON = { is_enabled: true, is_paused: false }, OFF = { is_enabled: false, is_paused: false };
const ASLEEP = { is_enabled: false, is_paused: true };
const asleep = r => !r.is_enabled && r.is_paused;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');      // "mocha sit" is still "Mocha, Sit!". \p{M}: Thai vowels and tones
/** What the streamer can change about a reward. 0 means no limit. Twitch only accepts a limit together with its switch. */
export const terms = ({ title, cost, cooldown, stream, user }) => ({
  ...(title != null && { title }), ...(cost != null && { cost }),
  ...(cooldown != null && { is_global_cooldown_enabled: cooldown > 0, global_cooldown_seconds: cooldown || 1 }),
  ...(stream != null && { is_max_per_stream_enabled: stream > 0, max_per_stream: stream || 1 }),
  ...(user != null && { is_max_per_user_per_stream_enabled: user > 0, max_per_user_per_stream: user || 1 }),
});
/** The other way round. */
export const termsOf = r => {
  const c = r.global_cooldown_setting, s = r.max_per_stream_setting, u = r.max_per_user_per_stream_setting;
  return { title: r.title, cost: r.cost, cooldown: c?.is_enabled ? c.global_cooldown_seconds : 0, stream: s?.is_enabled ? s.max_per_stream : 0, user: u?.is_enabled ? u.max_per_user_per_stream : 0 };
};

export class Twitch {
  /** list: Mocha's rewards, gone: the ones he used to have (rewards.js).  onState({name, ...}): off | code | connecting | live | problem.
   *  onRedeem({redemption, reward, kind, id, name, cost, self}): false gives the points back.  onRewards(): something about his rewards is new.
   *  available(kind): should viewers see this reward at the moment?  titleNow(kind): what it should be called at the moment, '' if that never changes.
   *  prices: {at, cost} for all streamers, see price() in rewards.js.  onPrices(): this channel has them now.
   *  onAir(yes): the stream has begun or ended. Everybody may know that, it needs no permission. */
  constructor({ clientId, list = [], gone = [], onState, onRedeem, onRewards = () => {}, available = () => true, titleNow = () => '', onAir = () => {}, prices = null, onPrices = () => {}, store = globalThis.localStorage, at = TWITCH, key = 'mocha.twitch', second = 1000 }) {
    Object.assign(this, { clientId, list, gone, onState, onRedeem, onRewards, available, titleNow, onAir, prices, onPrices, store, at, key, second });
    this.mine = new Map();                            // rewards Mocha made: id -> what Twitch says about it
    this.kinds = this.read(key + '.rewards') ?? {};   // id on Twitch -> id in rewards.js, so the streamer can rename them
    this.awake = null;                                // null: still loading. true: the game runs, rewards on. false: rewards off
    this.turning = this.pricing = Promise.resolve();
    this.seen = new Set();
    this.live = false;                                // is the stream on?
    this.taken = new Set();                           // titles that Twitch did not take, because the streamer has a reward with that name
    this.run = 0;                                     // goes up on every login or logout, so old loops know to stop
    this.tries = 0;
  }

  // ---------------------------------------------------------------- login
  read(key) { try { return JSON.parse(this.store.getItem(key)); } catch { return null; } }
  get token() { return this.read(this.key); }
  set token(t) { t ? this.store.setItem(this.key, JSON.stringify(t)) : this.store.removeItem(this.key); }

  async start() {
    if (!this.token) return this.onState({ name: 'off' });
    if (!this.token.scope?.includes(MANAGE)) return this.logout();        // a login from before Mocha looked after his rewards
    await this.goLive(++this.run);
  }

  async login() {
    const run = ++this.run;
    try {
      const d = await this.form('/device', { scopes: MANAGE });
      if (run !== this.run) return;
      if (!d.ok) return this.problem(d.body.message === 'invalid client' ? 'client' : 'twitch');
      const { device_code, user_code, verification_uri, expires_in, interval } = d.body;
      this.onState({ name: 'code', code: user_code, url: verification_uri });
      const end = Date.now() + expires_in * this.second;
      while (Date.now() < end) {
        await sleep((interval || 5) * this.second);
        if (run !== this.run) return;
        const t = await this.form('/token', { scopes: MANAGE, device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }).catch(() => null);
        if (run !== this.run) return;
        if (t?.ok) {
          this.token = this.pack(t.body);
          return this.goLive(run);
        }
        if (t && t.body.message !== 'authorization_pending' && t.status < 500) break;
      }
      this.problem('expired');
    } catch { if (run === this.run) this.problem('offline'); }
  }

  refused = new Set();

  /** Stops waiting for a code. Goes back to the working connection if there was one. */
  cancel() { this.run++; this.close(); return this.start(); }

  /** Switches Mocha's rewards off, gives back every point still waiting, then ends the login. Can delete his rewards too. */
  async logout({ removeRewards = false } = {}) {
    const t = this.token;
    this.run++;
    this.close();
    if (t) try {
      await this.turnAll(false);
      for (const id of [...this.mine.keys()]) {
        await this.sweep(id);                         // first: Twitch keeps the points of whatever waits on a deleted reward
        if (removeRewards) await this.api('DELETE', REWARDS, { id });
      }
      if (removeRewards) this.remember([]);
    } catch (e) { if (removeRewards) throw e; }
    this.token = null;
    this.mine.clear();
    this.air(false);
    this.onRewards();
    if (t) await this.form('/revoke', { token: t.access }).catch(() => {});
    this.onState({ name: 'off' });
  }

  pack(b) { return { access: b.access_token, refresh: b.refresh_token, scope: b.scope }; }

  async form(path, fields) {
    const r = await fetch(this.at.id + path, { method: 'POST', body: new URLSearchParams({ client_id: this.clientId, ...fields }) });
    return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
  }

  /** Refresh tokens work once. The lock stops two OBS scenes from spending the same one. Returns false if Twitch said no. */
  async refresh(spent) {
    const work = async () => {
      const t = this.token;
      if (!t) return false;
      if (t.access !== spent) return true;            // another copy of Mocha already did it
      const r = await this.form('/token', { grant_type: 'refresh_token', refresh_token: t.refresh });
      if (r.ok) this.token = this.pack({ scope: t.scope, ...r.body });
      else if (r.status >= 500) throw new Error('twitch is down');
      return r.ok;
    };
    if (globalThis.navigator?.locks) return navigator.locks.request(this.key, work);
    return this.busy ??= work().finally(() => { this.busy = null; });
  }

  /** Twitch requires this check at start and every hour. */
  async validate() {
    for (let i = 0; i < 2; i++) {
      const t = this.token;
      if (!t) return null;
      const r = await fetch(this.at.id + '/validate', { headers: { Authorization: 'OAuth ' + t.access } });
      if (r.ok) {
        const me = await r.json();
        if (me.expires_in < 5400) await this.refresh(t.access).catch(() => {});      // never old when the page closes: no time to refresh then
        return me;
      }
      if (r.status !== 401) throw new Error('twitch is down');
      if (!await this.refresh(t.access)) return null;
    }
    return null;
  }

  async api(method, path, query = {}, body) {
    const q = new URLSearchParams({ broadcaster_id: this.me.user_id });
    for (const [k, v] of Object.entries(query)) for (const x of [v].flat()) q.append(k, x);
    for (let i = 0; ; i++) {
      const t = this.token;
      if (!t) return { ok: false, status: 401, body: {} };
      const r = await fetch(`${this.at.api}${path}?${q}`, {
        method, body: body && JSON.stringify(body), keepalive: method === 'PATCH',      // still sent when the page is closing
        headers: { Authorization: 'Bearer ' + t.access, 'Client-Id': this.clientId, ...(body && { 'Content-Type': 'application/json' }) },
      });
      if (r.status === 401 && !i && await this.refresh(t.access)) continue;
      return { ok: r.ok, status: r.status, body: r.status === 204 ? {} : await r.json().catch(() => ({})) };
    }
  }

  // ---------------------------------------------------------------- live events
  async goLive(run) {
    this.onState({ name: 'connecting' });
    let me;
    try { me = await this.validate(); } catch { return this.retry(run); }
    if (run !== this.run) return;
    if (!me) { this.token = null; return this.problem('login'); }
    this.me = me;
    clearInterval(this.hourly);
    this.hourly = setInterval(async () => {
      try { if (!await this.validate() && run === this.run) { this.close(); this.token = null; this.problem('login'); } } catch { /* offline: the socket notices */ }
    }, HOUR);
    this.open(run, this.at.socket);
  }

  open(run, url, old) {
    const ws = new WebSocket(url);
    if (!old) this.ws = ws;
    let alive, wait = 15;
    const listen = () => { clearTimeout(alive); alive = setTimeout(lost, wait * this.second); };
    const lost = () => {
      clearTimeout(alive);
      ws.onmessage = ws.onclose = null;
      ws.close();
      if (this.ws === ws || old && this.ws === old) { this.ws = null; old?.close(); this.retry(run); }
    };
    ws.onclose = lost;
    ws.onmessage = async e => {
      if (run !== this.run) return ws.close();
      listen();
      const { metadata: m, payload: p } = JSON.parse(e.data);
      if (m.message_type === 'session_welcome') {
        wait = (p.session.keepalive_timeout_seconds || 10) + 5;
        listen();
        if (old) { this.ws = ws; old.onclose = null; old.close(); return; }       // moved house, subscriptions came along
        let why;
        try {
          for (const type of ['_redemption.add', '.update']) {
            const r = await this.api('POST', '/eventsub/subscriptions', {}, {
              type: 'channel.channel_points_custom_reward' + type, version: '1',
              condition: { broadcaster_user_id: this.me.user_id }, transport: { method: 'websocket', session_id: p.session.id },
            });
            if (!r.ok) { why = r.status === 401 ? 'login' : r.status === 429 || r.status >= 500 ? 'busy' : 'points'; break; }
          }
          if (!why) await this.learn();
        } catch (e) { why = e.message === 'points' ? 'points' : 'busy'; }
        if (run !== this.run) return;
        if (why === 'busy') return lost();
        if (why) { this.close(); return this.problem(why); }
        this.tries = 0;
        this.onState({ name: 'live', channel: this.me.login });
        if (this.awake !== null) this.setAwake(this.awake);
        this.catchUp(run).catch(() => {});
        for (const type of ['online', 'offline']) this.api('POST', '/eventsub/subscriptions', {}, { type: 'stream.' + type, version: '1', condition: { broadcaster_user_id: this.me.user_id }, transport: { method: 'websocket', session_id: p.session.id } }).catch(() => {});
        clearInterval(this.looking);
        this.looking = setInterval(() => this.look(run), 60 * this.second);
        this.look(run);
      } else if (m.message_type === 'notification') {
        const v = p.event, air = /^stream\.(on|off)line$/.exec(m.subscription_type ?? p.subscription?.type);
        if (air) { this.toldAt = Date.now(); this.air(air[1] === 'on'); }
        else if (v.reward) this.redeem(v);
        else this.changed(v);
      } else if (m.message_type === 'session_reconnect') {
        if (this.at.trusts(p.session.reconnect_url)) this.open(run, p.session.reconnect_url, ws);
      } else if (m.message_type === 'revocation') {
        this.close();
        this.token = null;
        this.problem('login');
      }
    };
    listen();
  }

  /** Is the stream on right now? Twitch says when that changes. But the game may start in the middle of a stream, and for a few minutes this list is behind the news. */
  async look(run) {
    const r = await this.api('GET', '/streams', { user_id: this.me.user_id }).catch(() => ({}));
    if (run === this.run && r.ok && !(Date.now() - this.toldAt < 300 * this.second)) this.air(r.body.data.length > 0);
  }
  air(on) { if (on !== this.live) this.onAir(this.live = on); }

  redeem(v) {
    const r = { redemption: v.id, reward: v.reward.id, kind: this.kindOf(v.reward), id: v.user_id, name: v.user_name, cost: v.reward.cost, self: v.user_id === this.me.user_id };
    if (!this.mine.has(r.reward) || this.seen.has(r.redemption)) return;           // not Mocha's, or Twitch sent it twice
    this.seen.add(r.redemption);
    if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value);
    if (this.awake === false || !r.kind || !this.onRedeem(r)) this.settle([r], false);
  }

  /** Another copy of Mocha looks after these now. If this one gets its turn again, it has to ask about them like about new ones. */
  forget(people) { for (const p of people) this.seen.delete(p.redemption); }

  retry(run) {
    if (run !== this.run) return;
    this.onState({ name: 'connecting', again: true });
    const s = Math.min(60, 2 ** this.tries++) * (0.75 + Math.random() / 2);
    clearTimeout(this.later);
    this.later = setTimeout(() => run === this.run && this.goLive(run), s * this.second);
  }

  close() {
    clearInterval(this.hourly);
    clearInterval(this.looking);
    clearTimeout(this.later);
    clearTimeout(this.again);
    const ws = this.ws;
    this.ws = null;
    if (ws) { ws.onclose = null; ws.close(); }
  }

  problem(why) { this.air(false); this.onState({ name: 'problem', why }); }

  // ---------------------------------------------------------------- rewards
  /** All rewards on the channel, or only the ones Mocha made. Throws 'points' if the channel has no Channel Points. */
  async rewards(mine = false) {
    const r = await this.api('GET', REWARDS, mine ? { only_manageable_rewards: true } : {});
    if (!r.ok) throw new Error(r.status === 403 ? 'points' : 'twitch');
    return r.body.data;
  }

  async learn() {
    this.mine = new Map((await this.rewards(true)).map(w => [w.id, w]));
    for (const id in this.kinds) if (!this.mine.has(id)) delete this.kinds[id];
    for (const w of [...this.mine.values()]) if (this.gone.some(g => g.id === this.kindOf(w))) { this.mine.delete(w.id); this.retire(w.id).catch(() => {}); }
    for (const w of [...this.mine.values()]) {                                      // a default that has changed. What the streamer has set stays
      const r = this.list.find(x => x.id === this.kindOf(w));
      if (r?.cooldownWas && termsOf(w).cooldown === r.cooldownWas) this.change(w.id, terms({ cooldown: r.cooldown }));
      if (r?.promptWas?.includes(w.prompt)) this.change(w.id, { prompt: r.prompt });
      if (r?.colorWas && w.background_color?.toUpperCase() === r.colorWas) this.change(w.id, { background_color: r.color });
    }
    this.store.setItem?.(this.key + '.rewards', JSON.stringify(this.kinds));
    const had = this.given, has = [...this.mine.values()].map(r => this.kindOf(r)).filter(x => x && !had.includes(x));
    if (has.length) this.remember([...had, ...new Set(has)]);
    this.reprice();
    this.onRewards();
  }

  /** The prices for all streamers go over what this channel had, once each time they are applied. What the streamer changes after that stays, until the next time. What fails is tried again when this is called again. */
  reprice() {
    return this.pricing = this.pricing.then(async () => {
      const { run, prices, me } = this, key = this.key + '.priced', all = this.read(key) ?? {}, done = all[me?.user_id] ?? {};
      if (!prices || !me || !this.token) return;
      let news = 0;
      for (const w of [...this.mine.values()]) {
        const kind = this.kindOf(w), cost = prices.cost[kind];
        if (!cost || done[kind] === prices.at) continue;
        if (w.cost !== cost) {
          await this.change(w.id, { cost });
          if (run !== this.run) return;
          if (this.mine.get(w.id)?.cost !== cost) continue;
          news++;
        }
        done[kind] = prices.at;
        this.store.setItem?.(key, JSON.stringify({ ...all, [me.user_id]: done }));
      }
      if (news) this.onPrices();
    }).catch(() => {});
  }

  /** Takes a reward off the channel that is not in the game any more. Hidden first and the waiting points back, because Twitch keeps those of a deleted reward. What fails is tried again next time. */
  async retire(id) {
    if (!(await this.api('PATCH', REWARDS, { id }, OFF)).ok) return;
    await this.sweep(id);
    await this.api('DELETE', REWARDS, { id });
  }

  /** Which of Mocha's rewards this is. By name (in any language) the first time, after that it may be called anything. */
  kindOf({ id, title }) { return this.kinds[id] ??= [...this.list, ...this.gone].find(w => (w.names ?? [w.title]).some(n => plain(n) === plain(title)))?.id; }
  find(kind) { return [...this.mine.values()].find(w => this.kindOf(w) === kind); }

  /** Adds the missing ones and leaves everything else alone. Returns {added, failed: [{title, why}]}. */
  async addRewards(list) {
    await this.learn();
    const have = await this.rewards(), out = { added: 0, failed: [] };
    for (const w of list) {
      if (this.find(w.id)) continue;
      const twin = have.find(h => same(h.title, w.title));
      const r = twin ? { body: { message: say('you already have your own reward with this name', 'ช่องนี้มี Reward ชื่อนี้อยู่แล้ว') } } : await this.api('POST', REWARDS, {}, {
        prompt: w.prompt, background_color: w.color, ...terms(w),
      });
      if (r.ok) { out.added++; for (const n of r.body.data) { this.mine.set(n.id, n); this.kinds[n.id] = w.id; } }
      else out.failed.push({ id: w.id, title: w.title, why: r.body.message || 'error ' + r.status, status: r.status });
    }
    this.store.setItem?.(this.key + '.rewards', JSON.stringify(this.kinds));
    this.onRewards();
    this.reprice();                                                                 // new ones have them already: a price the streamer sets from now on stays
    if (this.awake !== null) await this.setAwake(this.awake);
    return out;
  }

  /** Which kinds this channel has had before. */
  get given() { try { return JSON.parse(this.store.getItem(this.key + '.given'))?.[this.me.user_id] ?? []; } catch { return []; } }
  remember(kinds) {
    let all = {};
    try { all = JSON.parse(this.store.getItem(this.key + '.given')) ?? {}; } catch { /* a new list */ }
    this.store.setItem?.(this.key + '.given', JSON.stringify({ ...all, [this.me.user_id]: kinds }));
  }

  /** Puts new rewards on the channel by itself, each one once. What the streamer switched off stays off, and what they deleted on Twitch does not come back. Returns like addRewards, or null when there was nothing to do. */
  async supply(list) {
    if (this.supplying || !this.awake || Date.now() < (this.supplyAt ?? 0)) return null;
    const { run } = this, miss = () => { const had = this.given; return list.filter(w => !had.includes(w.id) && !this.find(w.id) && !this.refused.has(this.me.user_id + w.id)); };
    if (!miss().length) return null;
    this.supplying = true;
    try {
      const out = await this.addRewards(miss());
      if (run !== this.run) return null;
      this.remember([...new Set([...this.given, ...[...this.mine.values()].map(r => this.kindOf(r)).filter(Boolean)])]);
      for (const f of out.failed) if (!f.status || f.status === 400 || f.status === 403) this.refused.add(this.me.user_id + f.id); else this.supplyAt = Date.now() + 60 * this.second;       // refused: not again before the next start
      return out;
    } catch { this.supplyAt = Date.now() + 60 * this.second; return null; } finally { this.supplying = false; }
  }

  /** The game runs, or it does not. His rewards follow: viewers only see them while it does. */
  setAwake(awake) {
    this.awake = awake;
    return this.turning = this.turning.then(() => awake === this.awake && this.turnAll(awake)).catch(() => {});
  }

  async turnAll(on) {
    const show = r => on && this.available(this.kindOf(r));                        // "Clean Up After Mocha" only makes sense when there is a mess
    const todo = [...this.mine.values()].map(r => [r.id, { ...((show(r) ? asleep(r) : r.is_enabled) && (show(r) ? ON : ASLEEP)), ...(show(r) && this.retitle(r)) }]).filter(([, to]) => Object.keys(to).length);
    const ok = await Promise.all(todo.map(x => this.present(...x)));
    clearTimeout(this.again);
    if (ok.includes(false) && this.ws) this.again = setTimeout(() => this.setAwake(this.awake), 30 * this.second);
  }

  /** Its new title, if it has one. Not when the streamer has made up a name, or has switched it off. */
  retitle(r) {
    const kind = this.kindOf(r), title = this.titleNow(kind);
    return title && title !== r.title && !this.taken.has(title) && (r.is_enabled || r.is_paused) && this.list.find(x => x.id === kind)?.names.includes(r.title) ? { title } : null;
  }

  /** Like change. But viewers get to see it in any case, if need be under its old title. */
  async present(id, to) {
    const { title, ...rest } = to;
    if (!title) return this.change(id, to);
    const r = await this.patch(id, to);
    if (r.status !== 400) return this.took(id, r);
    this.taken.add(title);
    return !Object.keys(rest).length || this.change(id, rest);
  }

  /** Returns false if it did not work but may work later. */
  async change(id, to) { return this.took(id, await this.patch(id, to)); }
  patch(id, to) { return this.api('PATCH', REWARDS, { id }, to).catch(() => ({ status: 0 })); }
  took(id, r) {
    this.why = r.ok ? '' : r.body?.message ?? say('no answer', 'ไม่ตอบกลับ');
    if (r.ok) this.mine.set(id, r.body.data[0]);
    else if (r.status === 403 || r.status === 404) this.mine.delete(id);       // the streamer deleted it on Twitch
    this.onRewards();
    return r.ok || !this.mine.has(id);
  }

  /** The streamer's own switch. Off stays off until they switch it on again. */
  turn(id, on) { return this.change(id, !on ? OFF : this.awake && this.available(this.kindOf(this.mine.get(id))) ? ON : ASLEEP); }

  /** News from Twitch about a reward: the streamer changed it, or another copy of Mocha went to sleep while this one is up. */
  changed(v) {
    const r = this.mine.get(v.id);
    if (!r) return;
    Object.assign(r, { title: v.title, cost: v.cost, is_enabled: v.is_enabled, is_paused: v.is_paused });
    if (v.global_cooldown) r.global_cooldown_setting = { is_enabled: v.global_cooldown.is_enabled, global_cooldown_seconds: v.global_cooldown.seconds };
    if (v.max_per_stream) r.max_per_stream_setting = { is_enabled: v.max_per_stream.is_enabled, max_per_stream: v.max_per_stream.value };
    if (v.max_per_user_per_stream) r.max_per_user_per_stream_setting = { is_enabled: v.max_per_user_per_stream.is_enabled, max_per_user_per_stream: v.max_per_user_per_stream.value };
    this.onRewards();
    if (this.awake && asleep(r) && this.available(this.kindOf(r))) this.setAwake(true);
  }

  /** The page is closing. Everything is sent at once, nothing waits for an answer. */
  leave() {
    this.awake = false;
    this.run++;
    for (const r of this.mine.values()) if (r.is_enabled) { r.is_enabled = false; this.change(r.id, ASLEEP); }
  }

  /** played: mark as done. Not played: give the points back. One call for each reward, at most 50 viewers in one. */
  settle(items, played) {
    const by = {}, calls = [];
    for (const i of items) if (i.redemption) (by[i.reward] ??= []).push(i.redemption);
    for (const [reward_id, all] of Object.entries(by)) for (let i = 0; i < all.length; i += 50) calls.push([reward_id, all.slice(i, i + 50)]);
    return Promise.all(calls.map(([reward_id, id]) =>
      this.api('PATCH', REDEEMED, { reward_id, id }, { status: played ? 'FULFILLED' : 'CANCELED' }).catch(() => ({ ok: false }))));
  }

  /** Gives the points back for everything still waiting on a reward, except what keep(v) wants. */
  async sweep(reward_id, keep = () => false) {
    for (;;) {
      const r = await this.api('GET', REDEEMED, { reward_id, status: 'UNFULFILLED', first: 50 });
      if (!r.ok) throw new Error('twitch');
      const late = r.body.data.filter(v => !keep(v));
      const done = await this.settle(late.map(v => ({ redemption: v.id, reward: reward_id })), false);
      if (done.some(d => !d.ok)) throw new Error('twitch');
      if (!late.length || r.body.data.length < 50) return;
    }
  }

  /** Redemptions made while Mocha was away: play the fresh ones, give the points back for the rest. */
  async catchUp(run) {
    for (const { id, title, cost } of [...this.mine.values()]) {
      if (run !== this.run) return;
      await this.sweep(id, v => {
        if (this.seen.has(v.id)) return true;
        if (this.awake === false || Date.now() - Date.parse(v.redeemed_at) > LATE) return this.seen.add(v.id), false;
        this.redeem({ ...v, reward: { id, title, cost: v.reward?.cost ?? cost } });
        return true;
      });
    }
  }
}
