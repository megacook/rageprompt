// Updates for the installed app, on Mac and Windows. Two halves:
//  1. Inside the server: check rageprompt.si/version.json (on start, then every 6 hours), and when there is a newer version,
//     download it, check its fingerprint, unpack it into "app.next" beside the running copy and check it is whole.
//     Nothing is replaced while the app runs.
//  2. Run by the Mac app (or win/launch.ps1) with the server stopped:  node updater.mjs apply|rollback <folder>
//     apply swaps "app.next" in (the old copy becomes "app.previous") and refreshes ~/Applications/Rage Prompt.app.
//     rollback puts "app.previous" back when the new version doesn't start.
// Games, data/, keys (in the Keychain) and settings are never touched, except that a rollback restores the backup a data
// migration made. The check sends nothing but a "RagePrompt/<version>" User-Agent: no IDs, no cookies.
import { createWriteStream, existsSync, readFileSync } from 'node:fs';
import { readFile, writeFile, rename, rm, mkdir, mkdtemp, readdir, copyFile, chmod, utimes } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { OS, writeAtomic } from './os.mjs';

const SITE = process.env.RAGE_SITE || 'https://rageprompt.si', EVERY = 6 * 3600e3, PLATFORM = process.platform === 'win32' ? 'win' : 'mac';
const BUNDLE = 'Rage Prompt.app', BIN = 'Contents/MacOS/Rage Prompt';
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { timeout: 120e3 }, (e, out) => e ? no(e) : ok(String(out).trim())));
const readJSON = async (f, or = null) => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return or; } };
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const SEMVER = /^\d+\.\d+\.\d+$/, HEX = /^[0-9a-f]{64}$/;
const local = u => ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
const sameOrigin = (a, b) => { try { const x = new URL(a), y = new URL(b); return x.origin === y.origin && (x.protocol === 'https:' || local(x)); } catch { return false; } };

// Plain http(s) requests (not fetch: its streaming has crashed the whole process on a dropped connection). No redirects, no cookies.
function get(url, ua, timeout) {
  return new Promise((ok, no) => {
    const u = new URL(url), lib = u.protocol === 'https:' ? https : http;
    const req = lib.get(u, { headers: { 'user-agent': ua, 'cache-control': 'no-cache' }, timeout }, res => {
      if (res.statusCode !== 200) { res.resume(); return no(new Error(`HTTP ${res.statusCode}`)); }
      ok(res);
    });
    req.on('timeout', () => req.destroy(new Error('timed out'))); req.on('error', no);
  });
}
async function getJSON(url, ua) {
  const res = await get(url, ua, 8000); let s = '';
  for await (const c of res) { s += c; if (s.length > 64e3) { res.destroy(); throw new Error('feed too large'); } }
  return JSON.parse(s);
}
// Download to a file, checking size and fingerprint as it arrives. Throws on any mismatch.
async function fetchFile(url, file, sha, max, ua) {
  const res = await get(url, ua, 60e3), h = createHash('sha256'); let n = 0;
  await pipeline(res, new Transform({ transform(c, _, done) { n += c.length; if (n > max) return done(new Error('download too large')); h.update(c); done(null, c); } }), createWriteStream(file));
  if (h.digest('hex') !== sha) throw new Error('fingerprint mismatch');
}

