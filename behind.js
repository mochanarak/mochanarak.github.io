// A picture of the stream behind the play area while things are moved around, so that nothing ends up on top of the camera or a game's health bar.
// OBS does not show its live output to any page, so it is a screenshot. It never leaves this computer.
const KEY = 'mocha.behind', WIDE = 1280;
let now = null;

const read = () => { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } };
export const picture = () => now ??= read();

/** file: a picture, or nothing to take it away. Returns false if it is no picture. */
export async function keep(file) {
  let made = '';
  if (file) {
    const image = await createImageBitmap(file).catch(() => null);
    if (!image) return false;
    const c = document.createElement('canvas'), k = Math.min(1, WIDE / image.width);
    [c.width, c.height] = [image.width * k, image.height * k].map(n => Math.max(1, Math.round(n)));
    c.getContext('2d').drawImage(image, 0, 0, c.width, c.height);
    image.close();
    made = c.toDataURL('image/webp', 0.8);
  }
  now = made;
  try { made ? localStorage.setItem(KEY, made) : localStorage.removeItem(KEY); } catch { /* storage is full or switched off: it stays until the window is closed */ }
  return true;
}

/** Shows it on the play area, or not. */
export function show(yard, yes) {
  const want = yes && picture() ? `url("${picture()}")` : '';
  if (yard.seen === want) return;
  yard.seen = want;
  Object.assign(yard.style, { backgroundImage: want, backgroundSize: want && '100% 100%' });
}

/** Asks for a picture file. */
export function choose(done) {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', onchange: () => i.files[0] && done(i.files[0]) });
  i.click();
}
