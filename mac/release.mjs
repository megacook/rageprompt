// Run by pack.sh after the package is made. Writes the update feed and the changelog. Nothing here is uploaded: publish.sh does that.
//   out/version.json                 what installed apps check (served at rageprompt.si/version.json): {version, date, notes, minVersion?, platforms: {mac: {url, sha256, size, node}, win?: …}}
//   out/rageprompt-mac-<v>.tar.gz    the same package under a name that never changes, so a staged update can't meet a newer file
//   out/changelog.json               every release, newest first, for the site's /changelog/ page
//   ../CHANGELOG.md                  gains this version's entry, newest first (left alone if the version is already there)
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const here = p => new URL(p, import.meta.url), SITE = 'https://rageprompt.si';
const version = readFileSync(here('../VERSION'), 'utf8').trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`VERSION must look like 1.2.3, not "${version}"`);
const notes = readFileSync(here('notes.txt'), 'utf8').split('\n').map(l => l.trim()).filter(Boolean);
if (notes.length < 1 || notes.length > 3) throw new Error('mac/notes.txt needs 1 to 3 short lines saying what is new');
const tgz = readFileSync(here('out/rageprompt-mac.tar.gz')), sha256 = createHash('sha256').update(tgz).digest('hex');
const name = `rageprompt-mac-${version}.tar.gz`; copyFileSync(here('out/rageprompt-mac.tar.gz'), here(`out/${name}`));
// Node: the same version and fingerprints the installer pins, so there is one place to change them.
const inst = readFileSync(here('install.sh'), 'utf8'), pick = re => inst.match(re)?.[1];
const node = { version: pick(/NODE_V="([\d.]+)"/), sha256: { arm64: pick(/arm64\) ARCH=arm64; NODE_SHA=([0-9a-f]{64})/), x64: pick(/x86_64\) ARCH=x64; NODE_SHA=([0-9a-f]{64})/) } };
const date = new Date().toISOString().slice(0, 10);
const minVersion = process.env.RAGE_MIN_VERSION || undefined; // set only to force everyone older onto this release
// One entry per platform (mac now, win when its pack exists). No top-level url on purpose: the first 0.4.0 build read that
// field with a downloader that could crash, and without it that build ignores the feed instead of downloading.
const prev = (() => { try { return JSON.parse(readFileSync(here('out/version.json'), 'utf8')); } catch { return {}; } })();
const win = prev.version === version ? prev.platforms?.win : undefined; // kept if the Windows pack for this version was already added
const feed = { version, date, notes, ...(minVersion ? { minVersion } : {}), platforms: { mac: { url: `${SITE}/download/${name}`, sha256, size: tgz.length, node }, ...(win ? { win } : {}) } };
writeFileSync(here('out/version.json'), JSON.stringify(feed, null, 2) + '\n');
// CHANGELOG.md: "## 0.4.0 · 2026-12-15" then one "- " line per note.
const log = here('../CHANGELOG.md'), head = '# Rage Prompt changelog\n\nNewest first. Written by mac/pack.sh from mac/notes.txt.\n';
let md = existsSync(log) ? readFileSync(log, 'utf8') : head;
if (!new RegExp(`^## ${version.replace(/\./g, '\\.')} `, 'm').test(md)) {
  const entry = `\n## ${version} · ${date}\n${notes.map(n => `- ${n}`).join('\n')}\n`;
  const at = md.search(/^## /m); md = at < 0 ? md.trimEnd() + '\n' + entry : md.slice(0, at).trimEnd() + '\n' + entry + '\n' + md.slice(at);
  writeFileSync(log, md);
}
const all = [...md.matchAll(/^## (\d+\.\d+\.\d+) · (\d{4}-\d{2}-\d{2})\n((?:- .*\n?)+)/gm)].map(m => ({ version: m[1], date: m[2], notes: m[3].trim().split('\n').map(l => l.slice(2)) }));
writeFileSync(here('out/changelog.json'), JSON.stringify(all, null, 2) + '\n');
console.log(`Update feed for ${version}: out/version.json, out/${name}, out/changelog.json`);
