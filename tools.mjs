// Outside tools a team can use while building: Blender on this Mac, and ElevenLabs and Meshy on the player's own accounts.
// Keys live only in the Keychain (keys.mjs). Every paid call counts against the game's own budget, and every file made is listed in credits.json.
import { execFile, spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, mkdtemp, rm, stat, realpath } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { hasKey, callWithKey } from './keys.mjs';
import { OS } from './os.mjs';

export const TOOLKIT = {
  blender: { name: 'Blender', kind: 'app', what: `3D models and scenes, made on this ${OS.name === 'win' ? 'PC' : 'Mac'}. Free.`, get: 'https://www.blender.org/download/' },
  elevenlabs: { name: 'ElevenLabs', kind: 'key', what: 'Character voices and sound effects. Paid from your ElevenLabs credits.', join: 'https://elevenlabs.io/app/settings/api-keys' },
  meshy: { name: 'Meshy', kind: 'key', what: '3D characters and props from a description. Paid from your Meshy credits.', join: 'https://www.meshy.ai/settings/api' },
};
export const DEFAULT_BUDGET = 10; // paid files per game, until the player changes it

async function blender() { const b = await OS.blender(); return b ? { ready: true, ...b } : { ready: false }; } // on this Mac or PC
let found = {};
export async function checkTools() {
  const [b, e, m] = await Promise.all([blender(), hasKey('elevenlabs'), hasKey('meshy')]);
  found = { blender: b, elevenlabs: { ready: e }, meshy: { ready: m } };
  return publicTools();
}
// What the page may see: names, whether each is ready, never a path or a key.
export const publicTools = () => Object.entries(TOOLKIT).map(([id, t]) => ({ id, ...t, ready: !!found[id]?.ready, version: found[id]?.version || null }));
export const toolReady = id => !!found[id]?.ready;

// The rule text a writing teammate gets, only for the tools this game can use right now.
export function toolRules(g) {
  const s = g.tools || {}, left = (s.budget ?? DEFAULT_BUDGET) - (s.spent || 0), lines = [];
  if (toolReady('elevenlabs') && left > 0) lines.push('ASSET: elevenlabs | sound | name.mp3 | what it sounds like, under 30 words (a sound effect, up to 10 seconds)', 'ASSET: elevenlabs | voice | name.mp3 | the exact words a character says, under 40 words');
  if (toolReady('meshy') && left > 0) lines.push('ASSET: meshy | model | name.glb | what the 3D model looks like, under 40 words (a single object or character, takes a few minutes)');
  if (toolReady('blender') && s.blender) lines.push('ASSET: blender | name.glb | script.py (a Blender Python script you wrote in this folder; the app runs it headless with the output path as the last argument after --, and it must export a GLB there)');
  if (!lines.length) return '';
  return `\n\nOUTSIDE TOOLS ON THIS GAME. To have the app make a file for you, end your reply with one line per file, at most 3:\n${lines.join('\n')}\nThe app makes them into assets/ in this folder and then sends you back to wire them in. Ask only for what clearly lifts the game; ${left} paid file${left === 1 ? '' : 's'} left on this game. Never ask for a file you can draw or synthesise well yourself.`;
}

const ASK = /^\W*ASSET:\s*(elevenlabs|meshy|blender)\s*\|\s*(.+)$/gm;
export const stripAssets = t => t.replace(/^\W*ASSET:.*$/gm, '');
export function askedAssets(t) {
  const out = [];
  for (const m of String(t).matchAll(ASK)) {
    const [tool, rest] = [m[1], m[2].split('|').map(x => x.trim())];
    if (tool === 'blender') { const [name, script] = rest; if (/^[a-z0-9_-]{1,40}\.glb$/i.test(name || '') && /^[a-z0-9_-][a-z0-9_/-]{0,79}\.py$/i.test(script || '') && !script.includes('..') && !script.includes('//')) out.push({ tool, kind: 'model', name, script }); }
    else { const [kind, name, what] = rest; const ext = tool === 'meshy' ? 'glb' : 'mp3'; if (['sound', 'voice', 'model'].includes(kind) && new RegExp(`^[a-z0-9_-]{1,40}\\.${ext}$`, 'i').test(name || '') && what) out.push({ tool, kind, name, what: what.slice(0, 400) }); }
    if (out.length === 3) break;
  }
  return out;
}

