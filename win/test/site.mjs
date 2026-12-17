// The self-test's stand-in for rageprompt.si: serves a folder (install.ps1, download/, version.json) and takes /api/ping.
// It also answers key requests (RAGE_TEST_KEY_ECHO), saying back only whether the expected header arrived, never the key.
//   node site.mjs <folder> <port>
import http from 'node:http';
import { readFile, appendFile } from 'node:fs/promises';
import path from 'node:path';
const [dir, port] = [path.resolve(process.argv[2]), +process.argv[3]];
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/api/ping') { let b = ''; for await (const c of q) b += c; await appendFile(path.join(dir, 'pings.jsonl'), b + '\n'); return r.writeHead(204).end(); }
  if (u.pathname.startsWith('/openapi/') || u.pathname.startsWith('/v1/')) { // the key echo
    let b = ''; for await (const c of q) b += c;
    const auth = q.headers.authorization || q.headers['xi-api-key'] || '';
    return r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ method: q.method, path: u.pathname, gotKey: auth.endsWith('sk-selftest-0123456789abcdef'), body: b ? JSON.parse(b) : null }));
  }
  const f = path.join(dir, path.normalize(decodeURIComponent(u.pathname)).replace(/^([\\/]\.\.)+/, ''));
  if (!f.startsWith(dir)) return r.writeHead(403).end();
  try { const data = await readFile(f); r.writeHead(200, { 'cache-control': 'no-store' }).end(data); } catch { r.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`test site on ${port}: ${dir}`));
