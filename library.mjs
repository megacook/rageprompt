// The Library rows on Home: a public feed from rageprompt.si, fetched by the app (never the page),
// cached in data/library so Home still shows it offline. Only rageprompt.si addresses are ever used.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { OS } from './os.mjs';

const FEED = 'https://rageprompt.si/library/feed.json', SITE = 'https://rageprompt.si/';
const SLUG = /^[a-z0-9][a-z0-9-]{0,60}$/;
const ours = u => typeof u === 'string' && u.startsWith(SITE) && !/[\s"'<>\\]/.test(u) && u.length < 300;
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

export function library(DATA) {
  const dir = path.join(DATA, 'library'), cache = path.join(dir, 'feed.json');
  let feed = null, last = 0, pending = null;
  const get = async url => { const r = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' }); if (!r.ok) throw new Error(r.status); return r; };
  // Only what Home needs, checked: slugs, short text, rageprompt.si links, pictures saved here as JPGs.
  async function clean(raw) {
    const games = [];
    for (const g of (Array.isArray(raw?.games) ? raw.games : []).slice(0, 60)) {
      if (!SLUG.test(g?.slug || '') || !ours(g.page)) continue;
      const pic = {};
      for (const k of ['poster', 'banner']) if (ours(g[k])) {
        const f = `${g.slug}-${k}.jpg`;
        try { const b = Buffer.from(await (await get(g[k])).arrayBuffer()); if (b.length < 4e6 && b[0] === 0xff && b[1] === 0xd8) { await writeFile(path.join(dir, f), b); pic[k] = f; } } catch { try { await readFile(path.join(dir, f)); pic[k] = f; } catch {} }
      }
      games.push({ slug: g.slug, title: clip(g.title, 60), pitch: clip(g.pitch, 200), genre: clip(g.genre, 30), page: g.page, ...pic });
    }
    const known = new Set(games.map(g => g.slug)), list = a => (Array.isArray(a) ? a : []).filter(s => known.has(s)).slice(0, 20);
    return { updated: clip(raw?.updated, 20), picks: list(raw?.picks), fresh: list(raw?.fresh), games };
  }
  async function refresh() {
    await mkdir(dir, { recursive: true });
    try { const f = await clean(await (await get(FEED)).json()); if (f.games.length) { feed = f; const t = cache + '.tmp'; await writeFile(t, JSON.stringify(f)); await rename(t, cache); } }
    catch (e) { console.error('Library feed not reachable, showing the saved copy:', e.message); }
    last = Date.now();
  }
  return {
    dir,
    async get() { // the saved copy at once; a fresh one at most hourly, in the background
      if (!feed) try { feed = JSON.parse(await readFile(cache, 'utf8')); } catch {}
      if (Date.now() - last > 36e5 && !pending) pending = refresh().finally(() => { pending = null; });
      if (!feed) await pending;
      return feed || { picks: [], fresh: [], games: [] };
    },
    async open(slug) { // a Library game opens on rageprompt.si in the player's own browser
      const g = feed?.games.find(x => x.slug === slug); if (!g || !ours(g.page)) return false;
      await OS.openUrl(g.page); return true;
    },
  };
}
