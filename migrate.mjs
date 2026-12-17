// Brings data/ up to the format this version understands, once, on start. See migrations/README.md.
import { readdir, readFile, writeFile, mkdir, copyFile, stat } from 'node:fs/promises';
import path from 'node:path';

const DIR = new URL('./migrations/', import.meta.url);
export async function migrate(data, { onBackup } = {}) {
  const steps = (await readdir(DIR).catch(() => [])).map(f => f.match(/^(\d{3})-[\w-]+\.mjs$/)).filter(Boolean).map(m => ({ n: Number(m[1]), file: m[0] })).sort((a, b) => a.n - b.n);
  const latest = Math.max(1, ...steps.map(s => s.n)), metaFile = path.join(data, 'meta.json');
  let meta = {}; try { meta = JSON.parse(await readFile(metaFile, 'utf8')); } catch {}
  const now = Number(meta.dataVersion) || 1;
  if (now > latest) { console.warn(`Saved data is format ${now}, newer than this version knows (${latest}). Leaving it as it is.`); return { from: now, to: now }; }
  const todo = steps.filter(s => s.n > now);
  if (todo.length) {
    const backup = path.join(data, 'trash', `migration-${new Date().toISOString().replace(/[:.]/g, '-')}`);
    await mkdir(backup, { recursive: true });
    for (const f of await readdir(data)) if (f.endsWith('.json') && (await stat(path.join(data, f))).isFile()) await copyFile(path.join(data, f), path.join(backup, f));
    await onBackup?.(backup, now);
    for (const s of todo) { await (await import(new URL(s.file, DIR))).default(data); meta.dataVersion = s.n; await writeFile(metaFile, JSON.stringify(meta)); console.log(`Saved data updated to format ${s.n}`); }
  }
  if (meta.dataVersion !== Math.max(now, latest)) { meta.dataVersion = Math.max(now, latest); await writeFile(metaFile, JSON.stringify(meta)); }
  return { from: now, to: meta.dataVersion };
}
