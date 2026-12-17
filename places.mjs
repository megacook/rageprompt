// Where games live on disk: a readable folder per game, by default in ~/Documents/Rage Prompt.
// The save history (git) stays in the app's data folder, out of every AI's reach.
import { cp, readdir, readFile, lstat, stat, realpath, mkdir, rm, rename, access, constants } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { OS } from './os.mjs';

export const HOME = homedir();
export const LIBRARY = process.env.RAGE_LIBRARY || path.join(HOME, 'Documents', 'Rage Prompt'); // Windows later: the same, under Documents

const run = (bin, args) => new Promise((ok, no) => execFile(bin, args, { maxBuffer: 1e6 }, (e, out, er) => e ? no(Object.assign(new Error(er || e.message), { code: e.code })) : ok(out)));

// "Frostpond Frog" -> a name Finder shows as is; nothing that could climb out of the folder.
export const folderName = name => String(name || 'Untitled game').replace(/[\u0000-\u001f/\\:*?"<>|]/g, ' ').replace(/^[.\s]+/, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Untitled game';
const exists = async p => { try { await lstat(p); return true; } catch { return false; } };
export async function freePath(parent, name, taken = []) { // "Name", then "Name 2", "Name 3"…
  const base = folderName(name);
  for (let i = 1; i < 500; i++) { const p = path.join(parent, i === 1 ? base : `${base} ${i}`); if (!taken.includes(p) && !(await exists(p))) return p; }
  throw new Error('No free folder name');
}

// A folder the player picked, or one saved in a game file, is only used if it is a real folder in their home,
// not hidden, not in ~/Library, and not inside the app itself.
export async function safeFolder(p, app) {
  if (typeof p !== 'string' || !path.isAbsolute(p)) return null;
  let r; try { r = await realpath(p); if (!(await stat(r)).isDirectory()) return null; } catch { return null; }
  // Inside the home folder, or inside the Documents folder that holds the library: on Windows that can be on
  // another drive or a network share (D:\Documents, company folder redirection), and games there must still open.
  const roots = [await realpath(HOME)];
  if (process.env.RAGE_LIBRARY) { const docs = await realpath(path.dirname(LIBRARY)).catch(() => null); if (docs) roots.push(docs); }
  const ok = roots.some((root, i) => {
    const rel = path.relative(root, r);
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false; // not the root itself, nothing outside it
    return !rel.split(path.sep).some(x => x.startsWith('.')) && !(i === 0 && rel.split(path.sep)[0] === 'Library');
  });
  if (!ok) return null;
  if (app) { const a = await realpath(app).catch(() => app); if (r === a || r.startsWith(a + path.sep)) return null; }
  try { await access(r, constants.W_OK); } catch { return null; }
  return r;
}

// Copy a game: plain files and folders only (links are skipped, so a copy never reaches outside the game).
export async function copyGame(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  await cp(from, to, { recursive: true, errorOnExist: true, force: false, filter: async s => !(await lstat(s)).isSymbolicLink() });
}
async function files(root, rel = '') {
  const out = [];
  for (const e of await readdir(path.join(root, rel), { withFileTypes: true })) {
    const r = path.join(rel, e.name);
    if (e.isSymbolicLink()) continue; if (e.isDirectory()) out.push(...await files(root, r)); else if (e.isFile()) out.push(r);
  }
  return out.sort();
}
export async function sameFiles(a, b) { // every file there, byte for byte
  const fa = await files(a), fb = await files(b);
  if (fa.join('\n') !== fb.join('\n')) return false;
  for (const f of fa) if (!(await readFile(path.join(a, f))).equals(await readFile(path.join(b, f)))) return false;
  return true;
}
// Copy, check the copy, and only then report success. A copy that doesn't check out is removed; the original is never touched here.
export async function copyChecked(from, to) {
  await copyGame(from, to);
  if (await sameFiles(from, to)) return true;
  await rm(to, { recursive: true, force: true }); return false;
}

export async function zipGame(from, zipPath) { // a single .zip with the game folder inside
  const t = path.join(tmpdir(), `rage-zip-${process.pid}-${Date.now()}`), inner = path.join(t, path.basename(zipPath, '.zip'));
  try { await copyGame(from, inner); await OS.zipDir(inner, zipPath); }
  finally { await rm(t, { recursive: true, force: true }); }
}

export const reveal = p => process.env.RAGE_TEST_REVEAL ? Promise.resolve(p) : OS.reveal(p); // the test flag: a dry run, for checks with no screen

// The system's own folder picker. Returns a path, or null if the player cancelled.
export async function pickFolder(prompt) {
  if (process.env.RAGE_TEST_PICK) return process.env.RAGE_TEST_PICK; // tests only: set by whoever starts the app, never by the page
  return OS.pickFolder(prompt);
}

// Move a folder into a holding place (same disk: a rename; otherwise copy, check, then remove).
export async function stash(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  try { await rename(from, to); }
  catch (e) { if (e.code !== 'EXDEV') throw e; if (await copyChecked(from, to)) await rm(from, { recursive: true, force: true }); else throw new Error('Could not set the old copy aside'); }
}
