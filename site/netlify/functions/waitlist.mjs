// Pass / Pro waiting list. POST {email, plan: 'pass'|'pro'} -> adds the email to the matching Resend segment.
// Needs RESEND_API_KEY in Netlify's environment. Without it, answers 503 so the form can say "Sign-ups open shortly".
const SEGMENTS = { pass: 'Rage Prompt Pass waiting list', pro: 'Rage Prompt Pro waiting list' };
const API = 'https://api.resend.com';
const UA = 'rageprompt-waitlist/1.0';
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

// Light rate limit: per IP, per warm function instance. Good enough to stop a form being hammered.
const hits = new Map();
const limited = ip => {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 10 * 60 * 1000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
};

let segIds = null; // name -> id, cached while the instance is warm
async function segmentId(key, name) {
  if (!segIds) {
    segIds = {}; let after = '';
    for (let page = 0; page < 10; page++) {
      const r = await fetch(`${API}/segments?limit=100${after ? `&after=${after}` : ''}`, { headers: { Authorization: `Bearer ${key}`, 'User-Agent': UA } });
      if (!r.ok) { segIds = null; throw new Error(`segments ${r.status}`); }
      const j = await r.json();
      for (const s of j.data || []) segIds[s.name] = s.id;
      if (!j.has_more || !j.data?.length) break;
      after = j.data[j.data.length - 1].id;
    }
  }
  return segIds[name];
}

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default async req => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'method' });
  const key = process.env.RESEND_API_KEY;
  if (!key) return reply(503, { ok: false, error: 'soon' });

  let body; try { body = await req.json(); } catch { return reply(400, { ok: false, error: 'email' }); }
  if (body.website || !(Number(body.t) >= 2000)) return reply(200, { ok: true }); // honeypot, or sent within 2 seconds of the page opening: a bot
  const email = String(body.email || '').trim().toLowerCase(), plan = body.plan === 'pro' ? 'pro' : 'pass';
  if (email.length > 254 || !EMAIL.test(email)) return reply(400, { ok: false, error: 'email' });

  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (limited(ip)) return reply(429, { ok: false, error: 'busy' });

  try {
    const seg = await segmentId(key, SEGMENTS[plan]);
    if (!seg) { console.error('waitlist: segment not found', SEGMENTS[plan]); return reply(503, { ok: false, error: 'soon' }); }
    const h = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': UA };
    const r = await fetch(`${API}/contacts`, { method: 'POST', headers: h, body: JSON.stringify({ email, unsubscribed: false, segments: [{ id: seg }] }) });
    if (!r.ok) {
      // Most likely the contact already exists (e.g. on the other list): add it to this segment directly.
      const r2 = await fetch(`${API}/contacts/${encodeURIComponent(email)}/segments/${seg}`, { method: 'POST', headers: h });
      if (!r2.ok) { console.error('waitlist: resend', r.status, r2.status); return reply(r2.status === 429 ? 429 : 502, { ok: false, error: r2.status === 429 ? 'busy' : 'failed' }); }
    }
    return reply(200, { ok: true, plan });
  } catch (e) {
    console.error('waitlist:', e.message);
    return reply(502, { ok: false, error: 'failed' });
  }
};

// Netlify rate limit, per visitor IP, across all instances: 5 per minute.
export const config = { path: '/api/waitlist', rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 5 } };
