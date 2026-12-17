// Help: the app's version, and the small, scrubbed report a person can attach to a bug report.
// Nothing here leaves the Mac on its own: the page puts it in the contact link's #fragment, which browsers never send to a server,
// and the person can see and untick it on the form.
import { execFile } from 'node:child_process';
import { homedir } from 'node:os';
import { OS } from './os.mjs';

import { readFileSync } from 'node:fs';
export const VERSION = readFileSync(new URL('./VERSION', import.meta.url), 'utf8').trim(); // the one place the version lives: pack.sh and the Mac app's build read it too

// The last server errors, kept in memory only.
const lines = [];
function keep(args) {
  const t = args.map(x => x instanceof Error ? x.stack || x.message : typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })()).join(' ');
  const at = new Date().toISOString().slice(11, 19);
  for (const l of t.split('\n')) if (l.trim()) lines.push(`${at} ${l.slice(0, 400)}`);
  if (lines.length > 60) lines.splice(0, lines.length - 60);
}
for (const k of ['error', 'warn']) { const was = console[k].bind(console); console[k] = (...a) => { keep(a); was(...a); }; }

const HOME = homedir();
// Strip anything personal: the home folder, emails, keys and tokens, game names in paths, and quoted text (it may be someone's prompt).
export function scrub(s) {
  return String(s)
    .split(HOME).join('~')
    .replace(/\/Users\/[^/\s'"]+/g, '~')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]')
    .replace(/\b(sk|xai|pk|rk|ghp|gho|ghs|AIza|eyJ)[-_.A-Za-z0-9]{8,}/g, '[key]')
    .replace(/\b(bearer|token|api[-_ ]?key|key|secret|password|authorization)(["'\s:=]+)(?:(?:bearer|basic)\s+)?[^\s"',;]+/gi, '$1$2[hidden]')
    .replace(/[A-Za-z0-9+/_=-]{32,}/g, '[long]')
    .replace(/(Rage Prompt\/)[^/\n"'”]+/g, '$1[game]')
    .replace(/[“"‘'][^”"’'\n]{3,}[”"’']/g, '"…"');
}


// accounts: names and plans only. screen: which part of the app was open, never what was in it.
export async function diagnostics({ accounts = [], screen = '' } = {}) {
  const [macos, chip] = await Promise.all([OS.version(), OS.chipName()]), arch = process.arch;
  const d = {
    app: VERSION, system: OS.name, macos: macos || 'unknown', chip: chip || arch || 'unknown', node: process.version,
    ais: accounts.filter(a => a.installed && a.signedIn).map(a => ({ name: a.name, plan: a.key ? 'API key' : a.tier || 'not reported' })),
    screen: scrub(screen).replace(/[^\w ·:/-]/g, '').slice(0, 80),
    errors: lines.slice(-20).map(l => scrub(l).slice(0, 300)),
  };
  while (JSON.stringify(d).length > 6000 && d.errors.length) d.errors.shift(); // base64 of 6 KB stays under 8 KB
  return d;
}
