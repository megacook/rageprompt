// Opens the listening app in the background and passes on what it hears.
// It runs as its own little app so macOS asks permission for "Rage Prompt", not for whatever started us.
import { spawn, execFile } from 'node:child_process';
import { OS } from '../os.mjs';
import { mkdtemp, rm, access } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const EARS = path.join(import.meta.dirname, 'Rage Prompt Ears.app');
export const canHear = async () => OS.canHear && await access(path.join(EARS, 'Contents/MacOS/hear')).then(() => true, () => false);
const fifo = p => new Promise((ok, no) => execFile('mkfifo', ['-m', '600', p], e => e ? no(e) : ok()));

// on({ready}|{level}|{text, final}|{error}|{end}). Returns stop().
export async function listen(lang, on) {
  const dir = await mkdtemp(path.join(tmpdir(), 'rp-ears-')), inp = path.join(dir, 'in'), out = path.join(dir, 'out');
  await fifo(inp); await fifo(out);
  let ended = false; const end = () => { if (ended) return; ended = true; clearTimeout(cap); on({ end: true }); rm(dir, { recursive: true, force: true }).catch(() => {}); };
  spawn('open', ['-n', '-g', '-a', EARS, '--stdin', inp, '--stdout', out, '--args', String(lang || 'en-US').replace(/[^\w-]/g, '')], { stdio: 'ignore' }).on('error', () => { on({ error: 'not-started' }); end(); });
  const w = createWriteStream(inp); w.on('error', () => {});
  const r = createReadStream(out); r.on('error', () => end());
  createInterface({ input: r }).on('line', l => { try { on(JSON.parse(l)); } catch {} }).on('close', end);
  const cap = setTimeout(() => { try { w.end('stop\n'); } catch {} }, 600e3);
  return { stop() { try { w.end('stop\n'); } catch {} } };
}
