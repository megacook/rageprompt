<p align="center">
  <a href="https://rageprompt.si/"><img src=".github/brand/banner.jpg" alt="Rage Prompt: turn your AIs into a game studio. An AI game maker for Mac and Windows PC. No code." width="100%"></a>
</p>

<p align="center">
  <a href="https://rageprompt.si/download/"><b>Download</b></a> &nbsp;·&nbsp;
  <a href="https://rageprompt.si/library/">Library</a> &nbsp;·&nbsp;
  <a href="https://rageprompt.si/guides/">Guides</a> &nbsp;·&nbsp;
  <a href="https://rageprompt.si/help/">Help</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center"><sub>Free beta &nbsp;·&nbsp; macOS and Windows &nbsp;·&nbsp; Uses the AI accounts you already have</sub></p>

---

## Turn your AIs into a game studio.

**Rage Prompt** gives ChatGPT, Claude, Gemini, Grok and DeepSeek a job each and lets you watch them make your game together, live. No code.

A studio needs a lead who plans the game and hands out the work, a builder who writes it, a designer who tunes what makes it fun, an artist, someone on sound, and a tester who catches bugs before you do. Any AI you've connected can take any of those jobs, and one team can mix models from different companies. One possible line-up: GPT-6.3 Astra as lead, Gemini 3.1 Pro building and Fable 5.2 testing.

You see every message they send each other, the code as it's written and the game growing on screen, and you can cut in whenever you like. They check each other's work, and when one hits its plan's limit the rest carry on. It all runs on the AI accounts you already have.

<p align="center">
  <img src="site/src/app/hero-build.jpg" alt="A game being built live in Rage Prompt, with the AI team's chat on the left and the game growing on the right" width="100%">
</p>

## How it works

1. **Connect your AIs.** Sign in to the ones you use, or add a key. Every AI you connect joins your team.
2. **Give each one a role.** Lead, Builder, Designer, Artist, Sound and Tester, each with any model from any company you've connected. Mix them however you like.
3. **Say what you want.** One line is enough. The Lead turns it into a plan and hands out the jobs.
4. **Watch them work.** The AIs talk to each other in one chat while the game grows live beside it. Every finished change is saved as a version you can go back to.

<table>
  <tr>
    <td width="50%"><img src="site/src/app/team.jpg" alt="Choosing the AI team: a model for each role"></td>
    <td width="50%"><img src="site/src/app/connect.jpg" alt="Connecting AI accounts"></td>
  </tr>
  <tr>
    <td><sub><b>Your studio.</b> Any model from any company, in any job.</sub></td>
    <td><sub><b>Your AIs.</b> Connect the accounts you already pay for, or use a free one.</sub></td>
  </tr>
  <tr>
    <td><img src="site/src/app/versions.jpg" alt="Versions of a game, each one you can go back to"></td>
    <td><img src="site/src/app/usage-open.jpg" alt="Usage per AI account and model"></td>
  </tr>
  <tr>
    <td><sub><b>Versions.</b> Nothing is lost. Go back any time.</sub></td>
    <td><sub><b>Usage.</b> See what each AI has used, by role and by game.</sub></td>
  </tr>
</table>

## Install

**Mac**: paste into Terminal:

```sh
curl -fsSL https://rageprompt.si/install.sh | sh
```

**Windows**: paste into PowerShell:

```powershell
irm https://rageprompt.si/install.ps1 | iex
```

No admin rights needed. Rage Prompt updates itself. Step-by-step help, requirements and uninstall are on the [download page](https://rageprompt.si/download/).

## Which AIs work

| AI | What it needs |
| --- | --- |
| ChatGPT | Works on a free account |
| Claude | A paid Claude plan |
| Grok | A paid plan |
| Gemini | A key, paid per use |
| DeepSeek | A key, paid per use |

Paid plans mostly buy bigger models and more turns before a limit. More in [Connect your AIs](https://rageprompt.si/help/connect-your-ais/) and [Usage and limits](https://rageprompt.si/help/usage-and-limits/).

## Privacy

Your games, chats and keys stay on your computer. Keys are kept in the macOS Keychain or Windows Credential Manager. The app sends anonymous usage stats, never prompts, games or files, and you can switch them off in the Help menu. Details: [What's sent](https://rageprompt.si/help/privacy/).

## Beta

Rage Prompt is in beta: expect rough edges. Found a bug? Use **Help › Report a bug** in the app or the [contact page](https://rageprompt.si/help/contact/).

---

<p align="center"><sub>Model and company names belong to their owners. Rage Prompt isn't affiliated with or endorsed by any AI company.<br>Bundled libraries keep their own licences: see <code>vendor/</code>.</sub></p>
