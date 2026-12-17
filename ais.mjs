// Every AI Rage Prompt can talk to. Each one runs through its own official command-line tool,
// signed in by the person using it. We never see or store a password or a key.
import { spawn, execFile, execFileSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { OS } from './os.mjs';
import path from 'node:path';
import { STUDIO_MCP, SERVER, READ_TOOLS, WRITE_TOOLS } from './roblox/studio.mjs';
import { hasKey, spawnWithKey, fetchWithKey } from './keys.mjs';

const HOME = homedir();
// The ChatGPT desktop app carries its own copy of ChatGPT's coding tool, so people with the app already have it.
const DIRS = OS.toolDirs;
const ENV = { ...process.env, PATH: [...DIRS, process.env.PATH].join(path.delimiter) };
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT']) delete ENV[k];

async function find(bin) {
  for (const d of DIRS) for (const n of OS.binNames(bin)) { const p = path.join(d, n); try { await access(p); return p; } catch {} }
  return OS.extraTool(bin);
}
const run = (cmd, args, timeout = 8000) => new Promise(r =>
  execFile(...OS.command(cmd, args), { env: ENV, timeout, windowsHide: true }, (err, out, errout) => r({ ok: !err, out: String(out) + String(errout) })));

// account: who pays. Seats on one account share one allowance.
export const ACCOUNTS = {
  claude: {
    name: 'Claude', bin: 'claude',
    async signedIn(bin) { try { const j = JSON.parse((await run(bin, ['auth', 'status'])).out); tiers.claude = nice(j.planTier || j.subscriptionType); return !!j.loggedIn; } catch { return false; } },
    login: ['auth', 'login'], get: 'https://claude.com/product/claude-code', join: 'https://claude.ai/', plan: 'Needs a paid Claude plan',
  },
  chatgpt: {
    name: 'ChatGPT', bin: 'codex',
    async signedIn(bin) { const r = await run(bin, ['login', 'status']); return r.ok && /\blogged in\b/i.test(r.out) && !/not logged in/i.test(r.out); }, // "Not logged in" also contains "logged in"
    login: ['login'], get: 'https://chatgpt.com/download', join: 'https://chatgpt.com/', plan: 'Needs a ChatGPT plan',
  },
  grok: {
    name: 'Grok', bin: 'grok',
    async signedIn(bin) { const r = await run(bin, ['models']); return r.ok && !/not authenticated|not signed in|not logged in|log ?in first/i.test(r.out); }, // an error is never a sign-in
    login: ['login', '--oauth'], get: 'https://x.ai/cli', join: 'https://accounts.x.ai/', plan: 'Needs SuperGrok or a key from xAI',
  },
  // Google's own Gemini CLI. Since June 2026 it needs a Gemini API key or a Code Assist licence (Google's free sign-in moved to another tool).
  gemini: {
    name: 'Gemini', bin: 'gemini', key: true,
    async signedIn() { status.gemini.viaKey = await hasKey('gemini'); let oauth = false; try { await access(path.join(HOME, '.gemini', 'oauth_creds.json')); oauth = true; } catch {} return status.gemini.viaKey || oauth || !!process.env.GEMINI_API_KEY; },
    login: null, get: 'https://github.com/google-gemini/gemini-cli#-installation', join: 'https://aistudio.google.com/apikey', plan: 'Needs a key from Google. Google charges per use beyond its free amount',
  },
  // DeepSeek has no sign-in tool: its own Anthropic-compatible service runs through the Claude Code tool, with the person's key from the Keychain.
  deepseek: {
    name: 'DeepSeek', bin: 'claude', key: true,
    async signedIn() { return hasKey('deepseek'); },
    login: null, get: 'https://claude.com/product/claude-code', join: 'https://platform.deepseek.com/', plan: 'Paid per use with DeepSeek credit. Very cheap',
  },
};

/* Seats: one per model. The full list lives in models.json, the same for every player whatever their plan,
   so nobody is shown less than exists. Models a person's own tool reports are merged in too, so new releases appear. */
const CATALOGUE = JSON.parse(readFileSync(new URL('./models.json', import.meta.url), 'utf8'));
export const SEATS = {}, ALIASES = CATALOGUE.aliases || {}, COMPANIES = {};
const addSeat = (account, m, extra = {}) => {
  if (!m?.id || SEATS[m.id] || !/^[a-z0-9][a-z0-9.-]{1,48}$/.test(m.model || '')) return;
  const n = Object.values(SEATS).filter(x => x.account === account).length;
  SEATS[m.id] = { name: String(m.name || m.model).slice(0, 28), account, model: m.model, about: String(m.about || '').slice(0, 70), plan: m.plan || null, order: n, ...extra };
};
for (const [account, c] of Object.entries(CATALOGUE.companies)) { COMPANIES[account] = c.name; for (const m of c.models) addSeat(account, m); }
const seatId = model => model.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pretty = model => model.replace(/^gpt-/i, 'GPT-').replace(/-/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/^GPT (\d)/, 'GPT-$1');
// New models from a person's own tool: added after the known ones, never replacing them.
export function learnModels(account, list) {
  let added = 0;
  for (const m of list) for (const s of Object.values(SEATS)) if (s.account === account && s.model === m.model) s.listed = true; // the account's own tool offers it
  for (const m of list) { const id = seatId(m.model); if (Object.values(SEATS).some(s => s.account === account && s.model === m.model) || SEATS[id]) continue; addSeat(account, { id, name: m.name || pretty(m.model), model: m.model, about: m.about || `From ${COMPANIES[account]}`, plan: null }, { found: true, listed: true }); added++; }
  return added;
}
// Plans refuse a model only at run time. Then that seat says so, and the team falls back.
const noplan = new Set();
export const planRefused = seat => noplan.has(seat);
const PLAN_NO = /not supported when using codex with a chatgpt account|not (available|included) (on|in|with) your (plan|subscription|account)|upgrade your (plan|subscription)|requires? (a|an) [\w ]*(plan|subscription)|issue with the selected model|you do(?:n't| not) have access to (this|the) model|model [^.]* is restricted|not available on your plan/i;
async function discover(id) { // what the person's own tool says it offers; slow and cheap, done after sign-in
  const st = status[id]; if (!st?.bin) return;
  try {
    if (id === 'chatgpt') {
      const r = await run(st.bin, ['debug', 'models'], 30000), j = JSON.parse(r.out.slice(r.out.indexOf('{')));
      learnModels('chatgpt', (j.models || []).filter(m => /^[a-z0-9.-]+$/.test(m.slug || '') && !/review/i.test(m.slug)).map(m => ({ model: m.slug, name: m.display_name, about: /legacy/i.test(m.description || '') ? 'An older model' : String(m.description || '').replace(/\.$/, '') })));
    }
    if (id === 'grok') learnModels('grok', [...(await run(st.bin, ['models'], 15000)).out.matchAll(/^\s*\*?\s*([a-z][a-z0-9.-]+)(?:\s|$)/gm)].map(m => ({ model: m[1] })).filter(m => /\d|build/.test(m.model)));
  } catch {}
}

const status = {}, tiers = {};
const nice = t => t ? String(t).replace(/_/g, ' ').replace(/(^|\s)\S/g, c => c.toUpperCase()).replace(/(\d)x\b/i, '$1x') : null;
/* Usage limits, as each tool reports them. Nothing here is estimated.
   Claude: a rate_limit_event after every turn (5-hour and weekly windows). ChatGPT: rate_limits in its own local session log, free to read. */
const WINDOW = { five_hour: '5-hour', seven_day: 'Weekly', seven_day_opus: 'Weekly, Opus', seven_day_sonnet: 'Weekly, Sonnet' };
const windowName = m => m === 300 ? '5-hour' : m === 10080 ? 'Weekly' : m === 43200 ? 'Monthly' : m % 1440 === 0 ? `${m / 1440}-day` : `${Math.round(m / 60)}-hour`;
function setLimits(id, limits, tier) {
  const st = status[id]; if (!st || !limits.length) return;
  st.limits = limits; st.limitsAt = Date.now(); if (tier) tiers[id] = tier;
  st.energy = Math.round((1 - Math.min(1, Math.max(...limits.map(l => l.used)))) * 100);
}
export const usageSnapshot = () => Object.fromEntries(Object.values(status).filter(s => s.limits).map(s => [s.id, { limits: s.limits, limitsAt: s.limitsAt }]));
export function restoreUsage(saved) { for (const [id, u] of Object.entries(saved || {})) if (status[id] && !status[id].limits && Array.isArray(u.limits)) Object.assign(status[id], u, { energy: Math.round((1 - Math.min(1, Math.max(...u.limits.map(l => l.used)))) * 100) }); }
// ChatGPT's log for one run (or its newest log), read from the end for the latest rate_limits.
export function readChatGPTUsage(session) {
  try {
    const root = path.join(HOME, '.codex', 'sessions'), days = [];
    for (const y of readdirSync(root).sort().reverse().slice(0, 2)) for (const m of readdirSync(path.join(root, y)).sort().reverse().slice(0, 2)) for (const d of readdirSync(path.join(root, y, m)).sort().reverse()) days.push(path.join(root, y, m, d));
    let file = null, newest = 0;
    for (const d of days.slice(0, 7)) { for (const f of readdirSync(d)) { if (!f.endsWith('.jsonl')) continue; const full = path.join(d, f); if (session && f.includes(session)) { file = full; break; } const t = statSync(full).mtimeMs; if (t > newest) { newest = t; if (!session) file = full; } } if (file && session) break; }
    if (!file) return false;
    const lines = readFileSync(file, 'utf8').split('\n'); let r = null;
    for (let i = lines.length - 1; i >= 0 && !r; i--) if (lines[i].includes('"rate_limits"')) { try { const j = JSON.parse(lines[i]); r = j.payload?.rate_limits || j.rate_limits || j.payload?.info?.rate_limits; } catch {} }
    if (!r) return false;
    const limits = [r.primary, r.secondary].filter(w => w && typeof w.used_percent === 'number').map(w => ({ name: windowName(w.window_minutes), used: w.used_percent / 100, resetsAt: (w.resets_at || 0) * 1000 }));
    setLimits('chatgpt', limits, nice(r.plan_type)); return true;
  } catch { return false; }
}
export async function checkAccounts() {
  await Promise.all(Object.entries(ACCOUNTS).map(async ([id, a]) => {
    const bin = await find(a.bin);
    status[id] = { ...status[id], id, name: a.name, plan: a.plan, get: a.get, join: a.join, key: !!a.key, installed: !!bin, bin }; status[id].signedIn = bin ? await a.signedIn(bin) : false; if (process.env.RAGE_TEST_ACCOUNTS && !process.env.RAGE_TEST_ACCOUNTS.split(',').includes(id)) status[id].signedIn = false; // tests only: pretend just these are connected
    status[id].tier = tiers[id] || null;
    if (status[id].signedIn) await discover(id);
    if (id === 'deepseek' && status[id].signedIn) await readBalance();
  }));
  return publicAccounts();
}
// DeepSeek reports money left, not a percentage. Asked through a child process that holds the key.
export async function readBalance() {
  if (!status.deepseek?.signedIn) return false;
  const j = await fetchWithKey('deepseek', 'https://api.deepseek.com/user/balance'), b = j?.balance_infos?.find(x => x.currency === 'USD') || j?.balance_infos?.[0];
  if (!b) return false;
  status.deepseek.balance = `${b.currency === 'USD' ? '$' : '¥'}${Number(b.total_balance).toFixed(2)} credit left`; if (j.is_available === false) status.deepseek.emptyUntil = Date.now() + 3600e3;
  return true;
}
export const publicAccounts = () => Object.values(status).map(({ bin, viaKey, ...s }) => ({ ...s, tier: tiers[s.id] || null }));
export const account = id => status[id];
export const usable = seat => {
  const s = status[SEATS[seat]?.account];
  return !!(s?.installed && s.signedIn && !(s.emptyUntil > Date.now()) && !noplan.has(seat));
};

// Opens the AI company's own sign-in page in the browser.
export function signIn(id) {
  const s = status[id]; if (!s?.bin || !ACCOUNTS[id].login) return false;
  const p = spawn(...OS.command(s.bin, ACCOUNTS[id].login), { env: ENV, stdio: 'ignore', windowsHide: true });
  return new Promise(r => { const t = setTimeout(() => { p.kill(); r(false); }, 180000); p.on('close', c => { clearTimeout(t); r(c === 0); }); p.on('error', () => r(false)); });
}

const STUDIO_ACT = { multi_edit: 'Writing a script', execute_luau: 'Building in Studio', script_read: 'Reading a script', script_search: 'Digging through it', script_grep: 'Digging through it', search_game_tree: 'Looking around the place', inspect_instance: 'Looking around the place', start_stop_play: 'Play-testing in Studio', get_console_output: 'Reading the output', screen_capture: 'Looking at the screen', insert_asset: 'Adding a model', search_asset: 'Searching the Creator Store', generate_procedural_model: 'Building a model', save_place: 'Saving the place', get_studio_state: 'Checking Studio', list_roblox_studios: 'Checking Studio' };
const act = tool => ({ Write: 'Building it', Edit: 'Changing it', Read: 'Reading the game', Grep: 'Digging through it', Glob: 'Digging through it' }[tool] || STUDIO_ACT[String(tool).split('__').pop()] || 'Working');
// Roblox games are built inside Roblox Studio, through Studio's own MCP server.
const studioJson = () => JSON.stringify({ mcpServers: { [SERVER]: { command: STUDIO_MCP } } });
const studioWrite = t => /^mcp__Roblox_Studio__(multi_edit|execute_luau)$/.test(t) || /^(multi_edit|execute_luau)$/.test(t);

/* Give one AI one job in one folder.
   on({act}|{lines}|{text}|{energy}) reports live. Resolves {ok, text, session, error, empty}. */
export async function ask(seat, job) {
  const r = await askOnce(seat, job);
  // ChatGPT sometimes says it changed the game without saving anything. Send it back once to do it for real.
  if (SEATS[seat].account === 'chatgpt' && !job.readOnly && r.ok && !r.steps.length && r.session && !job.signal?.aborted) {
    job.on?.({ act: 'Changing it' });
    const again = await askOnce(seat, { ...job, session: r.session, prompt: 'You replied without saving any file, so the game has not changed. Make the change in the files now, then say in one short sentence what you changed.' });
    if (again.steps.length || !again.ok) return again;
  }
  return r;
}
// Every AI process that is running, so none is left behind when the app stops (stopAll is called on exit).
const live = new Set();
const SILENT_LIMIT = +process.env.RAGE_TURN_SILENCE || 20 * 60e3; // a turn that says nothing for 20 minutes is stuck: stop it
function killTree(p) {
  if (p.exitCode !== null || p.signalCode !== null) return;
  try { if (process.platform === 'win32') execFileSync('taskkill.exe', ['/T', '/F', '/PID', String(p.pid)], { stdio: 'ignore', windowsHide: true }); else p.kill('SIGTERM'); } catch {}
}
export function stopAll() { for (const p of live) killTree(p); live.clear(); }
function askOnce(seat, { prompt, system, cwd, session, readOnly, effort, on = () => {}, signal, studio, addDir }) {
  const S = SEATS[seat], bin = status[S.account].bin, kind = S.account === 'deepseek' ? 'claude' : S.account;
  let args;
  if (kind === 'claude') {
    args = ['-p', '--model', S.model, '--output-format', 'stream-json', '--include-partial-messages', '--verbose',
      '--restricted', '--strict-mcp-config', '--disable-slash-commands', '--no-chrome',
      '--tools', readOnly ? 'Read,Glob,Grep' : 'Read,Write,Edit,Glob,Grep',
      '--permission-mode', readOnly ? 'dontAsk' : 'acceptEdits', '--permission-prompts', 'none',
      '--append-system-prompt', system];
    if (studio) args.push('--mcp-config', studioJson(), '--allowedTools', (readOnly ? READ_TOOLS : WRITE_TOOLS).map(t => `mcp__${SERVER}__${t}`).join(','));
    if (effort) args.push('--effort', effort);
    if (addDir) args.push('--add-dir', addDir); // a private folder with a screenshot, read-only use
    if (session) args.push('--resume', session);
  } else if (S.account === 'chatgpt') {
    // ChatGPT has no separate place for house rules, so they go first in the message. It may only touch this game's folder, with no internet.
    const o = ['--json', '--skip-git-repo-check', '-c', `sandbox_mode="${readOnly ? 'read-only' : 'workspace-write'}"`, '-c', 'approval_policy="never"', '-c', `model_reasoning_effort="${effort || 'medium'}"`];
    if (S.model) o.push('-m', S.model);
    if (addDir && !session) o.push('--add-dir', addDir); // resume doesn't take it
    if (studio) o.push('-c', `mcp_servers.${SERVER}.command=${JSON.stringify(STUDIO_MCP)}`, '-c', `mcp_servers.${SERVER}.enabled_tools=${JSON.stringify(readOnly ? READ_TOOLS : WRITE_TOOLS)}`, '-c', `mcp_servers.${SERVER}.default_tools_approval_mode="approve"`); // only the tools listed; without this codex refuses every Studio call
    const say = `${system}\n\n---\n\n${prompt}`;
    args = session ? ['exec', 'resume', ...o, session, say] : ['exec', ...o, '-C', cwd, say];
  } else if (kind === 'gemini') {
    // No separate place for house rules, so they go first. Its own sandbox keeps writes inside the game folder; read-only jobs plan only.
    args = ['-p', `${system}\n\n---\n\n${prompt}`, '-o', 'stream-json', '-m', S.model, '--approval-mode', readOnly ? 'plan' : 'auto_edit', '--sandbox', '--skip-trust'];
    if (addDir) args.push('--include-directories', addDir);
    if (session) args.push('--resume', session);
  } else {
    args = ['-p', prompt, '--output-format', 'streaming-json', '--rules', system, '--no-memory', '--no-subagents', '--disable-web-search',
      '--sandbox', readOnly ? 'read-only' : 'strict', '--disallowed-tools', 'run_terminal_cmd,web_search,web_fetch,Agent' + (readOnly ? ',search_replace,write' : ''),
      '--permission-mode', readOnly ? 'dontAsk' : 'acceptEdits', '--max-turns', '60'];
    if (S.model) args.push('-m', S.model);
    if (session) args.push('--resume', session);
  }
  return new Promise(resolve => {
    const opts = { cwd, env: ENV, signal, stdio: [kind === 'claude' ? 'pipe' : 'ignore', 'pipe', 'pipe'] }; // ChatGPT waits forever for more input unless it gets none
    let p0;
    if (S.account === 'deepseek') { // DeepSeek's own endpoint, for this one process only; the key comes from the Keychain inside the starting shell
      const env = { ...ENV, ANTHROPIC_BASE_URL: 'https://api.deepseek.com/anthropic', ANTHROPIC_MODEL: S.model, ANTHROPIC_DEFAULT_OPUS_MODEL: S.model, ANTHROPIC_DEFAULT_SONNET_MODEL: S.model, ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-flash', CLAUDE_CODE_SUBAGENT_MODEL: 'deepseek-flash' };
      delete env.ANTHROPIC_API_KEY;
      p0 = spawnWithKey('deepseek', ['ANTHROPIC_AUTH_TOKEN'], bin, args, { ...opts, env });
    } else if (S.account === 'gemini' && status.gemini.viaKey) p0 = spawnWithKey('gemini', ['GEMINI_API_KEY'], bin, args, opts);
    else p0 = spawn(...OS.command(bin, args), { ...opts, windowsHide: true });
    Promise.resolve(p0).then(p => { // Windows reads a key before starting, so this may arrive a moment later
    if (kind === 'claude') { p.stdin.on('error', () => {}); p.stdin.end(prompt); }
    let buf = '', err = '', lines = 0, done = false, silent = false;
    const out = { ok: false, text: '', session: session || null, error: '', empty: false, steps: [] };
    live.add(p);
    let quiet; const awake = () => { clearTimeout(quiet); quiet = setTimeout(() => { silent = true; killTree(p); }, SILENT_LIMIT); }; awake();
    const finish = () => { clearTimeout(quiet); live.delete(p); if (silent && !out.ok) out.error = `It stopped answering for ${Math.round(SILENT_LIMIT / 60e3)} minutes, so it was stopped`; if (!done) { done = true; resolve(out); } };
    // The code arrives as half-finished JSON. Pull out the file name and the text as it is typed.
    let cur = null, wrote = false;
    const ESC = { n: '\n', t: '  ', r: '', b: '', f: '' };
    const typed = part => {
      cur.raw += part;
      if (!cur.file) { const m = cur.raw.match(/"(?:file_path|path)"\s*:\s*"((?:[^"\\]|\\.)*)"/); if (!m) return; cur.file = m[1].split(/[/.]/).pop(); on({ file: { name: cur.file, edit: cur.edit } }); }
      if (cur.at < 0) { const m = /"(?:content|new_string|code)"\s*:\s*"/.exec(cur.raw); if (!m) return; cur.at = m.index + m[0].length; }
      let t = '';
      while (!cur.end && cur.at < cur.raw.length) {
        const c = cur.raw[cur.at];
        if (c === '"') { cur.end = true; break; }
        if (c !== '\\') { t += c; cur.at++; continue; }
        const x = cur.raw[cur.at + 1]; if (x === undefined) break;
        if (x === 'u') { const u = cur.raw.slice(cur.at + 2, cur.at + 6); if (u.length < 4) break; t += String.fromCharCode(parseInt(u, 16)); cur.at += 6; }
        else { t += ESC[x] ?? x; cur.at += 2; }
      }
      if (t) on({ code: t });
    };
    const claude = d => {
      if (d.session_id) out.session = d.session_id;
      const e = d.event;
      if (e?.type === 'content_block_start') { const n = e.content_block?.name || ''; cur = /^(Write|Edit)$/.test(n) || studioWrite(n) ? { raw: '', at: -1, file: /execute_luau$/.test(n) ? 'Luau command' : '', edit: !/^Write$/.test(n), end: false } : null; if (cur?.file) on({ file: { name: cur.file, edit: true } }); }
      if (e?.delta?.type === 'thinking_delta' && e.delta.thinking) on({ thought: e.delta.thinking });
      if (e?.delta?.type === 'input_json_delta') {
        if (cur) typed(e.delta.partial_json);
        const n = (e.delta.partial_json.match(/\\n/g) || []).length;
        if (n) on({ lines: lines += n });
      }
      if (e?.content_block?.type === 'thinking') on({ act: 'Planning' });
      if (e?.content_block?.type === 'tool_use') on({ act: act(e.content_block.name) });
      if (d.type === 'assistant') for (const c of d.message.content || []) {
        if (c.type === 'tool_use') { on({ act: act(c.name, c.input) }); const f = String(c.input?.file_path || '').split('/').pop(); if (/^(Write|Edit)$/.test(c.name)) wrote = true; if (f && /Write|Edit/.test(c.name)) out.steps.push(c.name === 'Write' ? `Wrote ${f}, ${String(c.input.content || '').split('\n').length} lines` : `Edited ${f}`); if (studioWrite(c.name)) { wrote = true; out.steps.push(/multi_edit/.test(c.name) ? `Edited ${c.input?.path || 'a script'} in Studio` : 'Ran a Luau command in Studio'); } }
        if (c.type === 'text') out.text = c.text;
      }
      if (d.type === 'user') { on({ act: 'Thinking' }); if (wrote) { wrote = false; on({ saved: true }); } }
      if (d.type === 'rate_limit_event' && S.account === 'claude') {
        const i = d.rate_limit_info, w = i.unifiedWindows || {}, st = status[S.account];
        setLimits(S.account, Object.entries(w).filter(([, v]) => typeof v?.utilization === 'number').map(([k, v]) => ({ name: WINDOW[k] || k.replace(/_/g, ' '), used: v.utilization, resetsAt: (v.resetsAt || 0) * 1000 })));
        if (i.status === 'rejected') { st.emptyUntil = (i.resetsAt || 0) * 1000; out.empty = true; }
        on({ energy: true });
      }
      if (d.type === 'result') { out.ok = !d.is_error; if (d.result) out.text = d.result; if (d.is_error) out.error = d.result || d.subtype || 'It stopped early'; }
    };
    // ChatGPT writes each file in one go, through a command. Show the code as it lands, save by save.
    // Which game files changed since last look. Catches every way of saving, not just the ones we expect.
    const stamp = () => { const m = new Map(); try { for (const f of readdirSync(cwd, { recursive: true })) { if (!/\.(html|js|css|json)$/.test(f) || /(^|\/)\./.test(f)) continue; try { m.set(f, statSync(path.join(cwd, f)).mtimeMs); } catch {} } } catch {} return m; };
    let seenFiles = S.account === 'chatgpt' ? stamp() : null;
    const changed = () => { const now = stamp(), out2 = [...now].filter(([f, t]) => seenFiles.get(f) !== t).map(([f]) => f.split('/').pop()); seenFiles = now; return out2; };
    const saves = c => [...new Set([...String(c).matchAll(/(?:cat\s*>+|tee)\s+['"]?([\w./-]+\.(?:html|js|css|json))/g)].map(m => m[1].split('/').pop()))];
    const chatgpt = d => {
      const it = d.item || {};
      if (d.type === 'thread.started') out.session = d.thread_id;
      if (d.type === 'item.started' && it.type === 'command_execution') {
        const files = saves(it.command); on({ act: files.length ? act('Write') : 'Reading the game' });
        if (files.length) { on({ file: { name: files[0], edit: false } }); const m = String(it.command).match(/<<\s*'?(\w+)'?\n([\s\S]*?)\n\1/); if (m) { on({ code: m[2] }); on({ lines: lines += m[2].split('\n').length }); } }
      }
      if (d.type === 'item.completed' && (it.type === 'command_execution' || it.type === 'file_change')) { const f = changed(); if (f.length) { const fresh = it.type === 'command_execution' && saves(it.command).length; out.steps.push(`${fresh ? 'Wrote' : 'Edited'} ${f.join(', ')}`); if (!fresh) on({ file: { name: f[0], edit: true } }); on({ saved: true }); } on({ act: 'Thinking' }); }
      if (d.type === 'item.completed' && it.type === 'reasoning' && it.text) on({ thought: it.text });
      if (d.type === 'item.started' && it.type === 'reasoning') on({ act: 'Planning' });
      // Studio tools, through Studio's own MCP server: show what is written as it lands.
      if (it?.type === 'mcp_tool_call' && d.type === 'item.started') on({ act: act(it.tool) });
      if (it?.type === 'mcp_tool_call' && d.type === 'item.completed' && it.status === 'completed' && studioWrite(it.tool)) {
        const a = typeof it.arguments === 'string' ? (() => { try { return JSON.parse(it.arguments); } catch { return {}; } })() : it.arguments || {};
        const name = it.tool === 'execute_luau' ? 'Luau command' : String(a.path || 'script').split('.').pop(), code = it.tool === 'execute_luau' ? a.code : (a.edits || []).map(e => e.new_string).join('\n');
        on({ file: { name, edit: true } }); if (code) on({ code: String(code) }); on({ saved: true });
        out.steps.push(it.tool === 'execute_luau' ? 'Ran a Luau command in Studio' : `Edited ${a.path || 'a script'} in Studio`);
      }
      if (d.type === 'item.completed' && it.type === 'agent_message') out.text = it.text;
      if (d.type === 'turn.completed') out.ok = true;
      if (d.type === 'turn.failed') out.error = d.error?.message || 'It stopped early';
      if (d.type === 'error') out.error = d.message || out.error;
    };
    // Gemini CLI's stream-json: init, message, tool_use, tool_result, error, result.
    const GEM_WRITE = /^(write_file|replace|edit)$/;
    const gemini = d => {
      if (d.type === 'init') out.session = d.session_id || out.session;
      else if (d.type === 'message' && d.role === 'assistant') out.text = d.delta ? out.text + (d.content || '') : (d.content || out.text);
      else if (d.type === 'tool_use') {
        const a = d.parameters || {}, f = String(a.file_path || a.path || '').split('/').pop();
        on({ act: GEM_WRITE.test(d.tool_name) ? (d.tool_name === 'write_file' ? 'Building it' : 'Changing it') : /read|glob|grep|search|list/.test(d.tool_name) ? 'Reading the game' : 'Working' });
        if (GEM_WRITE.test(d.tool_name) && f) { on({ file: { name: f, edit: d.tool_name !== 'write_file' } }); const code = a.content ?? a.new_string; if (code) on({ code: String(code) }); wrote = true; out.steps.push(d.tool_name === 'write_file' ? `Wrote ${f}, ${String(a.content || '').split('\n').length} lines` : `Edited ${f}`); }
      }
      else if (d.type === 'tool_result') { if (wrote) { wrote = false; on({ saved: true }); } }
      else if (d.type === 'error') out.error = d.message || out.error;
      else if (d.type === 'result') { if (d.status === 'error' || d.error) out.error = d.error?.message || out.error || 'It stopped early'; else out.ok = true; }
    };
    const grok = d => {
      if (d.type === 'text') out.text += d.data;
      else if (d.type === 'thought') on({ act: 'Thinking' });
      else if (d.type === 'end') { out.ok = true; out.session = d.sessionId || out.session; }
      else if (d.type === 'error') out.error = d.message;
      else if (d.type === 'max_turns_reached') out.error = 'It ran out of steps';
    };
    p.stdout.on('data', b => {
      awake(); buf += b; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i); buf = buf.slice(i + 1);
        let d; try { d = JSON.parse(l); } catch { continue; }
        ({ claude, chatgpt, gemini }[kind] || grok)(d);
      }
    });
    p.stderr.on('data', b => { err = (err + b).slice(-2000); });
    p.on('error', e => { out.error = signal?.aborted ? 'stopped' : e.message; finish(); });
    p.on('close', () => {
      if (!out.ok && !out.error) out.error = err.trim().split('\n').pop() || 'It stopped without finishing';
      if (!out.ok && /usage limit|rate limit|limit reached|out of (credits|usage)|quota/i.test(out.error)) {
        out.empty = true;
        const st = status[S.account]; if (!(st.emptyUntil > Date.now())) st.emptyUntil = Date.now() + 3600e3;
      }
      if (/not (signed|logged) in|authenticat/i.test(out.error)) status[S.account].signedIn = false;
      if (!out.ok && PLAN_NO.test(out.error)) { out.noplan = true; noplan.add(seat); }
      if (S.account === 'deepseek') readBalance().then(ok => ok && on({ energy: true }));
      if (S.account === 'chatgpt' && readChatGPTUsage(out.session)) on({ energy: true }); // its limits are in its own log, written as the run ends
      // ChatGPT links files with their full place on this computer. Keep just the name.
      if (S.account === 'chatgpt') out.text = out.text.replace(/\[([^\]]+)\]\((?:\/|file:)[^)]*\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');
      finish();
    });
    }, e => resolve({ ok: false, text: '', session: session || null, error: String(e.message || e), empty: false, steps: [] }));
  });
}
