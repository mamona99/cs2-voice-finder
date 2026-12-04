<div align="center">

<img src="docs/icon.png" width="96" alt="CS2 Voice Finder icon">

# CS2 Voice Finder

**Hear what the other team said.**<br>
Drop a CS2 demo in, get the one console command that turns on the opponents' voice chat,<br>
plus demo keys to jump around and cycle through each team.

[![Download](https://img.shields.io/badge/Download-Windows%20x64-000000?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/mamona99/cs2-voice-finder/releases/latest)

![Runs 100% locally](https://img.shields.io/badge/runs-100%25%20locally-FF453A?style=flat-square)
![No account, no telemetry](https://img.shields.io/badge/no%20account-no%20telemetry-000000?style=flat-square)
![Windows 10 / 11](https://img.shields.io/badge/Windows-10%20%7C%2011-000000?style=flat-square)
![License MIT](https://img.shields.io/badge/license-MIT-000000?style=flat-square)

<img src="docs/screenshot-result.png" width="860" alt="CS2 Voice Finder showing the command for a Mirage demo">

</div>

---

## Contents

- [What it does](#what-it-does)
- [Quick start](#quick-start)
- [Demo keys](#demo-keys)
- [How the voice command works](#how-the-voice-command-works)
- [Runs 100% locally](#runs-100-locally)
- [Troubleshooting](#troubleshooting)
- [Build from source](#build-from-source)
- [Credits and licenses](#credits-and-licenses)

---

## What it does

| | |
|---|---|
| **One command for opponent voice** | Reads the demo, finds you, works out which server slots the other team had and builds `tv_listen_voice_indices` for exactly those players. |
| **Everything at once** | One copy button: load the demo keys, switch on opponent voice and start the demo, all in one console line. |
| **FACEIT downloads as they come** | Takes `.dem` and packed demos (`.dem.zst`, `.gz`, `.bz2`, `.zip`), unpacks them into your CS2 folder and gives them short names like `mirage_0312`. |
| **Muted players back** | Every demo gets an unmuted copy (via [OdyCSUnmuter](https://github.com/OdyCS/OdyCSUnmuter)), so players who were muted in the match can be heard. Your original stays untouched. |
| **Demo keys** | Pause, jump back and forward, playback bar, normal speed, and two keys that cycle through *your* team or the *opponents* only. All keys can be changed in the app. |
| **Your binds come back** | `exec vf_normal` puts your own bindings back on every key the demo keys used. |
| **Four languages** | English (default), Deutsch, Русский, Türkçe. |

## Quick start

1. **Download** the ZIP from [Releases](https://github.com/mamona99/cs2-voice-finder/releases/latest), unpack it anywhere and start `CS2 Voice Finder.exe`.
2. **Drop a demo** into the window, or click **Analyze latest download** for the newest demo in your Downloads folder. You don't have to enter your name first: until the first demo the top right says *Not detected yet*, then it shows your name from that demo.
3. Click **Copy all**.
4. In CS2, open the console, paste, press <kbd>Enter</kbd>. The demo starts with opponent voice on and the demo keys loaded.
5. **Before you play again**, type `exec vf_normal` in the console.

> [!TIP]
> The voice command stays active for the whole match, also after the side switch.

### How it knows which player you are

1. It looks at which Steam accounts have signed in on this PC (only the folder names under `Steam\userdata`).
2. It compares them with the players in the demo. Only one of your accounts played that match, so that player is you, even with several accounts on the PC.
3. The name shown is the one from the demo: your **FACEIT nickname** in FACEIT demos, your **Steam name** in Premier and Competitive demos. Your Steam login name is never read.

If two accounts from this PC played the same match, or Steam isn't found, it asks once which player you are and remembers it. Entering your in-game names in Settings is only a fallback.

## Demo keys

The app writes two config files into `game\csgo\cfg` and keeps them up to date:

| File | Load with | What it does |
|---|---|---|
| `vf_demo.cfg` | `exec vf_demo` | Binds the demo keys below. The team keys are set to the last demo you opened. |
| `vf_normal.cfg` | `exec vf_normal` | Puts your own bindings back on exactly those keys. |

| Action | Default key | CS2 command |
|---|---|---|
| Pause / resume | <kbd>Space</kbd> | `demo_togglepause` |
| Jump back 10 s | <kbd>Home</kbd> | `demo_gototick -640 relative` |
| Jump forward 10 s | <kbd>Page Up</kbd> | `demo_gototick +640 relative` |
| Demo playback bar | <kbd>Page Down</kbd> | `demoui` |
| Normal speed | <kbd>End</kbd> | `demo_timescale 1` |
| Next player in your team | <kbd>Mouse 4</kbd> (back side button) | `spec_player` cycle |
| Next opponent | <kbd>Mouse 5</kbd> (front side button) | `spec_player` cycle |

<img src="docs/screenshot-keys.png" width="560" alt="Demo keys dialog" align="right">

**Change them** under *Settings → Change demo keys*: click a field, press any key, mouse button or turn the mouse wheel. The dialog shows what each key normally does in your config, swaps keys if you pick one that's already used, and lets you set the jump length and the start tick for *Copy all*.

Key names follow the key's position, like CS2 does. On a German keyboard the app shows **Z**, the config says `y`, and both mean the same key.

<br clear="right">

<details>
<summary><b>Where do the restore values come from?</b></summary>

<br>

CS2 saves your bindings when the game closes, in
`Steam\userdata\<account>\730\local\cfg\cs2_user_keys_0_slot0.vcfg`. That file only lists keys you changed; every other key has the CS2 default from `game\csgo\cfg\user_keys_default.vcfg`. The app reads both.

If CS2 was closed while the demo keys were active, the file contains demo commands for those keys. The app ignores those and uses the last real binding it saw for that key, otherwise the CS2 default. Bindings the config format can't hold (for example ones with quotation marks) are left unbound and marked in `vf_normal.cfg`.

</details>

## How the voice command works

CS2 can play voice from specific players while you watch a demo:

```
tv_listen_voice_indices <mask>; tv_listen_voice_indices_h <mask>
```

`<mask>` is a bitmask over the server slots: slot *n* counts 2<sup>n</sup>. The app reads every player's slot and team for each round, so side switches and reconnects are covered, and adds up the slots of the other team.

| Opponent slots | 1 | 2 | 4 | 6 | 7 | Mask |
|---|---|---|---|---|---|---|
| Value 2<sup>slot</sup> | 2 | 4 | 16 | 64 | 128 | **214** |

The spectator numbers for `spec_player` are the slot + 1, which is how the team keys cycle through one team only.

## Runs 100% locally

> [!IMPORTANT]
> CS2 Voice Finder works completely on your PC. It sends nothing anywhere, has no account, no telemetry, no ads and no update check.

- **No internet.** The app makes no network requests. The window is Microsoft Edge WebView2 (part of Windows), showing the app's own local files through a small server that only listens on `127.0.0.1` inside the app.
- **No game access.** It never touches the CS2 process, its memory or anti-cheat (VAC, FACEIT). It only writes demo and `.cfg` files, and commands only run when *you* paste them into the console.

<details>
<summary><b>Every file it reads</b></summary>

<br>

| What | Why |
|---|---|
| The demo you drop in or pick | To read players, slots, teams and voice activity |
| Names, sizes and dates of demo files in your Downloads folder | For *Analyze latest download*; if a drop arrives without a path, to find the same file by name and size |
| Registry: Steam install path, location of your Downloads folder | To find Steam, CS2 and your downloads |
| `Steam\steamapps\libraryfolders.vdf` | To find CS2 in any Steam library |
| Folder names under `Steam\userdata` (account numbers only) | To recognize you in a demo; can be switched off in Settings |
| `Steam\userdata\<account>\730\local\cfg\cs2_user_keys_0_slot0.vcfg` | Your CS2 key bindings, for `vf_normal.cfg` |
| `game\csgo\cfg\user_keys_default.vcfg` | CS2 default bindings, for `vf_normal.cfg` |

</details>

<details>
<summary><b>Every file it writes</b></summary>

<br>

| Where | What |
|---|---|
| `game\csgo\<map>_<ddmm>.dem` | An unpacked copy of a packed demo (the archive stays where it was) |
| `game\csgo\<name>_OdyCSunmuted.dem` | The unmuted copy next to the demo; the original is not changed |
| `game\csgo\cfg\vf_demo.cfg`, `vf_normal.cfg` | The demo keys and the way back. Your own configs (`autoexec.cfg` etc.) are never touched |
| `%APPDATA%\CS2 Voice Finder\settings.json` | Settings, the list of recent demos, your demo keys |
| `%APPDATA%\CS2 Voice Finder\*.log` | Small diagnostic logs (last few hundred lines) |
| The app's own `.dll` files | Removes Windows' "downloaded from the internet" marker from them at start, so .NET can load them. Nothing else in the folder is changed |
| Clipboard | Only when you click a copy button |

Moving a demo into the CS2 folder happens only when you click *Move to CS2 folder*.

</details>

## Troubleshooting

<details>
<summary><b>Windows says "Windows protected your PC"</b></summary>

<br>

The exe isn't code-signed (that costs money every year), so SmartScreen warns about it. Click **More info → Run anyway**. You can check the download against the `.sha256` file on the release page, or build it yourself from this source.

</details>

<details>
<summary><b>"Failed to resolve Python.Runtime.Loader.Initialize" at start</b></summary>

<br>

Version 1.0.0 couldn't start when the ZIP was downloaded with a browser: Windows marks every unpacked file as "from the internet", and .NET then refuses to load the app's DLLs. **1.0.1 fixes this.** For 1.0.0, or if the app sits in a folder without write access (like `Program Files`): right-click the ZIP → *Properties* → tick *Unblock* → *OK*, then unpack it again.

</details>

<details>
<summary><b>The window stays empty</b></summary>

<br>

The app needs the Microsoft Edge WebView2 Runtime. It's preinstalled on Windows 11 and on current Windows 10. If it's missing, install the *Evergreen* runtime from Microsoft's WebView2 page.

</details>

<details>
<summary><b>"playdemo" can't find the demo</b></summary>

<br>

`playdemo` only opens demos inside `game\csgo`. Demos from elsewhere get a *Move to CS2 folder* button. If your CS2 is in an unusual place, set the folder under *Settings → CS2 folder for demos*.

</details>

<details>
<summary><b>It picked the wrong player as "me"</b></summary>

<br>

Click *Not you?* under the result and pick yourself; the app remembers it. With several Steam accounts on one PC, add your in-game names (comma separated) in Settings.

</details>

<details>
<summary><b>Unmuting failed</b></summary>

<br>

The analysis and the voice command still work, only the unmuted copy is missing. The error text is in `%APPDATA%\CS2 Voice Finder\unmute.log`. Use *Try again* in the result view.

</details>

<details>
<summary><b>My keys didn't come back after <code>exec vf_normal</code></b></summary>

<br>

CS2 writes your key file only when the game closes. A binding you changed in the current session isn't known to the app yet; set it once more in CS2 and it will be right from the next game start on.

</details>

## Build from source

Needs Windows, Python 3.13 and, for the unmuter, Rust.

```powershell
git clone https://github.com/mamona99/cs2-voice-finder
cd cs2-voice-finder
python -m pip install -r requirements.txt pyinstaller
python app.py                 # run from source
.\build.ps1                   # exe + ZIP in dist\
```

`build.ps1 -SkipRust` reuses an existing `bin\odycs-unmuter.exe`. `python app.py --selftest <demo>` runs the whole pipeline and prints the result.

<details>
<summary><b>Project layout</b></summary>

<br>

| Path | Content |
|---|---|
| `app.py` | Window (pywebview) and the API the interface calls |
| `voicefinder/core.py` | Steam/CS2 paths, unpacking, demo parsing, the voice mask |
| `voicefinder/binds.py` | `vf_demo.cfg` / `vf_normal.cfg`, reading the CS2 key files |
| `voicefinder/settings.py` | Settings and recent demos in `%APPDATA%` |
| `web/` | Interface (HTML, CSS, JS), texts in four languages in `i18n.js` |
| `unmuter/` | OdyCSUnmuter (Rust) with a vendored, slightly patched `source2-demo` |
| `voicefinder.spec`, `build.ps1` | Packaging with PyInstaller |
| `site/` | Landing page at [voicefinder.mamonaprojects.de](https://voicefinder.mamonaprojects.de) (Next.js static export) |
| `video/` | Promo video: `short.html` animates every frame, `render.py` records it with Chrome and adds the demo clips' sound (ffmpeg) |

</details>

## Credits and licenses

CS2 Voice Finder is MIT licensed, see [LICENSE](LICENSE). It is built on:

- [demoparser2](https://github.com/LaihoE/demoparser) by LaihoE (MIT) for reading demos
- [OdyCSUnmuter](https://github.com/OdyCS/OdyCSUnmuter) (MIT) with [source2-demo](https://github.com/Rupas1k/source2-demo) by Rupas1k (MIT / Apache-2.0) for unmuting
- [pywebview](https://github.com/r0x0r/pywebview) (BSD-3-Clause) for the window
- [Hubot Sans](https://github.com/github/hubot-sans) and [Martian Mono](https://github.com/evilmartians/mono) (SIL Open Font License)

Every bundled component and its license is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); the full license texts ship in [`licenses/`](licenses).

<sub>Not affiliated with or endorsed by Valve or FACEIT. Counter-Strike and CS2 are trademarks of Valve Corporation.</sub>
