// Self-test, part 3: screenshots of the installed app in Microsoft Edge at 1440 x 900: Home, Connect and a game.
// Fails on any console error or page error. Run by win/selftest.ps1:  node shots.mjs <app port> <folder for the pictures>
// Needs playwright-core (installed by the CI workflow; it drives the Edge that comes with Windows, nothing is downloaded).
import { chromium } from 'playwright-core';
import path from 'node:path';
const [port, out] = process.argv.slice(2), errors = [];
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', e => errors.push(`page: ${e.message}`));
const shot = async name => { await page.waitForTimeout(1200); await page.screenshot({ path: path.join(out, `${name}.png`) }); console.log(`shot ${name}.png`); };
await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' });
await page.evaluate(async () => { const t = document.querySelector('meta[name=rage]').content; await fetch('/do/close', { method: 'POST', headers: { 'x-rage': t }, body: '{}' }); });
await page.waitForTimeout(800);
await shot('win-home');
await page.evaluate(() => document.getElementById('hireb')?.click());
await shot('win-connect');
await page.keyboard.press('Escape');
const games = await page.evaluate(async () => { const t = document.querySelector('meta[name=rage]').content; return (await (await fetch('/do/games', { method: 'POST', headers: { 'x-rage': t }, body: '{}' })).json()).games; });
if (games?.length) { await page.evaluate(async slug => { const t = document.querySelector('meta[name=rage]').content; await fetch('/do/open', { method: 'POST', headers: { 'x-rage': t }, body: JSON.stringify({ slug }) }); }, games[0].slug); }
await shot('win-game');
const mic = await page.evaluate(() => getComputedStyle(document.getElementById('mic')).visibility);
// Pop out: the game floats in a small window, then minimises to a pill and docks back.
const float = games?.length ? await page.evaluate(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms)), d = document.documentElement, out = {};
  document.getElementById('pop').click(); await nap(700); out.open = d.dataset.float; const r = document.getElementById('play').getBoundingClientRect(); out.w = Math.round(r.width);
  return out;
}) : { open: 'float', w: 300 };
if (games?.length) {
  await shot('win-float');
  const rest = await page.evaluate(async () => { const nap = ms => new Promise(r => setTimeout(r, ms)), d = document.documentElement; document.getElementById('mini').click(); await nap(500); const min = d.dataset.float, pill = !document.getElementById('gpill').hidden; document.getElementById('gpill').click(); await nap(500); document.getElementById('pop').click(); await nap(500); return { min, pill, back: d.dataset.float || 'dock' }; });
  if (float.open !== 'float' || float.w < 200 || float.w > 560 || rest.min !== 'min' || !rest.pill || rest.back !== 'dock') errors.push(`the pop-out game window misbehaved: ${JSON.stringify({ ...float, ...rest })}`);
}
await browser.close();
if (mic !== 'hidden') errors.push(`the microphone button shows on Windows (${mic})`);
if (errors.length) { console.error('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('Screenshots taken, no console errors');
