// The speech bubbles and the info card, a second time: next to the menu in OBS, where the streamer sees what viewers see.
// They travel as plain data and are built again here, never as HTML: viewers choose their own names.

/** Text stays text, everything else becomes [tag, id, class, style, hidden, ...what is in it]. */
export const pack = n => (n.nodeType === 3 ? n.data : [n.localName, n.id, n.className, n.style.cssText, n.hidden, ...[...n.childNodes].map(pack)]);

function build(to) {
  if (typeof to === 'string') return new Text(to);
  const e = document.createElement(to[0]);
  patch(e, to);
  return e;
}

/** Changes only what is different, so that moving bubbles and the bar stay smooth. */
export function patch(e, to) {
  if (typeof to === 'string' ? e.nodeType !== 3 : e.localName !== to[0]) return e.replaceWith(build(to));
  if (typeof to === 'string') { if (e.data !== to) e.data = to; return; }
  const [, id, name, style, hidden, ...kids] = to;
  if (e.id !== id) e.id = id;
  if (e.className !== name) e.className = name;
  if (e.style.cssText !== style) e.style.cssText = style;
  e.hidden = hidden;
  while (e.childNodes.length > kids.length) e.lastChild.remove();
  kids.forEach((k, i) => {
    const old = e.childNodes[i];
    if (!old) e.append(build(k));
    else if (k[2]?.startsWith?.('line') && JSON.stringify(pack(old)) !== JSON.stringify(k)) old.replaceWith(build(k));      // news: it comes in again
    else patch(old, k);
  });
}
