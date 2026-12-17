// Anonymous usage stats: whether the app is used, never what is in it.
// Sends small events to rageprompt.si/api/ping, which forwards them without the IP address.
// Each event: { id (a random install id), v (app version), os ("15.2"), chip ("arm64"/"x64"), event, props }.
// Never sent: prompts, chat, game names or files, paths, emails, account names, keys, model output.
// Only the installed app sends. Off in the Help menu ("Share anonymous usage stats"); when off, nothing is sent and the queue is dropped.
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import https from 'node:https';
import http from 'node:http';
import path from 'node:path';
import { OS, writeAtomic } from './os.mjs';

const SITE = process.env.RAGE_SITE || 'https://rageprompt.si', EVERY = 60e3, CAP = 200, BATCH = 50;
const VENDORS = ['claude', 'chatgpt', 'grok', 'gemini', 'deepseek'], PLATFORMS = ['browser', 'phone', 'steam', 'pass', 'roblox', 'unsure'], TOOLS = ['blender', 'elevenlabs', 'meshy'];
const int = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));
const plat = p => PLATFORMS.includes(p) ? p : 'unsure';
// Every event's props, cut down to exactly what the receiver accepts. Anything else is dropped here, before it can leave.
const SHAPE = {
  first_open: () => ({}), app_open: () => ({}), active_day: () => ({}),
  ais_connected: p => { const vendors = [...new Set(p.vendors)].filter(v => VENDORS.includes(v)).sort(); return { count: vendors.length, vendors }; },
  game_created: p => ({ platform: plat(p.platform), team_size: int(p.team_size, 1, 8) }),
  build_started: p => ({ platform: plat(p.platform), kind: p.kind === 'first' ? 'first' : 'change' }),
  build_finished: p => ({ platform: plat(p.platform), kind: p.kind === 'first' ? 'first' : 'change', ok: !!p.ok, minutes: +(Math.round(Math.max(0, Number(p.ms) || 0) / 10e3) / 6).toFixed(2), turns: int(p.turns, 0, 999), tests_passed: int(p.tests_passed, 0, 999), tests_total: int(p.tests_total, 0, 999) }),
  fix_round: p => ({ platform: plat(p.platform), round: int(p.round, 1, 20) }),
  cover_made: p => ({ kept: !!p.kept }),
  limit_hit: p => VENDORS.includes(p.vendor) ? { vendor: p.vendor } : null,
  update_installed: p => /^\d+\.\d+\.\d+$/.test(p.from_version || '') ? { from_version: p.from_version } : null,
  help_opened: p => /^[a-z0-9-]{1,40}$/.test(p.page || '') ? { page: p.page } : null,
  tool_connected: p => TOOLS.includes(p.tool) ? { tool: p.tool } : null,
};
export const STAT_EVENTS = Object.keys(SHAPE);

export function stats({ root, version, installed }) {
  const FILE = path.join(root, 'data', 'stats.json');
  let s = { on: true }, queue = [], base = null, timer = null, sending = false;
  const save = () => writeAtomic(FILE, JSON.stringify(s)).catch(() => {});
  const today = () => new Date().toLocaleDateString('en-CA'); // the person's own calendar day

  function track(event, props = {}) {
    if (!installed || s.on === false || !base || !SHAPE[event]) return;
    const p = SHAPE[event](props || {}); if (!p) return;
    if (s.day !== today() && event !== 'active_day') { s.day = today(); save(); track('active_day'); }
    queue.push({ ...base, event, props: p });
    if (queue.length > CAP) queue.splice(0, queue.length - CAP);
  }

  function post(events) {
    return new Promise(ok => {
      const body = JSON.stringify({ events }), u = new URL('/api/ping', SITE), lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(u, { method: 'POST', timeout: 5000, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), 'user-agent': `RagePrompt/${version}` } }, res => { res.resume(); ok(res.statusCode); });
      req.on('timeout', () => req.destroy()); req.on('error', () => ok(0)); req.end(body);
    });
  }
  async function flush() {
    if (sending || !queue.length || s.on === false) return;
    sending = true;
    try {
      while (queue.length && s.on !== false) {
        const batch = queue.slice(0, BATCH), code = await post(batch);
        if (code === 0 || code === 429 || code >= 500) break; // offline or busy: keep them for the next try (the queue is capped)
        queue.splice(0, batch.length); // sent, or refused as malformed (400): either way never resent
      }
    } finally { sending = false; }
  }

  return {
    async start() {
      try { s = { on: true, ...JSON.parse(await readFile(FILE, 'utf8')) }; } catch {}
      if (!installed) return;
      const fresh = !/^[0-9a-f-]{36}$/.test(s.id || ''); if (fresh) { s.id = randomUUID(); await save(); }
      const os = await OS.version();
      base = { id: s.id, v: version, os: (os.match(/^\d+(\.\d+)?/) || ['0'])[0], chip: process.arch === 'arm64' ? 'arm64' : 'x64', ...(OS.name === 'win' ? { platform: 'win' } : {}) }; // Mac sends no platform field yet: older site versions reject unknown fields
      if (fresh) track('first_open');
      track('app_open');
      timer = setInterval(flush, EVERY); timer.unref();
      setTimeout(flush, 5000).unref();
    },
    track, flush,
    on: () => s.on !== false,
    async set(on) { s.on = !!on; if (!s.on) queue = []; await save(); },
    // The connected set: sent only when it changes.
    accounts(vendors) { const k = [...new Set(vendors)].filter(v => VENDORS.includes(v)).sort().join(','); if (!base || k === s.ais) return; s.ais = k; save(); track('ais_connected', { vendors: k ? k.split(',') : [] }); },
    tools(ready) { const have = new Set(s.tools || []); for (const t of ready.filter(t => TOOLS.includes(t))) if (!have.has(t)) { have.add(t); track('tool_connected', { tool: t }); } if (base) { s.tools = [...have]; save(); } },
  };
}
