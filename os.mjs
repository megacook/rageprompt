// Everything that differs between macOS and Windows, in one place. The rest of the app calls OS.* and never asks which system it is on.
// platformFor(name, deps) builds either side; tests build the Windows one on a Mac with a fake runner and check the exact commands.
// Keys: the app never stores a key in a file, a log, the page or a save, and never puts one on a command line.
//   Mac: the Keychain, read by the shell that starts the tool (as before).
//   Windows: Credential Manager, read by a PowerShell child into this process's memory only, then handed to the one tool's environment.
import { spawn as nodeSpawn, execFile as nodeExecFile } from 'node:child_process';
import { readdirSync, statSync, existsSync, readFileSync, createWriteStream } from 'node:fs';
import { writeFile, rename, rm } from 'node:fs/promises';
import { homedir, release } from 'node:os';
import https from 'node:https';
import http from 'node:http';
import path from 'node:path';

const WHO = 'rage-prompt', svc = id => `rage-prompt-${id}`;
export const KEY_SHAPE = /^[A-Za-z0-9._-]{16,200}$/;
const okId = id => /^[a-z]+$/.test(id);
// A paid tool's web request: which URLs each key may be sent to, and in which header.
export const TOOL_API = {
  elevenlabs: { url: /^https:\/\/api\.elevenlabs\.io\/v1\/[a-z0-9/_-]+(\?[a-z0-9_=&]+)?$/i, header: 'xi-api-key: %s' },
  meshy: { url: /^https:\/\/api\.meshy\.ai\/openapi\/v2\/text-to-3d(\/[a-z0-9-]+)?$/i, header: 'Authorization: Bearer %s' },
};
const DEEPSEEK = /^https:\/\/api\.deepseek\.com\/[a-z/]+$/;
const newest = list => list.sort((a, b) => { for (let i = 0; i < 4; i++) if ((a.v[i] || 0) !== (b.v[i] || 0)) return (b.v[i] || 0) - (a.v[i] || 0); return 0; })[0] || null;
const nums = s => String(s).match(/\d+/g)?.map(Number) || [];

export function platformFor(name = process.platform, deps = {}) {
  const env = deps.env || process.env, HOME = deps.home || homedir();
  const execFile = deps.execFile || nodeExecFile, spawn = deps.spawn || nodeSpawn;
  const run = (cmd, args, opts = {}) => new Promise((ok, no) => execFile(cmd, args, { timeout: 60000, ...opts }, (e, out, err) => e ? no(Object.assign(e, { stderr: String(err || '') })) : ok(String(out))));
  return name === 'win32' ? windows({ env, HOME, execFile, spawn, run, deps }) : mac({ env, HOME, execFile, spawn, run, deps });
}

