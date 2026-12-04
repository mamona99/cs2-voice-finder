"""Renders video/short.html frame by frame into an MP4.

    python video/render.py                       -> out/voicefinder-9x16.mp4 (1080x1920 with sound, TikTok/Reddit)
                                                    + site/public/voicefinder-short.mp4 (720x1280, landing page)
                                                    + site/public/voicefinder-short.jpg (poster)
    python video/render.py --stills 1.5,5.8,9.5   -> out/still-XX.XX.png for a quick look

Needs: playwright (drives the installed Chrome or Edge) and imageio-ffmpeg (bundles ffmpeg).
The game clips come from out/clips/clipN.mp4 (cropped + blurred, all-intra for exact seeking) and clipN.wav;
the page is rendered silent and the clip sound is placed at the clip starts afterwards.
The page is served over a local HTTP server (127.0.0.1, random port) so the fonts load like on the site.
"""
import argparse
import functools
import http.server
import pathlib
import subprocess
import threading
import wave

import imageio_ffmpeg
from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = HERE / "out"
PUBLIC = ROOT / "site" / "public"


def serve() -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    handler.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", help="comma separated seconds, saves PNGs instead of the video")
    ap.add_argument("--fps", type=int, default=30)
    args = ap.parse_args()
    OUT.mkdir(exist_ok=True)
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    srv, port = serve()
    try:
        with sync_playwright() as pw:
            # The installed Chrome (or Edge) is enough, no Playwright browser download needed
            try:
                browser = pw.chromium.launch(channel="chrome")
            except Exception:  # noqa: BLE001
                browser = pw.chromium.launch(channel="msedge")
            page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
            page.goto(f"http://127.0.0.1:{port}/video/short.html?render")
            page.wait_for_function("window.ready === true", timeout=120_000)

            if args.stills:
                for s in args.stills.split(","):
                    page.evaluate(f"render({float(s)})")
                    page.screenshot(path=str(OUT / f"still-{float(s):05.2f}.png"))
                    print("still", s)
                return

            duration = page.evaluate("window.DURATION")
            frames = round(duration * args.fps)
            timeline = page.evaluate("window.TIMELINE")
            silent = OUT / "silent.mp4"
            master = OUT / "voicefinder-9x16.mp4"
            enc = subprocess.Popen(
                [ff, "-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "png", "-framerate", str(args.fps), "-i", "-",
                 "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-profile:v", "high",
                 "-movflags", "+faststart", str(silent)],
                stdin=subprocess.PIPE,
            )
            for i in range(frames):
                page.evaluate(f"render({i / args.fps})")
                enc.stdin.write(page.screenshot(type="png"))
                if i % 60 == 0:
                    print(f"frame {i}/{frames}", flush=True)
            enc.stdin.close()
            if enc.wait() != 0:
                raise SystemExit("ffmpeg failed")

            # Poster for the landing page: the end card
            page.evaluate(f"render({duration - 0.9})")
            page.screenshot(path=str(OUT / "poster.png"))
            browser.close()
    finally:
        srv.shutdown()

    # Sound: each clip's own audio at the moment its clip starts, short fades, loudness normalized
    parts, inputs = [], []
    for i, c in enumerate(timeline["clips"]):
        wav = OUT / "clips" / f"clip{i + 1}.wav"
        with wave.open(str(wav)) as w:
            dur = w.getnframes() / w.getframerate()
        ms = round(c["start"] * 1000)
        inputs += ["-i", str(wav)]
        parts.append(f"[{i + 1}:a]afade=t=in:d=0.08,afade=t=out:st={dur - 0.25:.3f}:d=0.25,adelay={ms}|{ms}[a{i}]")
    mix = ";".join(parts) + f";[a0][a1]amix=inputs=2:normalize=0:duration=longest,apad,atrim=0:{duration:.3f},"         "loudnorm=I=-16:TP=-1.5:LRA=11[a]"
    subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(silent), *inputs, "-filter_complex", mix,
                    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                    "-movflags", "+faststart", str(master)], check=True)

    web = PUBLIC / "voicefinder-short.mp4"
    subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(master), "-vf", "scale=720:1280:flags=lanczos",
                    "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                    "-movflags", "+faststart", str(web)], check=True)
    subprocess.run([ff, "-y", "-loglevel", "error", "-i", str(OUT / "poster.png"), "-vf", "scale=720:1280:flags=lanczos",
                    "-q:v", "4", str(PUBLIC / "voicefinder-short.jpg")], check=True)
    print("done", master, web)


if __name__ == "__main__":
    main()
