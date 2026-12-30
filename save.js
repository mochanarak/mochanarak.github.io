// Keeps the game in this browser. Nothing leaves the computer; the streamer can copy a backup and paste it somewhere else.
export class Save {
  constructor(key, store = globalThis.localStorage) { Object.assign(this, { key, store }); }

  load() {
    for (const key of [this.key, this.key + '.before'])
      try { const d = JSON.parse(this.store.getItem(key)); if (good(d)) return d; } catch { /* damaged: try the older copy */ }
  }

  /** Writes a moment later, so a busy chat does not write all the time. */
  soon(data) { this.data = data; this.timer ??= setTimeout(() => this.now(), 1500); }

  now(data = this.data) {
    clearTimeout(this.timer);
    this.timer = null;
    if (data) try { this.store.setItem(this.key, JSON.stringify(data)); return true; } catch { return false; }       // the browser's storage is full or switched off
  }

  /** Second copies. before: once a day, in case the main one gets damaged. old: the game that a reset or a backup took the place of. */
  keep(data, as = 'before') { try { this.store.setItem(this.key + '.' + as, JSON.stringify(data)); } catch { /* the main copy matters more */ } }
  kept(as = 'before') { try { const d = JSON.parse(this.store.getItem(this.key + '.' + as)); return good(d) ? d : null; } catch { return null; } }
}

const good = d => d?.v === 1 && [d.level, d.hearts, d.need, d.bones].every(n => Number.isFinite(n) && n >= 0) && d.level >= 1 && d.need >= 1 && !!d.items && !!d.viewers;
const START = 'MOCHA1.';
const squeeze = async (bytes, how) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer());

/** The whole game as text to copy and paste. */
export async function toCode(data) {
  const b = await squeeze(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return START + btoa(s);
}

/** Returns null when the text is not a Mocha backup. */
export async function fromCode(text) {
  try {
    const t = text.replace(/\s+/g, '');
    if (!t.startsWith(START)) return null;
    const b = Uint8Array.from(atob(t.slice(START.length)), c => c.charCodeAt(0));
    const d = JSON.parse(new TextDecoder().decode(await squeeze(b, new DecompressionStream('gzip'))));
    return good(d) ? d : null;
  } catch { return null; }
}
