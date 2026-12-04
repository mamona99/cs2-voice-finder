import Image from "next/image";
import type { ReactNode } from "react";
import { Console } from "@/components/Console";
import { Icon } from "@/components/Icon";
import { MaskBuilder } from "@/components/MaskBuilder";

const REPO = "https://github.com/mamona99/cs2-voice-finder";
// Fixed asset name since 1.0.1, so this always downloads the newest release
const ZIP = `${REPO}/releases/latest/download/CS2-Voice-Finder-windows-x64.zip`;
const RELEASE = `${REPO}/releases/latest`;

function Download({ size = "lg" }: { size?: "lg" | "sm" }) {
  if (size === "sm") {
    return (
      <a
        href={ZIP}
        className="gloss inline-flex h-9 items-center gap-2 rounded-full pr-3.5 pl-3 text-[13.5px] font-semibold transition-transform duration-150 ease-out hover:gloss-hi active:scale-[0.97]"
      >
        <Icon name="download" className="size-4" />
        Download
      </a>
    );
  }
  return (
    <a
      href={ZIP}
      className="gloss-red group inline-flex h-12 items-center gap-3 rounded-full pr-1.5 pl-5.5 text-[15px] font-semibold tracking-[-0.005em] whitespace-nowrap transition-transform duration-150 ease-out hover:gloss-red-hi active:scale-[0.97]"
    >
      Download for Windows
      <span className="grid size-9 place-items-center rounded-full bg-black/15 transition-transform duration-200 ease-out group-hover:translate-y-0.5">
        <Icon name="download" className="size-[18px]" />
      </span>
    </a>
  );
}

function Chip({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex h-12 items-center gap-2 rounded-full border border-line-2 bg-white/4 px-5 text-[14px] font-medium text-text transition-[background-color,transform] duration-150 hover:bg-white/8 active:scale-[0.97]"
    >
      {children}
    </a>
  );
}

function Kbd({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <kbd
      className={`mono inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-[11.5px] ${
        accent ? "border-accent-line bg-accent-soft text-accent" : "border-line-2 bg-raise text-text"
      }`}
    >
      {children}
    </kbd>
  );
}

function CommandSection({
  id,
  command,
  lead,
  children,
  demo,
}: {
  id: string;
  command: ReactNode;
  lead: string;
  children: ReactNode;
  demo: ReactNode;
}) {
  return (
    <section id={id} className="grid scroll-mt-8 gap-10 border-t border-line pt-16 pb-20 lg:grid-cols-12 lg:gap-12 lg:pt-20 lg:pb-28">
      <div className="lg:col-span-5">
        <h2 className="mono text-[17px] leading-snug break-words text-text sm:text-[19px]">
          <span className="text-text-3">] </span>
          {command}
        </h2>
        <p className="wide mt-6 text-[26px] leading-[1.15] font-[660] tracking-[-0.02em] text-balance sm:text-[30px]">{lead}</p>
        <div className="mt-5 grid max-w-[46ch] gap-4 text-[15.5px] leading-[1.65] text-pretty text-text-2">{children}</div>
      </div>
      <div className="lg:col-span-7 lg:pt-1">{demo}</div>
    </section>
  );
}

const KEYS: { keys: string; action: string; cmd: string; accent?: boolean }[] = [
  { keys: "Space", action: "Pause / resume", cmd: "demo_togglepause" },
  { keys: "Home", action: "Back 10 seconds", cmd: "demo_gototick -640 relative" },
  { keys: "Page Up", action: "Forward 10 seconds", cmd: "demo_gototick +640 relative" },
  { keys: "Page Down", action: "Playback bar", cmd: "demoui" },
  { keys: "End", action: "Normal speed", cmd: "demo_timescale 1" },
  { keys: "Mouse 4", action: "Next player in your team", cmd: "spec_player …" },
  { keys: "Mouse 5", action: "Next opponent", cmd: "spec_player …", accent: true },
];

const RESTORE: { key: string; demo: string; own: string }[] = [
  { key: "SPACE", demo: "demo_togglepause", own: "+jump" },
  { key: "MOUSE4", demo: "vf_team_next", own: "+voicerecord" },
  { key: "MOUSE5", demo: "vf_enemy_next", own: "+lookatweapon" },
  { key: "HOME", demo: "demo_gototick -640 relative", own: "<unbound>" },
];

