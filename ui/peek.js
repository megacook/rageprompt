/* The game, live, while it is still being built. Each save loads in a hidden frame first;
   it only takes over if it runs, so the player never sees a broken half-step. */
const box = document.getElementById('peeks'); let shown = null, next = null, again = null, timer = 0;
function drop(f) { if (f) { f.src = 'about:blank'; f.remove(); } }
function go(url, then) {
  again = null; const f = next = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock'); f.tabIndex = -1; f.title = 'Live preview'; f.src = `${url}?watch&${Date.now()}`; f.then = then; f.url = url; box.append(f); timer = setTimeout(() => settle(f, false), 9000);
}
function settle(f, ok) {
  if (f !== next) return; clearTimeout(timer); next = null;
  if (ok) { const old = shown; shown = f; f.classList.add('on'); setTimeout(() => drop(old), 750); box.classList.remove('land'); void box.offsetWidth; box.classList.add('land'); f.then?.(); } else drop(f);
  if (again) go(...again);
}
addEventListener('message', e => {
  if (e.data?.rage !== 1 || !e.source) return;
  if (next && e.source === next.contentWindow && e.data.type === 'alive') settle(next, e.data.ok);
  else if (shown && e.source === shown.contentWindow && e.data.type === 'error') console.info('preview:', e.data.text);
});
export const peek = {
  on: () => !!shown,
  load(url, then) { if (next) again = [url, then]; else go(url, then); },
  clear() { clearTimeout(timer); again = null; if (shown || next) { drop(shown); drop(next); } shown = next = null; },
};
