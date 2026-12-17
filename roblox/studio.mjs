// Roblox Studio, through Roblox's own MCP server built into Studio (Assistant > … > Manage MCP Servers > Enable Studio as MCP server).
// The app talks to it directly, with no AI turn: to check Studio is connected, play-test, read the output and copy the scripts out.
import { spawn } from 'node:child_process';
import { access, mkdir, writeFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { OS } from '../os.mjs';

export const STUDIO_MCP = OS.studioMcp();
export const SERVER = 'Roblox_Studio';

// One short conversation with the server: start it, say hello, call tools, close it.
async function session(work, ms = 60000) {
  const p = spawn(STUDIO_MCP, [], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(line); if (m.id != null && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } } catch {} } });
  const dead = new Promise((_, no) => { p.on('error', no); p.on('close', () => no(new Error('Studio’s connector closed'))); });
  const rpc = (method, params) => { const n = ++id; p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); return Promise.race([new Promise(ok => wait.set(n, ok)), dead]); };
  const timer = setTimeout(() => p.kill(), ms);
  try {
    await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'rage-prompt', version: '1' } });
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const call = async (name, args = {}) => { const m = await rpc('tools/call', { name, arguments: args }); if (m.error) throw new Error(m.error.message); return { text: (m.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n'), error: !!m.result?.isError }; };
    return await work(call);
  } finally { clearTimeout(timer); p.stdin.end(); setTimeout(() => p.kill(), 500); }
}

// Is Studio ready? Installed, running, connector on, a place open. Plain words for the player when not.
export async function studio() {
  try { await access(STUDIO_MCP); } catch { return { ok: false, why: 'not-installed' }; }
  try {
    return await session(async call => {
      const list = await call('list_roblox_studios'); if (list.error || !/\w/.test(list.text) || /no (connected )?studio/i.test(list.text)) return { ok: false, why: 'not-connected' };
      const st = await call('get_studio_state'); return { ok: true, state: st.text.slice(0, 400) };
    }, 15000);
  } catch { return { ok: false, why: 'not-connected' }; }
}

// Every script in the place, written into the game folder as plain .luau files, so the app's saves keep a history.
const EXPORT = `local H = game:GetService("HttpService") local out = {}
for _, s in game:GetDescendants() do
  if s:IsA("LuaSourceContainer") and not s:IsDescendantOf(game:GetService("CoreGui")) then
    local ok, src = pcall(function() return s.Source end)
    if ok then table.insert(out, { path = s:GetFullName(), class = s.ClassName, source = src }) end
  end
end
print(H:JSONEncode(out)) return H:JSONEncode(out)`;
export async function mirror(dir) {
  const text = await session(call => call('execute_luau', { code: EXPORT, datamodel_type: 'Edit' }).then(r => r.text));
  const json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1), list = JSON.parse(json);
  const root = path.join(dir, 'roblox'); await rm(root, { recursive: true, force: true }); await mkdir(root, { recursive: true });
  const ext = { Script: '.server.luau', LocalScript: '.client.luau', ModuleScript: '.luau' };
  for (const s of list) { const f = path.join(root, ...s.path.split('.').map(p => p.replace(/[^\w -]/g, '_')).slice(0, -1), s.path.split('.').pop().replace(/[^\w -]/g, '_') + (ext[s.class] || '.luau')); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, s.source); }
  return list.length;
}

// The play test: start a session, let it run, read the output, stop. Errors go back to the Builder like a browser test.
export async function playtest(seconds = 8) {
  try {
    return await session(async call => {
      const start = await call('start_stop_play', { action: 'start', mode: 'play' });
      if (start.error) return { skipped: 'Studio would not start a play test: ' + start.text.slice(0, 160) };
      await new Promise(r => setTimeout(r, seconds * 1000));
      const out = await call('get_console_output'); await call('start_stop_play', { action: 'stop' }).catch(() => {});
      const errors = out.text.split('\n').filter(l => /error|exception|attempt to|stack begin|is not a valid member|nil value/i.test(l) && !/^\s*$/.test(l)).slice(0, 12);
      return { checks: [{ name: 'Starts a play test in Studio', ok: true }, { name: 'No errors in the output', ok: !errors.length, why: errors[0] }], errors, output: out.text.slice(-3000) };
    }, seconds * 1000 + 30000);
  } catch (e) { return { skipped: 'Could not reach Roblox Studio: ' + e.message }; }
}

// What each AI may use in Studio. Writers change scripts and instances; checkers read and play-test.
export const READ_TOOLS = ['script_read', 'script_search', 'script_grep', 'search_game_tree', 'inspect_instance', 'get_studio_state', 'get_console_output', 'screen_capture', 'start_stop_play', 'character_navigation', 'user_keyboard_input', 'user_mouse_input', 'http_get', 'skill'];
export const WRITE_TOOLS = [...READ_TOOLS, 'multi_edit', 'execute_luau', 'generate_procedural_model', 'wait_job_finished', 'search_asset', 'insert_asset', 'save_place'];