/* ---------- 1. inside the server ---------- */
export function updater({ code, root, version, onChange = () => {} }) {
  // Only the installed copy updates: the program in ~/Library/Application Support/Rage Prompt/app. A copy run from source never does.
  const installed = !process.env.RAGE_NO_UPDATE && path.resolve(code) === path.join(OS.installDir, 'app'); // %LOCALAPPDATA%\Rage Prompt\app on Windows
  const NEXT = path.join(root, 'app.next'), PREFS = path.join(root, 'data', 'update.json'), ua = `RagePrompt/${version}`;
  let prefs = { auto: true }, offer = null, staging = null, timer = null, lastCheck = 0, problem = null;

  const savePrefs = () => writeAtomic(PREFS, JSON.stringify(prefs)).catch(() => {});
  const ready = async () => { const r = await readJSON(path.join(NEXT, '.ready.json')); return r && newer(r.version, version) ? r : null; };

  async function check() {
    if (!installed) return;
    lastCheck = Date.now();
    let info;
    try {
      info = await getJSON(`${SITE}/version.json`, ua);
    } catch { return; } // offline or the site is down: say nothing, try again later
    const mine = info?.platforms?.[PLATFORM];
    if (!info || !SEMVER.test(info.version)) return console.warn('Update check: the update feed looked wrong, so it was ignored');
    if (!mine) return; // no build for this platform in this release
    if (!HEX.test(mine.sha256 || '') || !sameOrigin(mine.url, SITE)) return console.warn('Update check: the update feed looked wrong, so it was ignored');
    info = { ...info, ...mine };
    const notes = (Array.isArray(info.notes) ? info.notes : []).filter(n => typeof n === 'string').slice(0, 3).map(n => n.slice(0, 240));
    const required = SEMVER.test(info.minVersion || '') && newer(info.minVersion, version);
    if (!newer(info.version, version) || (prefs.skip === info.version && !required)) { offer = null; return onChange(); }
    offer = { version: info.version, notes, required, date: String(info.date || '').slice(0, 10) };
    const have = await ready();
    if (have?.version === info.version) { offer.ready = true; return onChange(); }
    await stage(info, notes, required);
  }

  async function stage(info, notes, required) {
    if (staging) return staging;
    staging = (async () => {
      const tmp = await mkdtemp(path.join(tmpdir(), 'rage-update-')), part = NEXT + '.part';
      try {
        await fetchFile(info.url, path.join(tmp, 'app.tgz'), info.sha256, 400e6, ua);
        await rm(part, { recursive: true, force: true }); await mkdir(part, { recursive: true });
        await OS.untar(path.join(tmp, 'app.tgz'), part); // bsdtar refuses absolute and ".." paths
        for (const f of ['server.mjs', 'updater.mjs', 'ui/index.html', OS.shellFile]) if (!existsSync(path.join(part, f))) throw new Error(`package is missing ${f}`);
        if ((await readFile(path.join(part, 'VERSION'), 'utf8')).trim() !== info.version) throw new Error('package version does not match the feed');
        // Node is replaced only when the feed names a different version, from nodejs.org, checked against the pinned fingerprint.
        const n = info.node, arch = process.arch === 'arm64' ? 'arm64' : 'x64';
        if (n && SEMVER.test(n.version) && HEX.test(n.sha256?.[arch] || '')) {
          const now = await run(path.join(root, 'node', OS.nodeBin), ['-v']).catch(() => '');
          if (now !== `v${n.version}`) {
            const d = OS.nodeDist(n.version, arch), dist = process.env.RAGE_NODE_DIST || 'https://nodejs.org/dist';
            await fetchFile(`${dist}/v${n.version}/${d.file}`, path.join(tmp, d.file), n.sha256[arch], 200e6, ua);
            await OS.untar(path.join(tmp, d.file), tmp, [d.inside]);
            await rename(path.join(tmp, ...d.inside.split('/')), path.join(part, '.node')); await chmod(path.join(part, '.node'), 0o755);
          }
        }
        await writeFile(path.join(part, '.ready.json'), JSON.stringify({ version: info.version, notes, required, at: new Date().toISOString() }));
        await rm(NEXT, { recursive: true, force: true }); await rename(part, NEXT);
        offer = { ...offer, ready: true }; problem = null;
        console.log(`Update ${info.version} is ready`);
      } catch (e) {
        problem = String(e.message || e); console.warn(`Update ${info.version} not used: ${problem}`);
        await rm(part, { recursive: true, force: true }).catch(() => {});
      } finally { await rm(tmp, { recursive: true, force: true }).catch(() => {}); staging = null; onChange(); }
    })();
    return staging;
  }

  return {
    installed,
    async start() {
      prefs = { auto: true, ...(await readJSON(PREFS, {})) };
      if (!installed) return;
      const have = await ready(); if (have) offer = { version: have.version, notes: have.notes || [], required: !!have.required, ready: true };
      setTimeout(check, 5000).unref();
      timer = setInterval(check, EVERY); timer.unref();
    },
    state: () => ({ on: installed, current: version, auto: prefs.auto !== false, offer: offer && { ...offer, staging: !!staging }, failed: prefs.failed || null }),
    async checkNow() { if (!installed) return { on: false }; if (Date.now() - lastCheck > 10e3) await check(); if (staging) await staging; return { on: true, offer, problem }; },
    async setAuto(on) { prefs.auto = !!on; await savePrefs(); onChange(); },
    async seen() { delete prefs.failed; await savePrefs(); onChange(); },
    ready,
  };
}

/* ---------- 2. run by the Mac app, with the server stopped ---------- */
async function swapBundle(src, home) {
  // ~/Applications/Rage Prompt.app gets the copy that came in the package. Says whether the program itself changed (then the window restarts).
  const dest = path.join(home, 'Applications', BUNDLE);
  if (OS.name !== 'mac' || !existsSync(path.join(src, BIN))) return false; // Windows: the shortcuts point into app\, so nothing to copy
  const hash = f => { try { return createHash('sha256').update(readFileSync(f)).digest('hex'); } catch { return ''; } };
  const changed = hash(path.join(src, BIN)) !== hash(path.join(dest, BIN));
  await mkdir(path.dirname(dest), { recursive: true });
  await rm(dest + '.new', { recursive: true, force: true }); await run('/usr/bin/ditto', [src, dest + '.new']);
  await rm(dest + '.old', { recursive: true, force: true });
  if (existsSync(dest)) await rename(dest, dest + '.old');
  await rename(dest + '.new', dest); await rm(dest + '.old', { recursive: true, force: true });
  const t = new Date(); await utimes(dest, t, t).catch(() => {}); // so the Finder and Dock notice
  return changed;
}

