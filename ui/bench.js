/* The bench: the game's code appearing as the AI types it, smoothed out so it flows instead of arriving in lumps. */
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORDS = /(\/\/.*$|\/\*.*?\*\/|<!--.*?-->)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`)|\b(const|let|var|function|return|if|else|for|while|of|in|new|class|extends|import|export|from|default|this|true|false|null|undefined|switch|case|break|continue|try|catch|async|await|typeof)\b|\b(\d+\.?\d*|0x[\da-f]+)\b|([A-Za-z_$][\w$]*)(?=\()/gi;
function colour(el, t) { // whole lines get their colours once they are finished
  const out = []; let at = 0; for (const m of t.matchAll(WORDS)) { if (m.index > at) out.push(t.slice(at, m.index)); const s = document.createElement('span'); s.className = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : 'f'; s.textContent = m[0]; out.push(s); at = m.index + m[0].length; }
  el.replaceChildren(...out, t.slice(at));
}
let queue = '', row = null, text = '', n = 0, files = [], thoughts = null, tq = '', since = 0, raf = 0, phase = null, stick = true;
const box = () => $('code');
const scroll = () => { if (stick) box().scrollTop = box().scrollHeight; };
// Plain-English notes the AI leaves in its code become captions, one at a time, never rushed.
const NOTE = /^\s*(?:\/\/|\/\*|<!--|--)>\s*(.+?)\s*(?:\*\/|-->)?\s*$/; // Luau captions start with -->
let waitingCaps = [], capBusy = false;
function caption() {
  const t = waitingCaps.shift(); if (!t) { capBusy = false; return; } capBusy = true;
  const li = document.createElement('li'), stay = Math.max(2600, Math.min(5600, t.length * 62)) / (waitingCaps.length > 2 ? 1.5 : 1); li.textContent = t; $('caps').replaceChildren(li);
  setTimeout(() => li.classList.add('out'), stay); setTimeout(caption, stay + 800);
}
function note() {} // the owner wants no caption over the game: just the live game and the code (caption() is kept for later, unused)
function line() { if (row) { done(); } row = document.createElement('div'); row.className = 'tip'; row.dataset.n = ++n; text = ''; box().append(row); while (box().childElementCount > 500) box().firstElementChild.remove(); }
function done() { row.classList.remove('tip'); const m = text.match(NOTE); if (m) { row.classList.add('why'); row.textContent = m[1]; if (!quiet) note(m[1]); } else colour(row, text); }
let quiet = false;
function put(t) { const parts = t.split('\n'); parts.forEach((p, i) => { if (i || !row) line(); text += p; }); row.textContent = text; }
function step() {
  raf = 0; const all = calm || document.hidden;
  if (tq) { const k = all ? tq.length : Math.max(2, Math.ceil(tq.length / 26)); if (thoughts) thoughts.textContent = (thoughts.textContent + tq.slice(0, k)).slice(-1800); tq = tq.slice(k); }
  if (queue) { const k = all ? queue.length : Math.max(3, Math.ceil(queue.length / 22)); put(queue.slice(0, k)); queue = queue.slice(k); const f = files.at(-1); if (f) f.small.textContent = `${f.edit ? 'changing' : n + ' lines'}`; }
  scroll(); if (queue || tq) wake();
}
const wake = () => { raf ||= document.hidden ? setTimeout(step, 100) : requestAnimationFrame(step); };
const finish = () => { if (queue) { put(queue); queue = ''; } if (row?.classList.contains('tip')) done(); };
const mark = () => files.forEach((f, i) => f.el.classList.toggle('now', i === files.length - 1 && (phase === 'build' || phase === 'fix')));
export const bench = {
  any: () => files.length > 0 || !!thoughts,
  clear() { queue = tq = text = ''; row = thoughts = null; n = 0; files = []; since = 0; stick = true; box().replaceChildren(); $('files').replaceChildren(); $('caps').replaceChildren(); waitingCaps = []; $('bench').hidden = true; },
  file({ name, edit }) {
    finish(); thoughts = null; tq = ''; box().replaceChildren(); row = null; n = 0; stick = true; $('bench').hidden = false;
    let f = files.find(f => f.name === name); if (f) { files = files.filter(x => x !== f); f.edit = edit; } else { const small = document.createElement('small'), el = document.createElement('span'); el.append(name, small); f = { name, edit, el, small }; }
    files.push(f); $('files').append(f.el); mark(); $('files').scrollLeft = 1e5;
  },
  code(t) { if (!files.length) return; queue += t; wake(); },
  thought(t) { if (queue || files.length && phase !== 'build' && phase !== 'fix') return; if (!thoughts) { finish(); box().replaceChildren(); row = null; thoughts = document.createElement('p'); box().append(thoughts); stick = true; $('bench').hidden = false; } tq += t; wake(); },
  busy(p) { if (p !== phase) { phase = p; mark(); if (!p) { finish(); waitingCaps = []; setTimeout(() => { if (!phase) $('caps').replaceChildren(); }, 5000); } } },
  seed(b) { // the page was refreshed half way through
    if (since === b.since) return; const L = b.live, part = L.code; this.clear(); since = b.since;
    for (const f of L.files) { this.file(f); this_lines(f); }
    if (part) { const f = L.files.at(-1), skip = f.lines - part.split('\n').length; n = Math.max(0, skip); quiet = true; put(part); quiet = false; } else if (L.thought && !L.files.length) { this.thought(L.thought); }
    scroll();
  },
  end() { stick = true; requestAnimationFrame(scroll); },
};
const this_lines = f => { files.at(-1).small.textContent = f.edit ? 'changing' : f.lines + ' lines'; };
box().addEventListener('scroll', () => { const b = box(); stick = b.scrollHeight - b.scrollTop - b.clientHeight < 60; });