const FILES: { name: string; label: string; note: string; accent?: boolean }[] = [
  { name: "1-0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d-1-1.dem.zst", label: "FACEIT download", note: "Lands in Downloads, packed" },
  { name: "mirage_0312.dem", label: "Unpacked", note: "Into game\\csgo, named after map and date" },
  { name: "mirage_0312_OdyCSunmuted.dem", label: "Unmuted copy", note: "Muted players can be heard again", accent: true },
];

const PIPELINE: { title: string; sub: string; out: string; accent?: boolean }[] = [
  { title: "Demo file", sub: ".dem .zst .gz .bz2 .zip", out: "Python unpacks it" },
  { title: "demoparser2", sub: "Rust parser, Python API", out: "Players, slots, teams per round" },
  { title: "Voice mask", sub: "Σ 2^slot of the other team", out: "tv_listen_voice_indices", accent: true },
  { title: "vf_demo / vf_normal", sub: "Built from your CS2 key file", out: "Written into cfg\\" },
];

const LEARNED: { fact: ReactNode; detail: string }[] = [
  {
    fact: (
      <>
        <code className="mono text-[0.92em] text-text">spec_player N</code> counts from 1, the voice mask from 0.
      </>
    ),
    detail: "Slot 4 is spec_player 5. The team keys are built on that, checked in game.",
  },
  {
    fact: (
      <>
        <code className="mono text-[0.92em] text-text">demo_gototick</code> only jumps relative with a sign.
      </>
    ),
    detail: "+640 relative and -640 relative work; anything else is an absolute tick.",
  },
  {
    fact: "CS2 saves your key bindings only when the game closes.",
    detail: "And only the keys that differ from the default file, so vf_normal reads both.",
  },
  {
    fact: "Some FACEIT demos end without a footer.",
    detail: "The Rust parser stopped on them; a one-line patch in source2-demo reads them anyway.",
  },
  {
    fact: "Unmuted demos carry made-up SteamIDs.",
    detail: "So recognizing you falls back to your in-game name instead of your account.",
  },
];

