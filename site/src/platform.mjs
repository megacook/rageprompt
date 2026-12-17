// Which systems Rage Prompt is released for, read once at build time from the release folders.
// mac/release/version.json is the Mac release; win/release/version.json appearing switches the whole
// site to "Mac and Windows" on the next build. Every platform word on the site comes from here.
import { readFileSync, existsSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url);
// The Mac release ships version.json; the Windows release ships feed-win.json (its entry for the shared update feed).
const FEED = { mac: 'mac/release/version.json', win: 'win/release/feed-win.json' };
const version = dir => { try { return (JSON.parse(readFileSync(new URL(FEED[dir], ROOT), 'utf8')).version || '').replace(/[^0-9.]/g, ''); } catch { return ''; } };

export const MAC_V = version('mac');
export const WIN = existsSync(new URL(FEED.win, ROOT));
export const WIN_V = WIN ? version('win') : '';
export const PLATFORMS = WIN ? ['Mac', 'Windows'] : ['Mac'];
export const ON = PLATFORMS.join(' and ');            // "Mac" or "Mac and Windows"
export const OS = WIN ? 'macOS, Windows' : 'macOS';   // schema.org operatingSystem

// platformText(macOnly, withWindows): the wording while only Mac is out, and the wording once Windows is.
export const platformText = (macOnly, withWindows) => WIN ? withWindows : macOnly;

export const DOWNLOAD = platformText('Download for Mac', 'Download');
export const LATER = platformText(' Windows later.', '');   // after "Free beta for …."
export const BETA = WIN && WIN_V && WIN_V !== MAC_V ? `Mac ${MAC_V} · Windows ${WIN_V} · beta` : (MAC_V || WIN_V) ? `Version ${MAC_V || WIN_V} · beta` : 'Beta';

// "An early Mac version is <link>; Windows is coming later." in its two forms. link is the words "downloadable now" etc.
export const available = link => platformText(`An early Mac version is ${link}; Windows is coming later.`, `Beta versions for Mac and for Windows PCs are ${link}.`);
