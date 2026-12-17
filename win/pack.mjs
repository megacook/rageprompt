// Makes the Windows download: win/out/rageprompt-win.zip and win/out/install.ps1 (with the package's fingerprint filled in),
// plus win/out/rageprompt-win-<v>.zip and win/out/feed-win.json, the "win" entry of the update feed.
// Runs on a Mac (for a release) or on Windows (the CI self-test). It never includes games/, data/, site/ or engine-trial/,
// and none of the Mac-only parts (the Mac app, the Mac voice helper).
//   node win/pack.mjs
import { cpSync, mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
const R = path.resolve(import.meta.dirname, '..'), OUT = path.join(R, 'win', 'out'), SITE = 'https://rageprompt.si';
const version = readFileSync(path.join(R, 'VERSION'), 'utf8').trim();
const S = mkdtempSync(path.join(tmpdir(), 'rage-win-'));
try {
  for (const f of ['server.mjs', 'ais.mjs', 'rules.mjs', 'keys.mjs', 'library.mjs', 'places.mjs', 'tools.mjs', 'help.mjs', 'updater.mjs', 'migrate.mjs', 'stats.mjs', 'os.mjs', 'models.json', 'VERSION']) copyFileSync(path.join(R, f), path.join(S, f));
  cpSync(path.join(R, 'migrations'), path.join(S, 'migrations'), { recursive: true });
  mkdirSync(path.join(S, 'roblox')); copyFileSync(path.join(R, 'roblox', 'studio.mjs'), path.join(S, 'roblox', 'studio.mjs'));
  mkdirSync(path.join(S, 'voice')); copyFileSync(path.join(R, 'voice', 'ears.mjs'), path.join(S, 'voice', 'ears.mjs'));
  cpSync(path.join(R, 'ui'), path.join(S, 'ui'), { recursive: true, filter: p => !/[\\/](designs|\.DS_Store)$/.test(p) });
  cpSync(path.join(R, 'vendor'), path.join(S, 'vendor'), { recursive: true, filter: p => !/\.DS_Store$/.test(p) });
  mkdirSync(path.join(S, 'win')); for (const f of ['launch.ps1', 'start.ps1', 'uninstall.ps1', 'icon.ico']) copyFileSync(path.join(R, 'win', f), path.join(S, 'win', f));
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  const zip = path.join(OUT, 'rageprompt-win.zip'), names = readdirSync(S);
  if (process.platform === 'win32') execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, '-C', S, ...names]);
  else execFileSync('/usr/bin/zip', ['-q', '-r', '-X', zip, ...names], { cwd: S });
} finally { rmSync(S, { recursive: true, force: true }); }
const bytes = readFileSync(path.join(OUT, 'rageprompt-win.zip')), sha256 = createHash('sha256').update(bytes).digest('hex');
const inst = readFileSync(path.join(R, 'win', 'install.ps1'), 'utf8');
writeFileSync(path.join(OUT, 'install.ps1'), inst.replace('{{APP_SHA}}', sha256).replace(/\r?\n/g, '\r\n'));
const name = `rageprompt-win-${version}.zip`; copyFileSync(path.join(OUT, 'rageprompt-win.zip'), path.join(OUT, name));
// The feed's Windows entry, with the Node version and fingerprints the installer pins (one place to change them).
const pick = re => inst.match(re)?.[1];
const node = { version: pick(/\$NodeV = '([\d.]+)'/), sha256: { x64: pick(/x64 = '([0-9a-f]{64})'; arm64/), arm64: pick(/arm64 = '([0-9a-f]{64})' }\s*\n\$GitV/) } };
if (!node.version || !node.sha256.x64 || !node.sha256.arm64) throw new Error('could not read the Node fingerprints from install.ps1');
writeFileSync(path.join(OUT, 'feed-win.json'), JSON.stringify({ version, win: { url: `${SITE}/download/${name}`, sha256, size: bytes.length, node } }, null, 2) + '\n');
console.log(`Made win/out/rageprompt-win.zip (${(bytes.length / 1e6).toFixed(1)} MB), fingerprint ${sha256}`);
