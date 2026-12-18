// Help for the Rage Prompt app. Written from the app's own code and on-screen text (15 Dec 2026). Keep it to what the app really does.
// shot: a file in src/app (without .jpg); steps: [title, text]; faq: [q, a]; more: extra HTML after the steps.
import { platformText } from './platform.mjs';
export const HELP = [
  { slug: 'install-and-update', title: 'Install and update', desc: platformText('Install Rage Prompt on Mac (macOS 12 or later) with one line in Terminal. No admin password. How to update and how to quit.', 'Install Rage Prompt on Mac (macOS 12+) or Windows 10/11 with one line in Terminal or PowerShell. No admin password. How to update.'), blurb: platformText('One line in Terminal. No admin password.', 'One line in Terminal or PowerShell. No admin password.'),
    intro: platformText('Rage Prompt is a Mac app (macOS 12 or later, Apple silicon or Intel). It installs into your own user folder, so it never asks for an admin password.', 'Rage Prompt runs on Mac (macOS 12 or later, Apple silicon or Intel) and on Windows (Windows 10 from the October 2018 update, or Windows 11, on Intel, AMD or ARM). It installs into your own user folder, so it never asks for an admin password. The steps below are for Mac; <a href="#windows">Windows is further down</a>.'),
    note: 'This is a beta. Expect some rough edges, and please tell us when something breaks: in the app, use Help › Report a bug, or <a href="/help/contact/">contact us</a> here.',
    shot: 'home', alt: 'The Rage Prompt home screen after installing',
    steps: [['Open Terminal', 'Press Cmd + Space, type Terminal and press Return.'],
      ['Paste the install line', 'Paste <code>curl -fsSL https://rageprompt.si/install.sh | sh</code> and press Return. The full line is on the <a href="/download/">download page</a>, with a Copy button.'],
      ['Let it download', 'It fetches Rage Prompt and the Node.js engine it runs on (about 50 MB), and checks that neither download was changed on the way.'],
      ['Install Apple’s developer tools if asked', 'If your Mac doesn’t have them yet, Apple offers to install its free developer tools. Click Install and wait. Rage Prompt uses them to save every version of your game.'],
      ['Open it', 'When it says “Done”, Rage Prompt opens by itself. Next time, open it from the Applications folder in your user folder, or keep it in the Dock.']],
    more: `<h2>Update</h2><p>Run the same line again. It closes the running app, replaces the app’s files and leaves your games, versions and settings alone. The app doesn’t update itself or tell you when there’s a new version yet.</p><h2>Closing and quitting</h2><p>Closing the window doesn’t stop a build: it keeps going, and clicking the Dock icon brings the window back. Quit with Cmd + Q to stop everything.</p>${platformText('', `<h2 id="windows">On Windows</h2><ol class="hsteps"><li><b>Open PowerShell</b><p>Press the Windows key, type PowerShell and press Enter.</p></li><li><b>Paste the install line</b><p><code>irm https://rageprompt.si/install.ps1 | iex</code> and press Enter. You can copy it from the <a href="/download/#windows">download page</a>.</p></li><li><b>Wait for it to finish</b><p>It downloads Rage Prompt (about 6 MB), plus Node.js (about 30 MB) and Git (about 40 MB) from their official sites, and checks each one hasn’t been changed. Git is a private copy beside the app, used for save points; nothing else on your PC changes.</p></li><li><b>Open it</b><p>Rage Prompt opens in its own window (a Microsoft Edge app window). Next time, use the Start menu or the desktop shortcut.</p></li></ol><p>To update, run the same line again, or use the note in the app: like on Mac, it offers Restart now or updates when you quit, and goes back to the last version by itself if a new one doesn’t start. Your games stay in Documents › Rage Prompt, and the app lives in AppData › Local › Rage Prompt in your user folder.</p>`)}`,
    links: ['uninstall', 'troubleshooting', 'connect-your-ais'] },

  { slug: 'connect-your-ais', title: 'Connect your AIs', desc: 'Which plan each AI needs in Rage Prompt: ChatGPT works free, Claude and Grok need paid plans, Gemini and DeepSeek use keys.', blurb: 'Claude, ChatGPT, Grok, Gemini and DeepSeek: what each one needs.',
    intro: 'Rage Prompt doesn’t have its own AI. It works through the AI accounts you already have, using each company’s own command-line tool, signed in by you. The app never sees your passwords.',
    shot: 'connect', alt: 'The Connect your AIs screen with tiles for Claude, ChatGPT, Grok, Gemini and DeepSeek',
    steps: [['Open Connect AIs', 'On first launch you see “Connect your AIs”. Later, use Connect AIs at the bottom of the sidebar.'],
      ['Install the tool if asked', 'If a tile says Install, that company’s tool isn’t on your ' + platformText('Mac', 'computer') + ' yet. The link takes you to it. Come back to the app afterwards: it checks again by itself.'],
      ['Sign in', 'Press Sign in. The button changes to “Check your browser”: finish signing in there, with your own account.'],
      ['Or add a key', 'Gemini and DeepSeek use a key instead, and Grok can too. A key is a long code you copy from the company’s website; it works like a password for your account. Paste your key into the tile and save it.'],
      ['Continue', 'One connected AI is enough to start. Each extra one joins your team.']],
    more: `<h2>What each AI needs</h2><table><thead><tr><th>AI</th><th>Tool it runs through</th><th>Account</th></tr></thead><tbody>
<tr><td>Claude</td><td>Claude Code</td><td>A paid Claude plan (Pro or Max)</td></tr>
<tr><td>ChatGPT</td><td>Codex (it comes with the ChatGPT desktop app)</td><td>Free or paid. The free plan has tight limits and smaller models</td></tr>
<tr><td>Grok</td><td>Grok’s command-line tool</td><td>A paid Grok plan</td></tr>
<tr><td>Gemini</td><td>Gemini CLI</td><td>A Gemini key. Google charges per use beyond its free allowance</td></tr>
<tr><td>DeepSeek</td><td>Claude Code, so install that first</td><td>A DeepSeek key, paid per use from your credit</td></tr></tbody></table>
<h2>Free and paid plans</h2><p>Every model is listed for everyone. Your plan is only checked when a job runs: if it doesn’t include the model you picked, the app moves that job to the next model down and says so in the chat. See <a href="/guides/free-vs-paid-ai-plans-for-making-games/">free vs paid AI plans</a>.</p>
<h2>API keys</h2><p>Keys are stored only in ${platformText('your Mac’s Keychain', 'your Mac’s Keychain (on Windows, Windows Credential Manager)')} and are never shown again, written to a file or put in a log. To take one out, use Remove key on the same tile.</p>`,
    links: ['pick-your-team', 'usage-and-limits', 'troubleshooting'] },

  { slug: 'pick-your-team', title: 'Pick your team and roles', blurb: 'Six jobs, and which AI does each one.',
    intro: 'Each game has its own team. Six jobs can be filled, and one AI can hold several of them.',
    shot: 'team', alt: 'The Who’s on the team? screen with a model picked for each job',
    steps: [['Start a new game', 'After you choose where people will play it, you see “Who’s on the team?” with a suggested team.'],
      ['Change a job', 'Click a row to pick a model for it. Models are grouped by company, and only connected companies are shown.'],
      ['Skip the optional jobs', 'Lead and Builder are needed. Designer, Artist, Sound and Tester can be set to Nobody.'],
      ['Confirm', 'Press Looks good.'],
      ['Change it later', 'Use the “Team of N” chip in the message box, then Save. You can’t change the team while it’s building.']],
    more: `<h2>The six jobs</h2><ul><li><strong>Lead</strong>: understands what you meant, plans it and hands out the jobs.</li><li><strong>Builder</strong>: writes the game.</li><li><strong>Designer</strong>: controls, difficulty and what makes it fun.</li><li><strong>Artist</strong>: look and motion, colour, animation, effects and menus.</li><li><strong>Sound</strong>: sound effects and music.</li><li><strong>Tester</strong>: reads the game and catches bugs before you do.</li></ul><p>With one AI connected, it does every job. To speak to one teammate, write @lead, @builder, @designer, @artist, @sound or @tester in your message, or the model’s name. Questions go to the Lead.</p>`,
    links: ['connect-your-ais', 'make-your-first-game', 'talking-to-your-team'] },

  { slug: 'make-your-first-game', title: 'Make your first game', desc: 'Make your first game in Rage Prompt: pick browser or phone, describe it in your own words, watch your AI team build it, then play it and ask for changes.', blurb: 'From a sentence to a game you can play.',
    intro: 'You describe the game in your own words. The team plans it, builds it in rounds while you watch, plays it to check it, and saves it.',
    shot: 'hero-build', alt: 'A game being built: the chat with the team on the left, the game on the right',
    steps: [['Press New game', 'It’s at the top of the sidebar, or press “Make your first game” on the home screen.'],
      ['Choose where people will play it', 'Play with friends (any browser), Phone game, Sell on Steam, Roblox, or Not sure yet.'],
      ['Check the team', 'Keep the suggested team or change it, then press Looks good.'],
      ['Describe it', 'Type what you want, the way you’d tell a friend, and press Return. Or press the mic, speak, and press it again to stop.' + platformText('', ' (Speaking isn’t available on Windows yet.)')],
      ['Watch it get built', 'The first build usually takes 5 to 10 minutes. Press Watch to see the code being written.'],
      ['Play it', 'When it’s done, the app plays it for a few seconds to check it, saves it and opens it for you. Then say what to change.']],
    more: `<h2>Good to know</h2><ul><li>Swearing, capitals and exclamation marks are fine. They only tell the team what matters most to you.</li><li>The team is told never to copy a specific existing game, so describe your own idea.</li><li>Games run in a closed preview and can’t reach the internet, so things like online scores aren’t possible yet.</li><li>If the game hits an error while you play, a banner offers Fix it. If it doesn’t start at all, the Play area says “This game didn’t start.” with a Try again button.</li></ul>`,
    links: ['talking-to-your-team', 'phone-and-browser-games', 'versions-and-undo'] },

  { slug: 'talking-to-your-team', title: 'Talking to your team while it builds', blurb: 'Cut in any time. Your message waits its turn.',
    intro: 'You don’t have to wait for a build to finish. The message box stays open the whole time.',
    shot: 'team-chat', alt: 'The chat in Rage Prompt: the Lead, Tester and Builder answering in turn under their own names, with a phone game on the right',
    steps: [['Type while it builds', 'The box says “Cut in whenever you like”. Send your message as usual.'],
      ['It goes in the queue', 'Under your message you’ll see who reads it next. It reaches the team at their next step, ahead of what they were doing.'],
      ['Change your mind', 'Press Remove under a queued message to take it back, as long as they haven’t read it yet.'],
      ['Stop if you need to', 'Press Stop to cancel the build. Whatever was half done stays, and you can go back to an earlier version if it looks broken.']],
    more: `<p>Only one build runs at a time, across all your games. A message to another game waits until the current build is done.</p><h2>Reading your team’s conversation</h2><p>Each teammate speaks in the chat under its own name and role. The Lead says what it took you to mean and who it is asking, and the Designer, Tester and Builder answer in turn. The technical part of each reply folds away under Details; open it if you want to see the work.</p><h2>Pop the game out</h2><p>Pop the game out and it floats in a small window you can drag to any corner and resize, so the chat gets the full width. Minimise it to a small pill that shows what the team is doing, and click the pill to bring it back. Each game remembers where you left it.</p>`,
    links: ['make-your-first-game', 'versions-and-undo', 'pick-your-team'] },

  { slug: 'phone-and-browser-games', title: 'Phone games vs browser games', blurb: 'What changes when you pick Phone game.',
    intro: 'You choose when you start a new game. A browser game plays in any browser with a keyboard or mouse. A phone game is built for one thumb.',
    shot: 'phone', alt: 'A phone game being built, previewed on a phone-sized screen',
    steps: [['Choose Phone game', 'At “Where will people play it?”, pick Phone game.'],
      ['Build as usual', 'The team builds in portrait, with large touch targets and no keyboard-only controls. The Tester checks the touch controls too.'],
      ['Preview it', 'The game shows on a phone-sized screen. Use the Landscape and Portrait button to turn it.']],
    more: `<p>Not sure yet? Pick that option: it starts as a browser game. Sell on Steam builds a desktop game with controller support. The app doesn’t package games for app stores or Steam, so publishing is up to you: see <a href="/guides/make-a-phone-game-with-ai/">make a phone game with AI</a> and <a href="/guides/sell-an-ai-game-on-steam/">sell an AI game on Steam</a>.</p>`,
    links: ['make-your-first-game', 'your-files', 'covers'] },

  { slug: 'versions-and-undo', title: 'Versions and undo', blurb: 'Every change is saved. Go back without losing anything.',
    intro: 'Every finished change is saved by itself, as a version you can go back to.',
    shot: 'versions', alt: 'The Versions tab listing saved versions of a game',
    steps: [['Open Versions', 'Above the game, press the Versions tab. Every change is saved there by itself, as Save 01, 02 and so on, each with a picture and a note of what you asked for.'],
      ['Pick one', 'Click an older save to go back to it. The chat says Went back to “…”.'],
      ['Nothing is lost', 'Going back saves a new version. The newer ones are still in the list, so you can go forward again.']],
    more: `<p>You can’t go back while the team is building: the app says “Wait for them to finish first”. Wait, or press Stop. Versions are kept in the app’s own folder, not in the game folder, so the AIs can’t change them. They need Apple’s developer tools, which the installer offers.</p>`,
    links: ['your-files', 'talking-to-your-team', 'uninstall'] },

  { slug: 'covers', title: 'Covers', blurb: 'Cover art when you ask for it, in wide and tall sizes.',
    intro: 'When you ask, your team’s Artist draws a cover for the game, and the app photographs it in two sizes: wide and tall. Nothing is drawn until you press Make a cover or ask in the chat.',
    shot: 'cover', alt: 'The Cover tab with a wide and a tall cover',
    steps: [['Open the Cover tab', 'It appears above the game once it’s built.'],
      ['Press Make a cover', 'It uses one AI turn and takes about a minute. Keep the app open on that game while it works.'],
      ['Or ask in the chat', 'Write something like “make a cover with the boss on it”.'],
      ['Keep it or change it', 'Press Keep, or Change it and say what to change (“darker, show the boss, bigger title”).'],
      ['Switch back any time', 'Earlier covers stay in a strip, so you can pick an older one.']],
    more: `<p>Until you keep a cover, the Library shows a quiet placeholder for the game. Covers are drawn in code, like the game, so they look like your game rather than like a photo. Roblox games don’t have covers.</p>`,
    links: ['make-your-first-game', 'your-files', 'usage-and-limits'] },

  { slug: 'usage-and-limits', title: 'Usage and limits', desc: 'See how much of each AI plan is left and when it resets, what happens when one AI runs out, and how the other AIs on your team carry on.', blurb: 'What’s left on each AI plan, and what happens when one runs out.',
    intro: 'Each AI plan has its own limits. The Usage window shows what’s left, straight from each AI’s own tool.',
    shot: 'usage-open', alt: 'The Usage window showing what is left on each plan, with example figures',
    steps: [['Open Usage', 'Click the Usage row at the bottom of the sidebar.'],
      ['Read each plan', 'Each connected AI shows its plan and the tightest limit. Open it for each window (5-hour, weekly, monthly) and when it resets. Below, Used this session shows what went where, by role and by game.'],
      ['Watch the colours', 'The sidebar turns amber when a plan is low and red when it’s nearly out.']],
    more: `<h2>When a limit is reached</h2><p>Another AI on the team takes over and the chat says so. If everyone is out, the game is saved and waits. When a plan is low, the Lead keeps the team small until it recovers.</p><h2>What’s reported</h2><p>Claude and ChatGPT report live percentages. DeepSeek shows the credit left. Grok and Gemini don’t report use yet, so they show a dash. The app never estimates figures. A first build takes several AI turns, and the receipt in the chat shows how many.</p>`,
    links: ['connect-your-ais', 'troubleshooting', 'pick-your-team'] },

  { slug: 'your-files', title: 'Your files', blurb: 'Where games live, and how to copy, zip or move them.',
    intro: 'Each game is a plain folder in Documents › Rage Prompt, named after the game. You can open it like any other folder.',
    shot: 'home', alt: 'Your games in the Rage Prompt sidebar and home screen',
    steps: [['Open the game’s menu', 'Click the … next to a game in the sidebar or on its home screen card.'],
      [platformText('Show in Finder', 'Show in Finder (Show in Explorer on Windows)'), 'Opens the game’s folder.'],
      ['Save a copy or Save as zip', 'Pick a folder inside your home folder. The copy is checked before it says Saved.'],
      ['Move', 'Moves this game to another folder. It’s copied and checked first, and the old copy is set aside.']],
    more: `<p>To rename a game, choose Rename, type the new name and press Save. The same menu has Archive (archived games go under Archived, and Restore brings them back) and Delete, which asks first because its versions go too. Deleting also deletes the game’s versions. Move works one game at a time, and you can’t move, archive or delete a game while it’s building.</p><p>The game folder holds the game itself. Its versions, chat and covers live in the app’s own folder (Library › Application Support › Rage Prompt), so a copy of the game folder doesn’t include them.</p>`,
    links: ['versions-and-undo', 'uninstall', 'phone-and-browser-games'] },

  { slug: 'tools-hub', title: 'Tools hub', blurb: 'Blender, ElevenLabs and Meshy for your team.',
    intro: 'Tools are outside helpers your team can use while building. Open Tools at the bottom of the sidebar.',
    shot: 'tools', alt: 'The Tools window with Blender, ElevenLabs and Meshy',
    steps: [['Blender (free)', 'For 3D. Install it from blender.org. Then, per game, tick “Let the team run Blender on this ' + platformText('Mac”', 'Mac” (“this PC” on Windows, where the app finds Blender in Program Files › Blender Foundation)') + '. It’s off until you turn it on. The app warns you why: Blender runs Python scripts your team writes, and unlike the rest of their work these scripts aren’t kept inside the game, so they can read and change any of your files. Turn it on only for games you trust.'],
      ['ElevenLabs (paid)', 'Character voices and sound effects. Press Add key and paste your ElevenLabs key. Files are paid from your ElevenLabs credits.'],
      ['Meshy (paid)', '3D characters and props from a description. Add your Meshy key the same way. Paid from your Meshy credits.'],
      ['Set a budget', 'Each game has a limit on paid files (10 to start). The team stops asking once the game reaches it.']],
    more: `<p>Keys stay in ${platformText('your Mac’s Keychain', 'your Mac’s Keychain or Windows Credential Manager')} and are never shown again. Every file made is listed in the game’s credits. The team may suggest a tool in the chat: you can set it up or say No thanks. Tools aren’t used for Roblox games.</p>`,
    links: ['connect-your-ais', 'make-your-first-game', 'usage-and-limits'] },

  { slug: 'roblox', title: 'Roblox (early)', blurb: `Building inside Roblox Studio on your ${platformText('Mac', 'computer')}.`,
    intro: 'The Roblox option builds inside Roblox Studio on your ' + platformText('Mac', 'computer') + ', through Studio’s own connector. It’s early and not fully tested yet.',
    shot: null, alt: '',
    steps: [['Install Roblox Studio', 'It’s free from roblox.com/create. Sign in there.'],
      ['Open a place', 'Start Studio and open a place.'],
      ['Turn on the connector', 'In Studio’s Assistant panel, choose … › Manage MCP Servers and switch on “Enable Studio as MCP server”. Then press Check again in Rage Prompt.'],
      ['Build and play in Studio', 'Pick Roblox when you start a new game. Press Play in Studio to try it, and save the place in Studio (File › Save).']],
    more: `<p>Roblox games have no browser preview, cover or Tools. Going back to an earlier version only changes the saved script copies, not the place in Studio. Publishing to Roblox is done in Studio. See <a href="/guides/make-a-roblox-game-with-ai/">how to make a Roblox game with AI</a>.</p>`,
    links: ['make-your-first-game', 'pick-your-team', 'troubleshooting'] },

  { slug: 'troubleshooting', title: 'Troubleshooting', desc: 'Fixes for the most common Rage Prompt problems: sign-ins, plan limits, the microphone, covers, and an app that will not open or start.', blurb: 'Sign-ins, limits, the mic, and an app that won’t open.',
    intro: 'The most common problems, and what to do about each.',
    shot: 'help-menu', alt: 'The Help menu in the sidebar, with Report a bug',
    faq: [['The Tester says it only read the code', 'The app couldn’t play-test this game, so the Tester checked the code instead of saying it works. Play it yourself, and tell the team if anything is wrong.'], ['An AI says it is signed out', 'Its sign-in expired. Another teammate carries on. Open Connect AIs and sign in again to bring it back.'],
      ['“…has used up its limit for now”', 'That AI’s plan is used up until it resets, and another teammate carries on. If you see “Every AI on the team has reached its limit for now. Your game is saved.”, wait for a reset or connect another AI. Usage shows what’s left.'], ['“This game didn’t start”', 'The game didn’t draw within 15 seconds. Press Try again, or Reload next to Full screen, or type “it won’t start, fix it”. You can also go back to a version that worked.'], ['“Connect an AI to start building”', 'No AI on the team is connected. Press Connect AIs and sign in, or add a key.'],
      ['“Nobody on this team can work right now”', 'Every AI on the team is signed out or out of allowance. Connect an AI or change the team.'],
      ['The app won’t open', 'If it says it isn’t fully installed, run the install line again. If it couldn’t start, the details are in log.txt in Library › Application Support › Rage Prompt. Cmd + R reloads the window.' + platformText('', ' On Windows, press Windows key + R, paste %LOCALAPPDATA%\\Rage Prompt\\log.txt and press Enter: it opens in Notepad. Beside it, log-engine.txt and log-errors.txt hold the latest run.')],
      ['The mic doesn’t work', 'Speaking needs Dictation on (System Settings › Keyboard), and Rage Prompt allowed under System Settings › Privacy & Security › Microphone and Speech Recognition. The mic is click to start, click to stop.' + platformText('', ' On Windows the mic isn’t available yet, so it’s hidden.')],
      ['The cover was drawn but not photographed', 'Keep Rage Prompt open on that game and press Make a cover again.'],
      ['The game hit an error', 'Press Fix it on the banner, or go back to an earlier version.'], ['The team answered instead of building', 'You asked a question, so it answered. Phrase it as an order (“make the jump higher”) and the team builds it.'],
      ['Report a bug from the app', 'Use Help › Report a bug in the sidebar. It opens the contact form with the app’s details filled in, which you can see and untick before sending.']],
    links: ['connect-your-ais', 'usage-and-limits', 'install-and-update'] },

  { slug: 'privacy', title: 'Privacy: what the app sends', desc: 'The anonymous usage counts the Rage Prompt app sends, exactly what is in them, and how to turn them off with one tick box.', blurb: 'The anonymous usage stats, exactly what is in them, and how to switch them off.',
    intro: 'Rage Prompt sends a few anonymous counts so we can see whether the app works and where it gets stuck. It’s on by default, there’s no popup about it, and one tick box turns it off. Here is exactly what is sent.',
    shot: null, alt: '',
    steps: [['Find the switch', 'Open the Help menu: click Help at the bottom of the sidebar, or the ? icon when the sidebar is narrow. The tick box is called “Share anonymous usage stats”.'],
      ['Switch it off', 'Untick “Share anonymous usage stats”. From then on nothing at all is sent, and anything still waiting to be sent is thrown away. Tick it again to turn it back on.'],
      ['What is sent', 'Short events such as: the app opened, AIs connected (how many, and which companies), a game created (browser or phone), a build started or finished (how long, how many AI turns, tests passed), a fix round, a cover kept, a plan limit reached, an update installed, a Help page opened, a tool connected. Each comes with the app version, the ' + platformText('macOS', 'system') + ' version and the chip type (' + platformText('Apple silicon or Intel', 'Apple silicon or Intel on Mac, x64 or ARM64 on Windows') + ')' + platformText('', ', plus whether it came from Mac or Windows') + '.'],
      ['When it is sent', 'Events are gathered and sent together about once a minute, and when you quit. If you’re offline, up to 200 wait for the next try; older ones are dropped.'],
      ['Who it goes to', 'Our server checks each event against the list below, drops anything else, and passes the rest to Google Analytics with a random ID made for your install. Our server doesn’t pass on your IP address, and the ID isn’t linked to your name or email.'],
      ['What is never sent', 'What you type or say, your games, their names or files, your email, keys, AI account details, or file paths.']],
    more: `<h2>Every event, and what it carries</h2><table><thead><tr><th>Event</th><th>Details sent with it</th></tr></thead><tbody>
<tr><td>App opened (first time, each time, once a day)</td><td>None</td></tr>
<tr><td>AIs connected</td><td>How many, and which companies (Claude, ChatGPT, Grok, Gemini, DeepSeek)</td></tr>
<tr><td>Game created</td><td>Kind of game (browser, phone and so on) and team size</td></tr>
<tr><td>Build started</td><td>Kind of game, and whether it’s a first build or a change</td></tr>
<tr><td>Build finished</td><td>Kind of game, first build or change, whether it worked, minutes, AI turns, tests passed out of tests run</td></tr>
<tr><td>Fix round</td><td>Kind of game and round number</td></tr>
<tr><td>Cover made</td><td>Whether you kept it</td></tr>
<tr><td>Plan limit reached</td><td>Which AI company</td></tr>
<tr><td>Update installed</td><td>The version you updated from</td></tr>
<tr><td>Help opened</td><td>Which Help page (for example help or contact)</td></tr>
<tr><td>Tool connected</td><td>Blender, ElevenLabs or Meshy</td></tr>
</tbody></table><p>The website counts visits separately; see the <a href="/fine-print/#stats">fine print</a>.</p>`,
    links: ['install-and-update', 'troubleshooting', 'uninstall'] },

  { slug: 'uninstall', title: 'Uninstall', desc: platformText('Uninstall Rage Prompt from your Mac with one line in Terminal: what it removes, and what stays behind, such as your games and keys.', 'Uninstall Rage Prompt on Mac with one line in Terminal, or on Windows from Settings or PowerShell. What it removes, and what stays.'), blurb: 'Remove the app, and what stays behind.',
    intro: platformText('There’s no uninstaller app. One line in Terminal removes Rage Prompt.', 'On Mac, one line in Terminal removes Rage Prompt. On Windows, use Settings or one line in PowerShell: see <a href="#windows">On Windows</a> below.'),
    shot: null, alt: '',
    steps: [['Quit Rage Prompt', 'Press Cmd + Q.'],
      ['Run the uninstall line', 'Paste the line from the <a href="/download/#uninstall">download page</a> into Terminal and press Return.']],
    more: `<h2>What it removes</h2><p>The app, its settings, and each game’s versions, chats and covers, which live in the app’s own folder.</p><h2>What stays</h2><ul><li>Your game folders in Documents › Rage Prompt.</li><li>Keys in the Keychain. Use Remove key in the app before uninstalling, or delete the “Rage Prompt” items in Keychain Access.</li><li>The AI companies’ own tools (Claude Code, Codex and so on) and their sign-ins.</li><li>The Dock icon, if you added one.</li></ul>${platformText('', `<h2 id="windows">On Windows</h2><p>Open Settings › Apps, find Rage Prompt and choose Uninstall. Or paste this into PowerShell:</p><div class="cmd"><pre tabindex="0" aria-label="Windows uninstall command">powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\\Rage Prompt\\app\\win\\uninstall.ps1"</pre></div><p>Your games in Documents › Rage Prompt stay, and so do save points and settings. To remove those too, add <code>-All</code> to the end of the PowerShell line. Saved tool keys are removed from Windows Credential Manager either way.</p>`)}`,
    links: ['your-files', 'install-and-update', 'privacy'] },
];