const STACK = ["Python 3.13", "pywebview · WebView2", "demoparser2", "Rust", "PyInstaller", "4 languages", "MIT"];

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5 sm:px-8">
        <a href="#top" className="flex items-center gap-2.5" aria-label="CS2 Voice Finder, top of page">
          <Image src="/icon.png" alt="" width={26} height={26} className="rounded-[7px]" priority />
          <span className="text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap [font-stretch:118%]">
            <span className="font-semibold text-text-3">CS2</span> Voice Finder
          </span>
        </a>
        <nav className="flex items-center gap-1.5 sm:gap-2">
          <a
            href={REPO}
            className="inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13.5px] text-text-2 transition-colors duration-150 hover:text-text"
          >
            <Icon name="github" className="size-4" />
            <span className="hidden sm:inline">GitHub</span>
          </a>
          <Download size="sm" />
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-[1180px] px-5 sm:px-8">
        {/* First viewport: the line you paste, and what CS2 does with it */}
        <section className="pt-14 pb-20 sm:pt-20 lg:pb-28">
          <div className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
            <h1 className="wide text-[44px] leading-[0.98] font-[700] tracking-[-0.035em] text-balance sm:text-[64px] lg:col-span-7 lg:text-[76px]">
              Hear what the other team said.
            </h1>
            <div className="grid gap-7 lg:col-span-5 lg:pb-2">
              <p className="max-w-[40ch] text-[17px] leading-[1.6] text-pretty text-text-2">
                Drop a CS2 demo in. Paste one console line. The demo plays with the opponents&apos; voice chat on. Free, open
                source, and it never leaves your PC.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Download />
                <Chip href={REPO}>
                  <Icon name="github" className="size-4" />
                  Source
                </Chip>
              </div>
            </div>
          </div>
          <div className="mt-12 sm:mt-16">
            <Console />
            <p className="mt-4 px-1 text-[13px] text-text-3">
              Voice Finder writes this line for every demo. Click <span className="text-text-2">Copy all</span>, paste it into
              the CS2 console, press Enter.
            </p>
          </div>
        </section>

        <CommandSection
          id="voice"
          command={
            <>
              tv_listen_voice_indices <span className="font-semibold text-accent">451</span>
            </>
          }
          lead="Only the other team’s voice."
          demo={<MaskBuilder />}
        >
          <p>
            A demo records everyone&apos;s voice. CS2 plays the players whose server slots are in this number: slot n counts
            2<sup>n</sup>, and the opponents&apos; values add up.
          </p>
          <p>
            Voice Finder reads every round&apos;s teams from the demo, so a side switch at half time or a reconnect onto another slot
            doesn&apos;t throw it off.
          </p>
          <p>
            To know who the opponents are, it first finds you: it matches the Steam accounts that signed in on your PC against the
            players in the demo. Nothing to enter. The name it shows comes from the demo, your FACEIT nickname on FACEIT, your
            Steam name in Premier.
          </p>
        </CommandSection>

        <CommandSection
          id="keys"
          command="exec vf_demo"
          lead="Demo keys that feel like a video player."
          demo={
            <div className="shell">
              <ul className="core divide-y divide-line px-5 sm:px-6">
                {KEYS.map((k) => (
                  <li key={k.keys} className="grid grid-cols-[96px_1fr] items-center gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[110px_1fr_auto]">
                    <span>
                      <Kbd accent={k.accent}>{k.keys}</Kbd>
                    </span>
                    <span className={`text-[14.5px] ${k.accent ? "text-accent" : "text-text"}`}>{k.action}</span>
                    <span className="mono col-start-2 text-[11.5px] text-text-3 sm:col-start-3 sm:text-right">{k.cmd}</span>
                  </li>
                ))}
              </ul>
            </div>
          }
        >
          <p>
            Pause, jump ten seconds, open the playback bar. Two keys cycle the camera through only your team or only the
            opponents, set to the demo you opened last.
          </p>
          <p>Any key can be changed in the app: click, press the key you want, done. The jump length too.</p>
        </CommandSection>

        <CommandSection
          id="faceit"
          command={
            <>
              playdemo mirage_0312 start=<span className="font-semibold text-accent">500</span>
            </>
          }
          lead="FACEIT downloads, the way they arrive."
          demo={
            <div className="shell">
              <ol className="core grid gap-0 p-5 sm:p-6">
                {FILES.map((f, i) => (
                  <li key={f.name} className="relative grid grid-cols-[20px_1fr] gap-x-4 pb-6 last:pb-0">
                    {i < FILES.length - 1 && <span className="absolute top-6 bottom-0 left-[9.5px] w-px bg-line-2" aria-hidden="true" />}
                    <span
                      className={`mt-1.5 size-5 rounded-full ${
                        f.accent ? "bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent-line)]" : "bg-raise shadow-[inset_0_0_0_1px_var(--color-line-2)]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="grid min-w-0 gap-1.5">
                      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <span className={`text-[14px] font-semibold ${f.accent ? "text-accent" : "text-text"}`}>{f.label}</span>
                        <span className="text-[13px] text-text-3">{f.note}</span>
                      </p>
                      <p className="mono rounded-lg bg-white/3 px-3 py-2 text-[12px] break-all text-text-2 sm:text-[13px]">{f.name}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          }
        >
          <p>
            Drop the <code className="mono text-[0.9em] text-text">.dem.zst</code> straight from your Downloads folder.
            It&apos;s unpacked into your CS2 folder with a short name you can actually type.
          </p>
          <p>
            Every demo also gets an unmuted copy, so players who were muted during the match can be heard. Your original stays
            untouched. The demo starts at tick 500, past the warmup.
          </p>
        </CommandSection>

        <CommandSection
          id="restore"
          command="exec vf_normal"
          lead="Your own binds come back."
          demo={
            <div className="shell">
              <div className="core p-5 sm:p-6">
                <div className="grid grid-cols-[72px_1fr_1fr] gap-x-4 border-b border-line pb-3 text-[12px] text-text-3 sm:grid-cols-[90px_1fr_1fr]">
                  <span>Key</span>
                  <span>Demo keys</span>
                  <span>After vf_normal</span>
                </div>
                <ul className="divide-y divide-line">
                  {RESTORE.map((r) => (
                    <li key={r.key} className="mono grid grid-cols-[72px_1fr_1fr] items-baseline gap-x-4 py-3 text-[12px] sm:grid-cols-[90px_1fr_1fr] sm:text-[13px]">
                      <span className="text-text-2">{r.key}</span>
                      <span className="break-words text-text-3 line-through decoration-line-2">{r.demo}</span>
                      <span className="break-words text-text">{r.own}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] text-text-3">Example. The right column comes from your own CS2 key settings.</p>
              </div>
            </div>
          }
        >
          <p>
            Before you queue again, one line puts your own bindings back on every key the demo keys used. Voice Finder reads them
            from the key file CS2 keeps for your account.
          </p>
          <p>Your own configs, autoexec included, are never touched. It only writes its two files, vf_demo.cfg and vf_normal.cfg.</p>
        </CommandSection>

        {/* Local only: a different rhythm, the statement takes the full width */}
        <section id="local" className="scroll-mt-8 border-t border-line pt-16 pb-20 lg:pt-24 lg:pb-28">
          <p className="wide max-w-[18ch] text-[40px] leading-[1.02] font-[700] tracking-[-0.03em] text-balance sm:text-[56px]">
            Nothing leaves your <span className="text-accent">PC</span>.
          </p>
          <p className="mt-6 max-w-[56ch] text-[17px] leading-[1.6] text-pretty text-text-2">
            No account, no telemetry, no ads, no update check. The app makes no network requests. It never touches the CS2
            process, its memory or anti-cheat. Commands only run when you paste them.
          </p>
          <div className="mt-12 grid gap-4 md:grid-cols-2">
            <div className="shell">
              <div className="core h-full p-5 sm:p-6">
                <p className="text-[13px] font-semibold text-text-2">It reads</p>
                <ul className="mt-3 grid gap-2.5 text-[14.5px] leading-snug text-text">
                  <li>The demo you drop in</li>
                  <li>Where Steam and CS2 are installed</li>
                  <li>Your CS2 key settings, for vf_normal</li>
                  <li className="text-text-2">Folder names under Steam\userdata, to spot you in the demo (can be turned off)</li>
                </ul>
              </div>
            </div>
            <div className="shell">
              <div className="core h-full p-5 sm:p-6">
                <p className="text-[13px] font-semibold text-text-2">It writes</p>
                <ul className="mt-3 grid gap-2.5 text-[14.5px] leading-snug text-text">
                  <li>Unpacked and unmuted demos in game\csgo</li>
                  <li>vf_demo.cfg and vf_normal.cfg in game\csgo\cfg</li>
                  <li>Its settings in %APPDATA%\CS2 Voice Finder</li>
                  <li className="text-text-2">Your clipboard, when you click a copy button</li>
                </ul>
              </div>
            </div>
          </div>
          <p className="mt-5 text-[13.5px] text-text-3">
            Every file, with the reason, is listed in the{" "}
            <a href={`${REPO}#runs-100-locally`} className="text-text-2 underline decoration-line-2 hover:text-text hover:decoration-text-3">
              README
            </a>
            . The window is Windows&apos; own WebView2 showing local files, served on 127.0.0.1 only.
          </p>
        </section>

        <CommandSection
          id="built"
          command="python app.py --selftest"
          lead="How it’s built, and what I found out on the way."
          demo={
            <div className="grid gap-4">
              <div className="shell">
                <div className="core grid gap-5 p-5 sm:p-6">
                  <ol className="grid gap-2 sm:grid-cols-2">
                    {PIPELINE.map((p) => (
                      <li
                        key={p.title}
                        className={`grid content-start gap-1 rounded-cell px-3.5 py-3 ${
                          p.accent ? "bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent-line)]" : "bg-white/2 shadow-[inset_0_0_0_1px_var(--color-line)]"
                        }`}
                      >
                        <span className={`text-[13.5px] font-semibold ${p.accent ? "text-accent" : "text-text"}`}>{p.title}</span>
                        <span className="mono text-[10.5px] leading-snug text-text-3">{p.sub}</span>
                        <span className="mt-1 text-[12px] leading-snug text-text-2">{p.out}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="grid gap-1 rounded-cell bg-white/2 px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-[1fr_auto] sm:items-center">
                    <span className="text-[13.5px] font-semibold">
                      OdyCSUnmuter <span className="font-normal text-text-3">on every demo, automatically</span>
                    </span>
                    <span className="mono text-[10.5px] text-text-3">Rust · source2-demo 0.6.0, patched</span>
                  </div>
                  <ul className="flex flex-wrap gap-1.5">
                    {STACK.map((s) => (
                      <li key={s} className="rounded-full border border-line px-3 py-1 text-[12px] text-text-2">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="shell">
                <ul className="core divide-y divide-line px-5 sm:px-6">
                  {LEARNED.map((l, i) => (
                    <li key={i} className="grid gap-1 py-4">
                      <p className="text-[14.5px] leading-snug font-semibold text-text">{l.fact}</p>
                      <p className="text-[13.5px] leading-snug text-text-2">{l.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          }
        >
          <p>
            A small Python desktop app around a fast Rust demo parser, with a Rust unmuter next to it, packed into one folder
            with PyInstaller. The interface is plain HTML, CSS and JavaScript in a WebView2 window.
          </p>
          <p>
            CS2&apos;s demo commands are barely documented, so every key and number here was tried in game first. The notes below the diagram are what didn&apos;t work the way it looked.
          </p>
          <p>
            Built by{" "}
            <a href="https://github.com/mamona99" className="text-text underline decoration-line-2 hover:decoration-text-3">
              mamona99
            </a>
            . More projects on{" "}
            <a href="https://mamonaprojects.de" className="text-text underline decoration-line-2 hover:decoration-text-3">
              mamonaprojects.de
            </a>
            .
          </p>
        </CommandSection>

        {/* Close: the app itself and the download */}
        <section id="download" className="grid scroll-mt-8 items-center gap-12 border-t border-line pt-16 pb-24 lg:grid-cols-12 lg:pt-24 lg:pb-32">
          <div className="lg:col-span-5">
            <p className="wide text-[36px] leading-[1.04] font-[700] tracking-[-0.03em] text-balance sm:text-[44px]">
              Watch your next demo with their voice on.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Download />
              <Chip href={RELEASE}>All releases</Chip>
            </div>
            <dl className="mono mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[12.5px]">
              <dt className="text-text-3">Version</dt>
              <dd className="text-text-2">1.0.2</dd>
              <dt className="text-text-3">System</dt>
              <dd className="text-text-2">Windows 10 / 11, x64</dd>
              <dt className="text-text-3">Download</dt>
              <dd className="text-text-2">ZIP, 117 MB, nothing to install</dd>
              <dt className="text-text-3">License</dt>
              <dd className="text-text-2">MIT, open source</dd>
            </dl>
            <p className="mt-6 max-w-[46ch] text-[13.5px] leading-relaxed text-text-3">
              The exe isn&apos;t code-signed, so Windows may warn the first time: <span className="text-text-2">More info → Run anyway</span>.
              The release page lists its SHA-256 if you want to check the file.
            </p>
            <p className="mt-3 max-w-[46ch] text-[13.5px] leading-relaxed text-text-3">
              No setup: drop your first demo in. Until then the top right says{" "}
              <span className="text-text-2">Not detected yet</span>, after that it shows your name.
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="shell">
              <Image
                src="/app-result.png"
                alt="The Voice Finder window with the command for a Mirage demo, the team slots and the Copy all button"
                width={2080}
                height={1440}
                className="block h-auto w-full rounded-core"
                sizes="(min-width: 1024px) 680px, 100vw"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto grid max-w-[1180px] gap-6 px-5 py-10 text-[13px] text-text-3 sm:px-8 md:grid-cols-[1fr_auto] md:items-center">
          <p className="max-w-[60ch] leading-relaxed">
            Not affiliated with or endorsed by Valve or FACEIT. Counter-Strike and CS2 are trademarks of Valve Corporation.
            Unmuting by OdyCSUnmuter, demo parsing by demoparser2.
          </p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2">
            <a href={REPO} className="hover:text-text">GitHub</a>
            <a href={`${REPO}/blob/main/THIRD_PARTY_NOTICES.md`} className="hover:text-text">Licenses</a>
            <a href="https://mamonaprojects.de" className="hover:text-text">mamonaprojects.de</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
