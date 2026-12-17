// Anonymous app usage stats from the Rage Prompt app. POST one event or {events:[...]} (max 50) -> GA4 Measurement Protocol.
// Event: { id: install uuid, v: "0.3.0", os: "15.2", chip: "arm64"|"x64", platform?: "mac"|"win" (missing = mac), event: <allow-listed>, props: {...allow-listed} }.
// Needs GA4_API_SECRET in Netlify's environment; without it answers 204 and sends nothing. Never log it. Never forwards the sender's IP or sets user_id.
const MID = 'G-56682W1D4E';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VER = /^\d{1,3}\.\d{1,3}\.\d{1,4}$/, OS = /^\d{1,2}(\.\d{1,5}){0,2}$/; // macOS 26.6, Windows 10.0.26100
const VENDORS = ['claude', 'chatgpt', 'grok', 'gemini', 'deepseek'], PLATFORMS = ['browser', 'phone', 'steam', 'pass', 'roblox', 'unsure'];
const one = list => v => list.includes(v) ? v : undefined;
const int = (lo, hi) => v => Number.isInteger(v) && v >= lo && v <= hi ? v : undefined;
const num = (lo, hi) => v => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v * 10) / 10 : undefined;
const bool = v => typeof v === 'boolean' ? (v ? 1 : 0) : undefined;
const vendorList = v => Array.isArray(v) && v.length <= 5 && v.every(x => VENDORS.includes(x)) ? [...new Set(v)].sort().join(',') : undefined;
const slug = v => typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : undefined;
const ver = v => typeof v === 'string' && VER.test(v) ? v : undefined;
// Allowed props per event. Anything not listed, or of the wrong type, is dropped.
const EVENTS = {
  first_open: {}, app_open: {}, active_day: {},
  ais_connected: { count: int(0, 5), vendors: vendorList },
  game_created: { platform: one(PLATFORMS), team_size: int(1, 8) },
  build_started: { platform: one(PLATFORMS), kind: one(['first', 'change']) },
  build_finished: { platform: one(PLATFORMS), kind: one(['first', 'change']), ok: bool, minutes: num(0, 600), turns: int(0, 500), tests_passed: int(0, 100), tests_total: int(0, 100) },
  fix_round: { platform: one(PLATFORMS), round: int(1, 20) },
  cover_made: { kept: bool },
  limit_hit: { vendor: one(VENDORS) },
  update_installed: { from_version: ver },
  help_opened: { page: slug },
  tool_connected: { tool: one(['blender', 'elevenlabs', 'meshy']) },
};

const hits = new Map();
const over = (k, max) => { const now = Date.now(), l = (hits.get(k) || []).filter(t => now - t < 3600e3); l.push(now); hits.set(k, l); if (hits.size > 20000) hits.clear(); return l.length > max; };
const reply = (status, body) => new Response(body ? JSON.stringify(body) : null, { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function clean(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const spec = EVENTS[e.event];
  if (!spec || typeof e.id !== 'string' || !UUID.test(e.id) || !VER.test(String(e.v)) || !OS.test(String(e.os)) || !['arm64', 'x64'].includes(e.chip) || ![undefined, 'mac', 'win'].includes(e.platform)) return null;
  const params = { app_version: e.v, app_os: e.os, app_chip: e.chip, app_platform: e.platform || 'mac', engagement_time_msec: 1 };
  const props = e.props && typeof e.props === 'object' && !Array.isArray(e.props) ? e.props : {};
  for (const [k, check] of Object.entries(spec)) { const v = check(props[k]); if (v !== undefined) params[k] = v; }
  return { id: e.id.toLowerCase(), name: 'app_' + e.event, params };
}

export default async req => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'method' });
  const raw = await req.text();
  if (raw.length > 20000) return reply(413, { ok: false, error: 'size' });
  let b; try { b = JSON.parse(raw); } catch { return reply(400, { ok: false, error: 'json' }); }
  const list = Array.isArray(b) ? b : Array.isArray(b?.events) ? b.events : [b];
  if (!list.length || list.length > 50) return reply(400, { ok: false, error: 'count' });
  const good = list.map(clean).filter(Boolean);
  if (!good.length) return reply(400, { ok: false, error: 'events' });

  const secret = process.env.GA4_API_SECRET;
  if (!secret) return reply(204);

  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (over('ip:' + ip, 2000)) return reply(429, { ok: false, error: 'busy' });
  const byId = new Map();
  for (const e of good) { if (!byId.has(e.id)) byId.set(e.id, []); byId.get(e.id).push({ name: e.name, params: e.params }); }
  let sent = 0;
  try {
    for (const [id, events] of byId) {
      if (over('id:' + id, 300)) continue;
      for (let i = 0; i < events.length; i += 25) { // GA4 takes at most 25 events per request
        const r = await fetch(`https://www.google-analytics.com/mp/collect?measurement_id=${MID}&api_secret=${encodeURIComponent(secret)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_id: id, non_personalized_ads: true, events: events.slice(i, i + 25) }) });
        if (r.ok) sent += Math.min(25, events.length - i); else console.error('ping: ga4', r.status);
      }
    }
  } catch (e) { console.error('ping: failed', e.name); return reply(502, { ok: false, error: 'failed' }); }
  return reply(202, { ok: true, accepted: sent, dropped: list.length - good.length });
};

// Netlify rate limit, per IP, across all instances (the in-memory limits above stay as a second check).
export const config = { path: '/api/ping', rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 60 } };
