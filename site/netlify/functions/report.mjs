// Help centre contact form. POST {email, type, subject, message, expected, diagnostics, website, t} -> one email to SUPPORT_TO via Resend.
// It never emails the address typed into the form (that would let anyone use it to send mail): replies go out by hand, via reply-to.
// Needs RESEND_API_KEY and SUPPORT_TO in Netlify's environment; without either it answers 503 ("Contact isn't open yet"). Never log either value.
const API = 'https://api.resend.com';
const UA = 'rageprompt-report/1.0';
const FROM = 'Rage Prompt <help@rageprompt.si>';
const TYPES = ['bug', 'question', 'idea'];
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

// 5 reports per IP per hour, per warm function instance. Netlify's own limit (config below) holds across instances.
const hits = new Map();
const limited = ip => {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60 * 60 * 1000);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
};

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const clean = (s, max) => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, max);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ticket = () => { const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', b = crypto.getRandomValues(new Uint8Array(4)); return 'RP-' + [...b].map(x => A[x % A.length]).join(''); };

// Diagnostics come from the app already stripped. Strip again: no keys, emails, user paths or long blobs.
function scrub(d) {
  return clean(d, 20000)
    .replace(/(sk|re|pk|rk|xai|AIza|gh[pousr])[-_A-Za-z0-9]{12,}/g, '[key removed]')
    .replace(/\b(Bearer|token|key|secret|password)\b\s*[:=]?\s*\S{8,}/gi, '$1 [removed]')
    .replace(/[^\s@<>"']+@[^\s@<>"']+\.[A-Za-z]{2,}/g, '[email removed]')
    .replace(/\/Users\/[^/\s"']+/g, '/Users/[user]')
    .replace(/[A-Za-z0-9+/=_-]{120,}/g, '[long text removed]');
}

async function send(key, mail) {
  const r = await fetch(`${API}/emails`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'User-Agent': UA }, body: JSON.stringify(mail) });
  let detail = ''; if (!r.ok) try { detail = (await r.json()).message || ''; } catch {}
  return { ok: r.ok, status: r.status, detail };
}

export default async req => {
  if (req.method !== 'POST') return reply(405, { ok: false, error: 'method' });
  const key = process.env.RESEND_API_KEY, to = process.env.SUPPORT_TO;
  if (!key || !to) return reply(503, { ok: false, error: 'closed' });

  const raw = await req.text();
  if (raw.length > 40000) return reply(413, { ok: false, error: 'size' });
  let b; try { b = JSON.parse(raw); } catch { return reply(400, { ok: false, error: 'form' }); }
  if (b.website || !(Number(b.t) >= 3000)) return reply(200, { ok: true, ticket: ticket() }); // honeypot, or filled in under 3 seconds: a bot

  const email = clean(b.email, 254).toLowerCase(), type = TYPES.includes(b.type) ? b.type : '';
  const subject = clean(b.subject, 140).replace(/\n/g, ' '), message = clean(b.message, 10000);
  const expected = type === 'bug' ? clean(b.expected, 10000) : '', diag = b.diagnostics ? scrub(b.diagnostics) : '';
  if (!EMAIL.test(email)) return reply(400, { ok: false, error: 'email' });
  if (!type) return reply(400, { ok: false, error: 'type' });
  if (!subject || !message) return reply(400, { ok: false, error: 'empty' });

  const ip = req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'unknown';
  if (limited(ip)) return reply(429, { ok: false, error: 'busy' });

  const id = ticket();
  const parts = [['From', email], ['Type', type], ['What happened', message], ...(expected ? [['What they expected', expected]] : []), ...(diag ? [['Diagnostics (from the app, shown to the user before sending)', diag]] : [])];
  try {
    const main = await send(key, { from: FROM, to: [to], reply_to: email, subject: `[${type}] ${subject} (${id})`,
      text: parts.map(([k, v]) => `${k}:\n${v}`).join('\n\n') + `\n\nTicket ${id}`,
      html: parts.map(([k, v]) => `<p><b>${esc(k)}</b></p><pre style="white-space:pre-wrap;font:14px/1.5 ui-monospace,Menlo,monospace">${esc(v)}</pre>`).join('') + `<p>Ticket ${id}</p>` });
    if (!main.ok) { console.error('report: resend', main.status); return reply(main.status === 429 ? 429 : 502, { ok: false, error: main.status === 429 ? 'busy' : 'failed' }); }
    return reply(200, { ok: true, ticket: id });
  } catch (e) {
    console.error('report:', e.message);
    return reply(502, { ok: false, error: 'failed' });
  }
};

// Netlify rate limit, per visitor IP, across all instances: 5 per minute.
export const config = { path: '/api/report', rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 5 } };