export async function apply(dir) {
  const app = path.join(dir, 'app'), next = path.join(dir, 'app.next'), prev = path.join(dir, 'app.previous'), node = path.join(dir, 'node', OS.nodeBin);
  const r = await readJSON(path.join(next, '.ready.json'));
  if (!r || !existsSync(path.join(next, 'server.mjs'))) return { ok: false, why: 'no update is ready' };
  const from = existsSync(path.join(app, 'VERSION')) ? (await readFile(path.join(app, 'VERSION'), 'utf8')).trim() : null;
  let nodeChanged = false;
  try {
    await rm(prev, { recursive: true, force: true });
    if (existsSync(app)) await rename(app, prev); // one copy back is kept, for a rollback
    await rename(next, app);
    if (existsSync(path.join(app, '.node'))) { await rm(node + '.previous', { force: true }); if (existsSync(node)) await rename(node, node + '.previous'); await rename(path.join(app, '.node'), node); nodeChanged = true; }
  } catch (e) {
    // Half done (a file held open by another program, a full disk): put everything back as it was, so the old version still starts.
    if (!existsSync(node) && existsSync(node + '.previous')) await rename(node + '.previous', node).catch(() => {});
    if (existsSync(path.join(prev, 'server.mjs'))) {
      if (existsSync(app)) { await rm(next, { recursive: true, force: true }).catch(() => {}); await rename(app, next).catch(() => {}); }
      await rename(prev, app).catch(() => {});
    }
    return { ok: false, why: `the update could not be put in place, so nothing changed (${e.code || e.message})` };
  }
  if (OS.name === 'win') await copyFile(path.join(app, 'win', 'start.ps1'), path.join(dir, 'start.ps1')).catch(() => {}); // the shortcuts' starter, kept beside app\
  const relaunch = await swapBundle(path.join(app, BUNDLE), homedir());
  await writeFile(path.join(dir, '.updated'), JSON.stringify({ from, to: r.version, nodeChanged, at: new Date().toISOString() }));
  return { ok: true, from, to: r.version, relaunch };
}

// The program folder is missing but the copy before it is kept (an update stopped halfway, before this file could fix it): use that.
export async function heal(dir) {
  const app = path.join(dir, 'app'), prev = path.join(dir, 'app.previous');
  if (existsSync(path.join(app, 'server.mjs')) || !existsSync(path.join(prev, 'server.mjs'))) return { ok: true, healed: false };
  await rm(app, { recursive: true, force: true }); await rename(prev, app);
  return { ok: true, healed: true };
}

export async function rollback(dir) {
  const app = path.join(dir, 'app'), prev = path.join(dir, 'app.previous'), node = path.join(dir, 'node', OS.nodeBin), mark = path.join(dir, '.updated');
  const m = await readJSON(mark, {});
  if (!existsSync(path.join(prev, 'server.mjs'))) return { ok: false, why: 'no earlier version is kept' };
  await rm(app + '.failed', { recursive: true, force: true });
  if (existsSync(app)) await rename(app, app + '.failed');
  await rename(prev, app); await rm(app + '.failed', { recursive: true, force: true });
  if (m.nodeChanged && existsSync(node + '.previous')) { await rm(node, { force: true }); await rename(node + '.previous', node); }
  if (m.migrated && existsSync(m.migrated)) { // put saved data back as it was before the new version converted it
    const data = path.join(dir, 'data'), had = await readdir(m.migrated);
    for (const f of had) await copyFile(path.join(m.migrated, f), path.join(data, f));
    if (!had.includes('meta.json')) await rm(path.join(data, 'meta.json'), { force: true });
  }
  const relaunch = await swapBundle(path.join(app, BUNDLE), homedir());
  const prefsFile = path.join(dir, 'data', 'update.json'), prefs = await readJSON(prefsFile, {});
  if (m.to) { prefs.skip = m.to; prefs.failed = { version: m.to, back: m.from, at: new Date().toISOString() }; } // don't offer the same broken version again
  await mkdir(path.dirname(prefsFile), { recursive: true }); await writeAtomic(prefsFile, JSON.stringify(prefs));
  await rm(mark, { force: true });
  return { ok: true, back: m.from, relaunch };
}

// The server records a data migration's backup here, so a rollback can undo it.
export async function noteMigration(root, backup) {
  const mark = path.join(root, '.updated'), m = await readJSON(mark);
  if (m) { m.migrated = backup; await writeFile(mark, JSON.stringify(m)); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [what, dir] = process.argv.slice(2);
  const go = { apply, rollback, heal }[what];
  if (!go || !dir || !path.isAbsolute(dir)) { console.log(JSON.stringify({ ok: false, why: 'usage: updater.mjs apply|rollback|heal <absolute folder>' })); process.exit(2); }
  go(dir).then(r => { console.log(JSON.stringify(r)); process.exit(r.ok ? 0 : 1); }, e => { console.log(JSON.stringify({ ok: false, why: String(e.message || e) })); process.exit(1); });
}
