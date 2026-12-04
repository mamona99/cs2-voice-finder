import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const hubot = localFont({
  src: "./fonts/hubot-sans.woff2",
  variable: "--font-hubot",
  weight: "200 900",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
  display: "swap",
});
const martian = localFont({
  src: "./fonts/martian-mono.woff2",
  variable: "--font-martian",
  weight: "100 800",
  declarations: [{ prop: "font-stretch", value: "75% 112.5%" }],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://voicefinder.mamonaprojects.de"),
  title: "CS2 Voice Finder: hear what the other team said",
  description:
    "Drop a CS2 demo in and get one console line that plays it with the opponents' voice chat on. Free, open source, runs only on your PC.",
  openGraph: {
    title: "CS2 Voice Finder",
    description: "One console line, and you hear what the other team said. Free, open source, runs only on your PC.",
    images: ["/app-result.png"],
  },
};

export const viewport: Viewport = { themeColor: "#000000" };

const CONTRACT = `<!--
THESIS: The page is a CS2 console session. Every section is one command the player will really type, with what it does beside it. Refuses the screenshot hero and the feature-card grid.
OWN-WORLD: The app's world: true black ground, #0A0A0B shells (6px padding, 22px) around #111112 cores (16px), glossy white pill buttons with black ink, red #FF453A only for opponent slots and values, Hubot Sans wide for words, Martian Mono only for commands, 10px slot cells.
STORY: A player understands one pasted line gives opponent voice, believes it stays on their PC and leaves their setup as it was, and downloads. A recruiter sees how it is built and what was verified in game.
FIRST VIEWPORT: Wordmark and Download pill on top; headline left over a one-line sub and the glossy Download button; below, full-width console shell that pastes the Copy-all line, echoes three commands, 451 in red.
FORM: Konsolen-Sitzung, position 3 of 7 on the ordered list, seed 38190e79.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
-->`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${hubot.variable} ${martian.variable}`}>
      <body className="min-h-dvh antialiased">
        <div hidden dangerouslySetInnerHTML={{ __html: CONTRACT }} />
        {children}
      </body>
    </html>
  );
}