const VOICE = '21m00Tcm4TlvDq8ikWAM'; // one of ElevenLabs' own premade voices
async function sized(f, min) { try { return (await stat(f)).size >= min; } catch { return false; } }
async function eleven(a, file) {
  const url = a.kind === 'voice' ? `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}` : 'https://api.elevenlabs.io/v1/sound-generation';
  const body = a.kind === 'voice' ? { text: a.what, model_id: 'eleven_multilingual_v2' } : { text: a.what, duration_seconds: null };
  const code = await callWithKey('elevenlabs', { method: 'POST', url, body, out: file });
  return code === 200 && await sized(file, 1000) ? null : code === 401 ? 'The ElevenLabs key was refused.' : code === 402 || code === 429 ? 'ElevenLabs is out of credits or busy.' : 'ElevenLabs didn’t make it.';
}
async function meshy(a, file, signal) {
  const tmp = await mkdtemp(path.join(tmpdir(), 'rage-meshy-')), j = path.join(tmp, 'r.json');
  const read = async () => { try { return JSON.parse(await readFile(j, 'utf8')); } catch { return {}; } };
  try {
    const code = await callWithKey('meshy', { method: 'POST', url: 'https://api.meshy.ai/openapi/v2/text-to-3d', body: { mode: 'preview', prompt: a.what, art_style: 'realistic' }, out: j });
    const task = (await read()).result; if (code >= 300 || !/^[a-z0-9-]+$/i.test(task || '')) return code === 401 ? 'The Meshy key was refused.' : code === 402 || code === 429 ? 'Meshy is out of credits or busy.' : 'Meshy didn’t start it.';
    for (let i = 0; i < 60 && !signal?.aborted; i++) { // up to 10 minutes
      await new Promise(r => setTimeout(r, 10000));
      await callWithKey('meshy', { url: `https://api.meshy.ai/openapi/v2/text-to-3d/${task}`, out: j }); const t = await read();
      if (t.status === 'FAILED' || t.status === 'CANCELED') return 'Meshy couldn’t make it.';
      if (t.status === 'SUCCEEDED') {
        const u = new URL(t.model_urls?.glb || 'x:'); if (u.protocol !== 'https:' || !/(^|\.)meshy\.ai$/.test(u.hostname)) return 'Meshy sent an unexpected link.';
        const res = await fetch(u, { signal }); if (!res.ok) return 'Meshy’s file didn’t download.';
        await writeFile(file, Buffer.from(await res.arrayBuffer())); return null;
      }
    }
    return 'Meshy took too long.';
  } finally { rm(tmp, { recursive: true, force: true }); }
}
// The script is AI-written and runs outside the AIs' own sandbox, so it must be a file inside this game's folder (no outside
// path, no link pointing out of it). The player turns Blender on per game, after reading what that allows.
export async function scriptInside(folder, script) {
  if (!/^[a-z0-9_-][a-z0-9_/-]{0,79}\.py$/i.test(script) || script.includes('..') || path.isAbsolute(script)) return null;
  try {
    const root = await realpath(folder), real = await realpath(path.resolve(folder, script));
    return real.startsWith(root + path.sep) && (await stat(real)).isFile() ? real : null;
  } catch { return null; }
}
async function blend(a, cwd, file, signal) {
  const script = await scriptInside(cwd, a.script); if (!script) return 'Blender’s script must be a file inside the game’s folder.';
  return new Promise(r => {
    const p = spawn(found.blender.bin, ['-b', '--factory-startup', '-noaudio', '--python-exit-code', '1', '--python', script, '--', file], { cwd, stdio: 'ignore', signal });
    const t = setTimeout(() => p.kill('SIGKILL'), 180000);
    p.on('close', async c => { clearTimeout(t); r(c === 0 && await sized(file, 100) ? null : 'Blender’s script didn’t produce the model.'); }); p.on('error', () => { clearTimeout(t); r('Blender didn’t start.'); });
  });
}
// Make what was asked, within the game's budget. Returns what was made and what wasn't, in plain words.
export async function makeAssets(g, folder, asks, signal) {
  const s = (g.tools ||= {}), made = [], failed = [];
  await mkdir(path.join(folder, 'assets'), { recursive: true });
  let credits = { assets: [] }; try { credits = JSON.parse(await readFile(path.join(folder, 'credits.json'), 'utf8')); credits.assets ||= []; } catch {}
  for (const a of asks) {
    if (signal?.aborted) break;
    const paid = a.tool !== 'blender', file = path.join(folder, 'assets', a.name);
    if (!toolReady(a.tool) || (a.tool === 'blender' && !s.blender)) continue;
    if (paid && (s.spent || 0) >= (s.budget ?? DEFAULT_BUDGET)) { failed.push(`${a.name}: this game's tool budget is used up`); continue; }
    if (paid) s.spent = (s.spent || 0) + 1; // counted when asked for, so a failed paid call can't loop
    const why = a.tool === 'elevenlabs' ? await eleven(a, file) : a.tool === 'meshy' ? await meshy(a, file, signal) : await blend(a, folder, file, signal);
    if (why) { failed.push(`${a.name}: ${why}`); continue; }
    made.push(`assets/${a.name}`);
    credits.assets = credits.assets.filter(c => c.file !== `assets/${a.name}`);
    credits.assets.push({ file: `assets/${a.name}`, tool: TOOLKIT[a.tool].name, kind: a.kind, made: new Date().toISOString().slice(0, 10), ...(a.what ? { asked: a.what } : {}), licence: paid ? `Made on the player's own ${TOOLKIT[a.tool].name} account; rights follow that account's plan` : 'Made in Blender on this Mac by the team' });
  }
  if (made.length) await writeFile(path.join(folder, 'credits.json'), JSON.stringify(credits, null, 1));
  return { made, failed };
}