/* ---------------- macOS: exactly what the app did before this file existed ---------------- */
function mac({ env, HOME, execFile, spawn, run }) {
  const SEC = '/usr/bin/security';
  const sec = args => new Promise(r => execFile(SEC, args, { timeout: 8000 }, e => r(!e)));
  const keys = {
    has: id => sec(['find-generic-password', '-s', svc(id), '-a', WHO]), // without -w: the key itself never prints
    remove: id => sec(['delete-generic-password', '-s', svc(id), '-a', WHO]),
    save(id, key) {
      if (!okId(id) || !KEY_SHAPE.test(String(key))) return Promise.resolve(false);
      return new Promise(r => {
        const p = spawn(SEC, ['-i'], { stdio: ['pipe', 'ignore', 'ignore'] });
        p.on('close', async () => r(await keys.has(id))); p.on('error', () => r(false));
        p.stdin.end(`add-generic-password -U -a ${WHO} -s ${svc(id)} -l "Rage Prompt: ${id} key" -w "${key}"\n`);
      });
    },
    // Start a tool with the key in its environment, fetched by the shell that starts it, never by this app.
    spawnWithKey(id, envNames, bin, args, opts) {
      const set = envNames.map(n => `${n}="$K"`).join(' ');
      return spawn('/bin/sh', ['-c', `K="$(${SEC} find-generic-password -s ${svc(id)} -a ${WHO} -w 2>/dev/null)" || exit 41; ${set} exec "$0" "$@"`, bin, ...args], opts);
    },
    fetchWithKey(id, url) {
      if (!DEEPSEEK.test(url)) return Promise.resolve(null);
      return new Promise(r => execFile('/bin/sh', ['-c', `K="$(${SEC} find-generic-password -s ${svc(id)} -a ${WHO} -w 2>/dev/null)" || exit 41; printf 'Authorization: Bearer %s\\n' "$K" | /usr/bin/curl -sS -m 15 -H @- "$0"`, url], { timeout: 20000 }, (e, out) => { try { r(e ? null : JSON.parse(out)); } catch { r(null); } }));
    },
    callWithKey(id, { method = 'GET', url, body = null, out }) {
      const api = TOOL_API[id]; if (!api || !api.url.test(url) || !/^\/[^'"$`\\]+$/.test(out)) return Promise.resolve(0);
      const data = body == null ? '' : ` -H 'Content-Type: application/json' --data-binary "$2"`;
      const sh = `K="$(${SEC} find-generic-password -s ${svc(id)} -a ${WHO} -w 2>/dev/null)" || exit 41; printf '${api.header}\\n' "$K" | /usr/bin/curl -sS -m 170 -X "$1" -H @-${data} -o "$3" -w '%{http_code}' "$0"`;
      return new Promise(r => execFile('/bin/sh', ['-c', sh, url, method, body == null ? '' : JSON.stringify(body), out], { timeout: 180000 }, (e, code) => r(e ? 0 : +code || 0)));
    },
  };
  // The Claude desktop app keeps its own copy of Claude's coding tool in its data folder (once its Code tab has been used). Take the newest.
  function claudeFromDesktop() {
    const root = path.join(HOME, 'Library', 'Application Support', 'Claude', 'claude-code'), found = [];
    try {
      for (const v of readdirSync(root)) for (const h of readdirSync(path.join(root, v))) {
        const p = path.join(root, v, h, 'claude.app', 'Contents', 'MacOS', 'claude');
        try { const st = statSync(p); if (st.isFile() && st.mode & 0o100) found.push({ p, v: v.split('.').map(Number) }); } catch {}
      }
    } catch { return null; }
    return newest(found)?.p || null;
  }
  const BLENDERS = ['/Applications/Blender.app', path.join(HOME, 'Applications', 'Blender.app')];
  return {
    name: 'mac', keys,
    // Where AI tools are looked for. The ChatGPT desktop app carries its own copy of ChatGPT's coding tool.
    toolDirs: [`${HOME}/.local/bin`, `${HOME}/.grok/bin`, '/opt/homebrew/bin', '/usr/local/bin', '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin', '/usr/bin', '/bin'],
    binNames: bin => [bin],
    extraTool: bin => bin === 'claude' ? claudeFromDesktop() : null,
    command: (bin, args) => [bin, args], // what actually gets started for a found tool
    openUrl: url => run('/usr/bin/open', [url]),
    reveal: p => run('/usr/bin/open', ['-R', p]),
    async pickFolder(prompt) { // the native macOS folder picker; null if cancelled
      const say = String(prompt).replace(/["\\]/g, '');
      try {
        const out = await run('/usr/bin/osascript', ['-e', `tell me to activate`, '-e', `POSIX path of (choose folder with prompt "${say}" default location (path to documents folder))`], { timeout: 0 });
        return out.trim().replace(/\/$/, '') || null;
      } catch (e) { if (/-128|cancel/i.test(e.message + e.stderr)) return null; throw e; }
    },
    zipDir: (inner, zipPath) => run('/usr/bin/ditto', ['-c', '-k', '--norsrc', '--noextattr', '--keepParent', inner, zipPath]),
    untar: (file, dest, only = []) => run('/usr/bin/tar', ['-xzf', file, '-C', dest, ...only]),
    git: 'git',
    async blender() {
      const app = BLENDERS.find(p => existsSync(path.join(p, 'Contents', 'MacOS', 'Blender'))); if (!app) return null;
      let version = null; try { version = readFileSync(path.join(app, 'Contents', 'Info.plist'), 'utf8').match(/CFBundleShortVersionString<\/key>\s*<string>([^<]+)/)?.[1] || null; } catch {}
      return { bin: path.join(app, 'Contents', 'MacOS', 'Blender'), version };
    },
    studioMcp: () => env.RAGE_STUDIO_MCP || '/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP',
    async version() { return (await run('/usr/bin/sw_vers', ['-productVersion'], { timeout: 3000 }).catch(() => '')).trim(); },
    async chipName() { return (await run('/usr/sbin/sysctl', ['-n', 'machdep.cpu.brand_string'], { timeout: 3000 }).catch(() => '')).trim(); },
    installDir: path.join(HOME, 'Library', 'Application Support', 'Rage Prompt'),
    canHear: true,
    nodeBin: 'node', // node/<this> inside the install folder
    nodeDist: (v, arch) => ({ name: `node-v${v}-darwin-${arch}`, file: `node-v${v}-darwin-${arch}.tar.gz`, inside: `node-v${v}-darwin-${arch}/bin/node` }),
    shellFile: 'Rage Prompt.app/Contents/MacOS/Rage Prompt', // the part of the package that starts the app
  };
}

/* ---------------- Windows 10 and 11 ---------------- */
function windows({ env, HOME, execFile, spawn, run, deps }) {
  const SYS = env.SystemRoot || 'C:\\Windows', PS = path.win32.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const APPDATA = env.APPDATA || path.win32.join(HOME, 'AppData', 'Roaming'), LOCAL = env.LOCALAPPDATA || path.win32.join(HOME, 'AppData', 'Local');
  const PF = [env.ProgramFiles || 'C:\\Program Files', env['ProgramFiles(x86)']].filter(Boolean);
  const W = path.win32;
  // PowerShell script, passed encoded (so nothing in it is parsed by cmd.exe). A secret only ever travels on stdin or stdout.
  const ps = (script, opts = {}) => new Promise(r => {
    const p = spawn(PS, ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = ''; const limit = opts.timeout ?? 30000, t = limit ? setTimeout(() => p.kill(), limit) : null; // 0: no limit (the folder picker waits for the player)
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('error', () => { clearTimeout(t); r({ code: -1, out: '', err: 'powershell not found' }); });
    p.on('close', code => { clearTimeout(t); r({ code, out, err }); });
    p.stdin.on('error', () => {}); p.stdin.end(opts.input || '');
  });
  const CRED = `$ErrorActionPreference='Stop'
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class RPCred {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct CREDENTIAL { public int Flags; public int Type; public string TargetName; public string Comment; public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob; public int Persist; public int AttributeCount; public IntPtr Attributes; public string TargetAlias; public string UserName; }
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredWriteW(ref CREDENTIAL c, int flags);
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredReadW(string target, int type, int flags, out IntPtr c);
  [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredDeleteW(string target, int type, int flags);
  [DllImport("advapi32.dll")] static extern void CredFree(IntPtr p);
  public static bool Write(string t, string user, string label, string secret) {
    byte[] b = Encoding.Unicode.GetBytes(secret); IntPtr p = Marshal.AllocHGlobal(b.Length); Marshal.Copy(b, 0, p, b.Length);
    CREDENTIAL c = new CREDENTIAL(); c.Type = 1; c.TargetName = t; c.UserName = user; c.Comment = label; c.CredentialBlobSize = b.Length; c.CredentialBlob = p; c.Persist = 2;
    try { return CredWriteW(ref c, 0); } finally { for (int i = 0; i < b.Length; i++) Marshal.WriteByte(p, i, 0); Marshal.FreeHGlobal(p); }
  }
  public static string Read(string t) {
    IntPtr p; if (!CredReadW(t, 1, 0, out p)) return null;
    try { CREDENTIAL c = (CREDENTIAL)Marshal.PtrToStructure(p, typeof(CREDENTIAL)); return Marshal.PtrToStringUni(c.CredentialBlob, c.CredentialBlobSize / 2); } finally { CredFree(p); }
  }
  public static bool Delete(string t) { return CredDeleteW(t, 1, 0); }
}
"@
`;
  // The key, read into this process's memory for one use. Never logged, never written.
  const readKey = async id => { if (!okId(id)) return null; const r = await ps(`${CRED}$k=[RPCred]::Read('${svc(id)}'); if ($k -eq $null) { exit 41 }; [Console]::Out.Write($k)`); return r.code === 0 && r.out ? r.out : null; };
  // Tests only: send key requests to a local echo server instead of the real API. Set by whoever starts the app, never by the page.
  const testBase = env.RAGE_TEST_KEY_ECHO && /^http:\/\/127\.0\.0\.1:\d+$/.test(env.RAGE_TEST_KEY_ECHO) ? env.RAGE_TEST_KEY_ECHO : null;
  const request = (url, { method = 'GET', headers = {}, body = null, out = null, timeout = 170000 }) => new Promise(r => {
    let u = new URL(url); if (testBase) u = new URL(u.pathname + u.search, testBase);
    const lib = u.protocol === 'https:' ? https : http, data = body == null ? null : Buffer.from(JSON.stringify(body));
    const req = lib.request(u, { method, timeout, headers: { ...headers, ...(data ? { 'content-type': 'application/json', 'content-length': data.length } : {}) } }, res => {
      if (out) { const f = createWriteStream(out); res.pipe(f); f.on('finish', () => r({ code: res.statusCode })); f.on('error', () => r({ code: 0 })); }
      else { let s = ''; res.on('data', d => { s += d; }); res.on('end', () => r({ code: res.statusCode, text: s })); }
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => r({ code: 0 })); req.end(data || undefined);
  });
  const keys = {
    has: async id => okId(id) && (await ps(`${CRED}if ([RPCred]::Read('${svc(id)}') -eq $null) { exit 41 }`)).code === 0,
    remove: async id => okId(id) && (await ps(`${CRED}if (-not [RPCred]::Delete('${svc(id)}')) { exit 41 }`)).code === 0,
    async save(id, key) {
      if (!okId(id) || !KEY_SHAPE.test(String(key))) return false;
      const r = await ps(`${CRED}$k=[Console]::In.ReadLine(); if (-not [RPCred]::Write('${svc(id)}', '${WHO}', 'Rage Prompt: ${id} key', $k)) { exit 41 }`, { input: `${key}\n` });
      return r.code === 0 && keys.has(id);
    },
    // Windows has no shell to fetch the key inside, so it is read here and goes straight into that one process's environment.
    // Returns a promise of the child process (the caller awaits it).
    async spawnWithKey(id, envNames, bin, args, opts) {
      const k = await readKey(id); if (!k) throw new Error(`No ${id} key in Credential Manager`);
      const e = { ...(opts.env || env) }; for (const n of envNames) e[n] = k;
      const [file, all] = command(bin, args);
      return spawn(file, all, { ...opts, env: e, windowsHide: true });
    },
    async fetchWithKey(id, url) {
      if (!DEEPSEEK.test(url)) return null; const k = await readKey(id); if (!k) return null;
      const r = await request(url, { headers: { authorization: `Bearer ${k}` }, timeout: 15000 });
      try { return r.code === 200 ? JSON.parse(r.text) : null; } catch { return null; }
    },
    async callWithKey(id, { method = 'GET', url, body = null, out }) {
      const api = TOOL_API[id]; if (!api || !api.url.test(url) || !out || !W.isAbsolute(out) && !path.isAbsolute(out)) return 0;
      const k = await readKey(id); if (!k) return 0;
      const [h, v] = api.header.split(/:\s*/); return (await request(url, { method, body, out, headers: { [h.toLowerCase()]: v.replace('%s', k) } })).code || 0;
    },
  };
  // npm installs a tool as a .cmd shim that runs node with the tool's script. Starting a .cmd needs cmd.exe, which would re-read every
  // argument (prompts included), so the script is started with node directly instead. .exe files start as they are.
  function command(bin, args) {
    if (/\.cmd$/i.test(bin)) {
      try {
        const s = readFileSync(bin, 'utf8'), m = s.match(/"%(?:~)?dp0%?\\?([^"]+?\.(?:c|m)?js)"/i);
        if (m) { const js = W.join(W.dirname(bin), m[1]); const node = existsSync(W.join(W.dirname(bin), 'node.exe')) ? W.join(W.dirname(bin), 'node.exe') : (deps.node || process.execPath); return [node, [js, ...args]]; }
      } catch {}
    }
    return [bin, args];
  }
  const versions = dir => { try { return readdirSync(dir); } catch { return []; } };
  return {
    name: 'win', keys,
    // npm global shims, Claude's and Grok's own installers, winget's links, and the standalone installers' Programs folders.
    toolDirs: [W.join(HOME, '.local', 'bin'), W.join(HOME, '.grok', 'bin'), W.join(APPDATA, 'npm'), W.join(LOCAL, 'Microsoft', 'WinGet', 'Links'),
      W.join(LOCAL, 'Programs', 'claude'), W.join(LOCAL, 'Programs', 'codex'), W.join(LOCAL, 'Programs', 'grok'), ...PF.map(p => W.join(p, 'nodejs'))],
    binNames: bin => [`${bin}.exe`, `${bin}.cmd`],
    extraTool: () => null,
    command,
    // explorer.exe opens a link in the default browser without cmd.exe (so & and ^ in a link are never read as commands).
    openUrl: url => /^https?:\/\//.test(url) ? run(W.join(SYS, 'explorer.exe'), [url]).catch(() => {}) : Promise.reject(new Error('not a web link')),
    reveal: p => run(W.join(SYS, 'explorer.exe'), [`/select,${p}`]).catch(() => {}), // explorer exits 1 even when it worked
    async pickFolder(prompt) {
      const say = String(prompt).replace(/['\r\n]/g, '');
      const r = await ps(`Add-Type -AssemblyName System.Windows.Forms; $d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = '${say}'; $d.RootFolder = 'MyComputer'; $d.SelectedPath = [Environment]::GetFolderPath('MyDocuments'); $d.ShowNewFolderButton = $true
$w = New-Object System.Windows.Forms.Form; $w.TopMost = $true; if ($d.ShowDialog($w) -eq 'OK') { [Console]::Out.Write($d.SelectedPath) }`, { timeout: 0 });
      return r.out.trim().replace(/[\\/]$/, '') || null;
    },
    // Windows 10+ ships bsdtar as tar.exe; -a picks the format from the .zip name. -C and the folder name keep the folder inside the zip.
    zipDir: (inner, zipPath) => run(W.join(SYS, 'System32', 'tar.exe'), ['-a', '-c', '-f', zipPath, '-C', W.dirname(inner), W.basename(inner)]),
    untar: (file, dest, only = []) => run(W.join(SYS, 'System32', 'tar.exe'), ['-xf', file, '-C', dest, ...only]),
    // The installer puts a portable Git (MinGit) beside the app; fall back to one on the PATH.
    get git() { const g = W.join(LOCAL, 'Rage Prompt', 'mingit', 'cmd', 'git.exe'); return existsSync(g) ? g : 'git.exe'; },
    async blender() {
      const found = [];
      for (const pf of PF) { const root = W.join(pf, 'Blender Foundation'); for (const d of versions(root)) { const exe = W.join(root, d, 'blender.exe'); if (existsSync(exe)) found.push({ p: exe, v: nums(d), name: d.replace(/^Blender\s*/i, '') }); } }
      const b = newest(found); return b ? { bin: b.p, version: b.name || null } : null;
    },
    studioMcp() { // Roblox keeps each Studio version in its own folder; take the newest one that has the MCP server
      if (env.RAGE_STUDIO_MCP) return env.RAGE_STUDIO_MCP;
      const root = W.join(LOCAL, 'Roblox', 'Versions'), found = [];
      for (const d of versions(root)) { const exe = W.join(root, d, 'StudioMCP.exe'); try { found.push({ p: exe, t: statSync(exe).mtimeMs }); } catch {} }
      return found.sort((a, b) => b.t - a.t)[0]?.p || W.join(root, 'StudioMCP.exe');
    },
    async version() { const r = deps.release ? deps.release() : release(), b = nums(r); return b[2] >= 22000 ? '11.0' : '10.0'; }, // Windows 11 still reports 10.0.x; its builds start at 22000
    async chipName() { return env.PROCESSOR_IDENTIFIER || ''; },
    installDir: W.join(LOCAL, 'Rage Prompt'),
    canHear: false, // the microphone comes later on Windows
    nodeBin: 'node.exe',
    nodeDist: (v, arch) => ({ name: `node-v${v}-win-${arch}`, file: `node-v${v}-win-${arch}.zip`, inside: `node-v${v}-win-${arch}/node.exe` }),
    shellFile: 'win/launch.ps1',
  };
}

// Save a file whole or not at all: write a copy with its own name, then swap it in. A crash or a second save at the same
// moment never leaves a half-written file. Windows may briefly refuse the swap while something reads the file: try again.
let tmpN = 0;
export async function writeAtomic(file, data) {
  const t = `${file}.${process.pid}.${++tmpN}.tmp`;
  await writeFile(t, data);
  for (let i = 0; ; i++) {
    try { return await rename(t, file); }
    catch (e) { if (i >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) { await rm(t, { force: true }).catch(() => {}); throw e; } await new Promise(r => setTimeout(r, 40 * (i + 1))); }
  }
}

export const OS = platformFor();
