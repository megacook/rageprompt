// API keys (DeepSeek, Gemini, ElevenLabs, Meshy): the macOS Keychain or Windows Credential Manager, never a file, log, page or save.
// The details per system are in os.mjs.
import { OS, KEY_SHAPE } from './os.mjs';
export { KEY_SHAPE };
export const hasKey = id => OS.keys.has(id);
export const removeKey = id => OS.keys.remove(id);
export const saveKey = (id, key) => OS.keys.save(id, key);
// Start a tool with the key in its environment only. May return the process or a promise of it: await it.
export const spawnWithKey = (id, envNames, bin, args, opts) => OS.keys.spawnWithKey(id, envNames, bin, args, opts);
export const fetchWithKey = (id, url) => OS.keys.fetchWithKey(id, url);
export const callWithKey = (id, req) => OS.keys.callWithKey(id, req);
