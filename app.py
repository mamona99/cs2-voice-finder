"""CS2 Voice Finder: Demo reinziehen, Befehl für die Gegner-Voice kopieren."""
from __future__ import annotations

import ctypes
import json
import os
import subprocess
import sys
import threading
from datetime import datetime
from pathlib import Path

import webview
from webview.dom import DOMEventHandler

from voicefinder import binds, core, settings

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).parent))
GROUND = (0x00, 0x00, 0x00)  # muss zu --ground in web/app.css passen
UNMUTER = ROOT / "bin" / "odycs-unmuter.exe"  # gebaut aus unmuter/ (OdyCSUnmuter)


class Api:
    def __init__(self):
        self._window = None
        self._cache: dict[str, core.ParsedDemo] = {}
        self._lock = threading.Lock()

    # -------------------------------------------------- Start / Einstellungen
    @staticmethod
    def _public_settings(s: dict) -> dict:
        eff = core.demo_dir(s["demo_dir"])
        return {
            "name": s["name"], "steamid": s["steamid"], "auto_steam": s["auto_steam"], "lang": s["lang"],
            "demo_dir_custom": s["demo_dir"],
            "demo_dir_default": core.default_demo_dir(),
            "demo_dir": eff,
            "demo_dir_check": core.check_demo_dir(eff),
        }

    @staticmethod
    def _recent(s: dict) -> list:
        """Verlauf mit aktuellem playdemo-Stand (Ordner kann sich geändert haben, Dateien verschoben)."""
        eff = core.demo_dir(s["demo_dir"])
        for e in s["recent"]:
            r = e["result"]
            r.update(core.play_info(r["path"], eff))
            r["exists"] = os.path.isfile(r["path"])
            r["unmuted"] = Api._unmuted(r, eff)
        return s["recent"]

    @staticmethod
    def _unmuted(r: dict, dest: str):
        """Aktueller Stand der entstummten Kopie, gemerkte Ergebnisse (muted_found) bleiben erhalten."""
        now = core.unmute_info(r["path"], dest)["unmuted"]
        prev = r.get("unmuted") or {}
        return {**prev, **now} if now else None

    def bootstrap(self):
        s = settings.load()
        return {
            "settings": self._public_settings(s),
            "recent": self._recent(s),
            "steam_accounts": len(core.local_steam_ids()),
            "unmuter": UNMUTER.is_file(),
            "latest": core.latest_download(),
            "binds": binds.info(s),
        }

    def latest_download(self):
        return core.latest_download()

    def check_dir(self, path: str):
        return core.check_demo_dir((path or "").strip().strip('"'))

    def save_settings(self, name: str, auto_steam: bool, demo_dir: str = ""):
        custom = (demo_dir or "").strip().strip('"')
        if custom and os.path.normcase(os.path.normpath(custom)) == os.path.normcase(core.default_demo_dir()):
            custom = ""  # Standard braucht keinen eigenen Eintrag
        s = settings.update(name=(name or "").strip(), auto_steam=bool(auto_steam), demo_dir=custom)
        return {"settings": self._public_settings(s), "recent": self._recent(s)}

    def set_lang(self, lang: str):
        if lang in settings.LANGS:
            settings.update(lang=lang)
        return True

    def clear_recent(self):
        settings.update(recent=[])
        return []

    def remove_recent(self, path: str):
        return settings.remove_recent(path)["recent"]

    # -------------------------------------------------- Dateien wählen
    def pick_file(self):
        res = self._window.create_file_dialog(
            webview.FileDialog.OPEN,
            directory=core.downloads_dir(),
            file_types=("CS2 Demos (*.dem;*.zst;*.gz;*.bz2;*.zip)", "All files (*.*)"),
        )
        return res[0] if res else None

    def pick_folder(self):
        s = settings.load()
        res = self._window.create_file_dialog(webview.FileDialog.FOLDER, directory=core.demo_dir(s["demo_dir"]) or "")
        return res[0] if res else None

    # -------------------------------------------------- Demo auswerten
    def analyze(self, path: str):
        try:
            s = settings.load()
            known = {e["result"].get("source_key"): e["result"]["path"] for e in s["recent"] if e["result"].get("source_key")}
            with self._lock:
                demo, info = core.load_demo(path, core.demo_dir(s["demo_dir"]), known)
                self._cache = {demo.path: (demo, info)}
            return self._finish(demo, info, *core.find_me(demo, s))
        except core.AnalyzeError as e:
            return e.to_dict()
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "code": "crash", "message": f"Unerwarteter Fehler beim Auswerten: {e}", "detail": str(e)}

    def move_demo(self, path: str):
        """Eine .dem außerhalb des CS2-Ordners dorthin verschieben, damit playdemo sie findet."""
        try:
            s = settings.load()
            dest = core.demo_dir(s["demo_dir"])
            if not dest:
                return core.AnalyzeError("no_demo_dir", "Der CS2-Ordner wurde nicht gefunden. Trag ihn in den Einstellungen ein.").to_dict()
            with self._lock:
                demo, info = self._cache.get(path) or (core.parse_demo(path), {"source_file": None, "source_key": None})
                when = datetime.fromtimestamp(os.stat(path).st_mtime)
                demo.path = core.place(path, dest, demo.map_name, when, keep_name=True)
                self._cache = {demo.path: (demo, info)}
            settings.remove_recent(path)
            return self._finish(demo, info, *core.find_me(demo, s))
        except core.AnalyzeError as e:
            return e.to_dict()
        except OSError as e:
            return core.AnalyzeError("move_failed", f"Verschieben fehlgeschlagen ({e}).", detail=str(e)).to_dict()

    def choose_me(self, path: str, steamid: str):
        try:
            with self._lock:
                cached = self._cache.get(path)
                if cached is None:  # z. B. aus dem Verlauf geöffnet
                    entry = next((e["result"] for e in settings.load()["recent"] if e["result"]["path"] == path), {})
                    cached = (core.parse_demo(path), {"source_file": entry.get("source_file"), "source_key": entry.get("source_key")})
                    self._cache = {path: cached}
            demo, info = cached
            if steamid not in demo.players:
                return core.AnalyzeError("bad_player", "Dieser Spieler ist nicht in der Demo.").to_dict()
            name = core.add_name(settings.load().get("name", ""), demo.players[steamid]["name"])
            if core.is_synthetic_id(steamid):  # entstummte Demo: Ersatz-ID nicht als deine SteamID merken
                settings.update(name=name)
            else:
                settings.update(steamid=steamid, name=name)
            return self._finish(demo, info, steamid, "picked")
        except core.AnalyzeError as e:
            return e.to_dict()

    def _finish(self, demo, info, me_id, method):
        if me_id is not None and method == "steam" and not settings.load().get("name"):
            # Erster Start: erkannten Namen als Voreinstellung merken
            settings.update(name=demo.players[me_id]["name"], steamid=me_id)
        if me_id is None:
            s = settings.load()
            return {
                "ok": False,
                "code": "me_not_found",
                "message": "Du wurdest in dieser Demo nicht gefunden.",
                "searched_name": s.get("name", ""),
                "path": demo.path,
                "map": demo.map_name,
                "file": Path(demo.path).name,
                "players": core.player_list(demo),
            }
        dest = core.demo_dir(settings.load()["demo_dir"])
        result = core.evaluate(demo, me_id, method)
        result.update(core.play_info(demo.path, dest))
        result.update(info)
        prev = next((e["result"] for e in settings.load()["recent"] if e["result"]["path"] == demo.path), {})
        result["unmuted"] = self._unmuted({"path": demo.path, "unmuted": prev.get("unmuted")}, dest)
        saved = settings.add_recent(result)
        return {"ok": True, "result": result, "recent": saved["recent"], "name": saved["name"], "steamid": saved["steamid"]}

    # -------------------------------------------------- Entstummen
    def unmute(self, path: str):
        """OdyCSUnmuter auf die Demo anwenden; Ergebnis kommt als 'unmuted' an den Verlaufseintrag."""
        try:
            dest = core.demo_dir(settings.load()["demo_dir"])
            res = core.unmute(str(UNMUTER), path)
            settings.log("unmute.log", f"ok {path}\n{res['log'][-3000:]}", keep=400)
            unmuted = {**core.unmute_info(path, dest)["unmuted"], "muted_found": res["muted_found"], "stats": res["stats"]}
            settings.patch_recent(path, {"unmuted": unmuted})
            return {"ok": True, "unmuted": unmuted, "recent": self._recent(settings.load())}
        except core.AnalyzeError as e:
            settings.log("unmute.log", f"fail {path}: {e.message}\n{e.log[-3000:]}", keep=400)
            return e.to_dict()
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "code": "crash", "message": f"Unerwarteter Fehler beim Entstummen: {e}", "detail": str(e)}

    # -------------------------------------------------- Demo-Tasten (vf_demo.cfg / vf_normal.cfg)
    @staticmethod
    def _write_cfgs(s: dict, path: str) -> dict:
        r = next((e["result"] for e in s["recent"] if e["result"]["path"] == path), None) if path else None
        res = binds.write_cfgs(s, r)
        if res.get("ok"):
            settings.update(last_spec=r["path"] if r else "", **res.pop("save"))
        else:
            settings.log("spec.log", f"fail {path}: {res}")
        return res

    def get_binds(self):
        return binds.info(settings.load())

    def save_binds(self, keys: dict, seek_s: int, start_tick: int):
        """Tasten aus dem Dialog speichern und beide cfgs neu schreiben (Teams der zuletzt geöffneten Demo)."""
        try:
            s = settings.update(**binds.clean(keys, seek_s, start_tick))
            res = self._write_cfgs(s, s.get("last_spec", ""))
            return {**res, "binds": binds.info(settings.load())}
        except Exception as e:  # noqa: BLE001
            settings.log("spec.log", f"crash save_binds: {e}")
            return {"ok": False, "code": "crash", "detail": str(e), "binds": binds.info(settings.load())}

    def write_spec(self, path: str):
        """Team-Durchschaltung der geöffneten Demo in vf_demo.cfg eintragen, vf_normal.cfg auffrischen."""
        try:
            s = settings.load()
            if not any(e["result"]["path"] == path for e in s["recent"]):
                return {"ok": False, "code": "spec_no_result"}
            return self._write_cfgs(s, path)
        except Exception as e:  # noqa: BLE001 - darf die Anzeige nie blockieren
            settings.log("spec.log", f"crash {path}: {e}")
            return {"ok": False, "code": "crash", "detail": str(e)}

    # -------------------------------------------------- Drag & Drop
    def find_dropped(self, name: str, size: int):
        """Fallback, wenn beim Reinziehen kein Pfad ankommt: Datei in Downloads, CS2-Ordner, Desktop suchen."""
        s = settings.load()
        extra = sorted({os.path.dirname(e["result"]["path"]) for e in s["recent"]})
        hit = core.find_dropped(os.path.basename(name or ""), int(size or 0), core.demo_dir(s["demo_dir"]), extra)
        settings.log("drop.log", f"fallback name={name!r} size={size} -> {hit}")
        return hit

    def log(self, text: str):
        settings.log("drop.log", str(text)[:500])
        return True

    # -------------------------------------------------- Zwischenablage
    def copy(self, text: str):
        # clip.exe ist in Windows enthalten; reiner ASCII-Text, daher keine Kodierungsprobleme
        subprocess.run(["clip"], input=text.encode("ascii", "ignore"), check=True,
                       creationflags=subprocess.CREATE_NO_WINDOW)
        return True


def _dark_title_bar(window):
    try:
        hwnd = window.native.Handle.ToInt32()
        dwm = ctypes.windll.dwmapi
        on = ctypes.c_int(1)
        dwm.DwmSetWindowAttribute(hwnd, 20, ctypes.byref(on), 4)  # dunkler Modus
        r, g, b = GROUND
        color = ctypes.c_int(r | (g << 8) | (b << 16))
        dwm.DwmSetWindowAttribute(hwnd, 35, ctypes.byref(color), 4)  # Titelleisten-Farbe (Win11)
    except Exception:  # noqa: BLE001 - rein kosmetisch
        pass
    try:
        from System.Drawing import Icon  # pythonnet, kommt mit pywebview

        window.native.Icon = Icon(str(ROOT / "web" / "icon.ico"))
    except Exception:  # noqa: BLE001
        pass


def _bind(window):
    _dark_title_bar(window)

    def on_drop(e):
        files = e.get("dataTransfer", {}).get("files", [])
        paths = [f.get("pywebviewFullPath") for f in files if f.get("pywebviewFullPath")]
        settings.log("drop.log", f"python drop: files={json.dumps(files)[:400]} paths={paths}")
        if paths:
            window.evaluate_js(f"window.vf && window.vf.onDropPath({json.dumps(paths[0])})")

    doc = window.dom.document
    doc.events.dragover += DOMEventHandler(lambda e: None, prevent_default=True, stop_propagation=False)
    doc.events.drop += DOMEventHandler(on_drop, prevent_default=True, stop_propagation=False)

    if "--selftest" in sys.argv:  # interner Test: Demo wie per Drop übergeben, Ergebnis aus dem DOM lesen
        import time
        demo = sys.argv[sys.argv.index("--selftest") + 1]
        time.sleep(2)
        window.evaluate_js(f"window.vf.onDropPath({json.dumps(demo)})")
        time.sleep(5)
        out = window.evaluate_js(
            "JSON.stringify({cmd: document.querySelector('#cmdText')?.innerText,"
            " play: document.querySelector('.command-text-s')?.innerText || document.querySelector('.cmd-warn')?.innerText,"
            " note: document.querySelector('.cmd-note')?.innerText,"
            " spec: document.querySelector('#specNote')?.innerText,"
            " all: document.querySelector('#allText')?.innerText,"
            " profile: document.querySelector('#profileName').textContent,"
            " recent: document.querySelectorAll('.recent-item').length,"
            " icons: document.querySelectorAll('#sprite symbol').length,"
            " font: document.fonts.check('16px \"Hubot Sans\"')})")
        print("SELFTEST", out, flush=True)
        settings.log("selftest.log", out)  # die exe hat keine Konsole
        window.destroy()


def _unblock_bundle() -> None:
    """Remove the "downloaded from the internet" marker (Zone.Identifier stream) from the app's own DLLs.

    Windows puts it on every file unpacked from a downloaded ZIP. The .NET Framework then refuses to
    load pythonnet's Python.Runtime.dll and the WebView2 DLLs ("Failed to resolve
    Python.Runtime.Loader.Initialize") and the window never opens. The user has already chosen to
    start this exe, so only the bundled .dll files next to it are touched. Native .pyd/.exe loading
    is not affected by the marker. A folder without write access (e.g. Program Files) is skipped silently.
    """
    if not getattr(sys, "frozen", False) or os.name != "nt":
        return
    for dirpath, _dirs, files in os.walk(ROOT):
        for name in files:
            if name.lower().endswith(".dll"):
                try:
                    os.remove(os.path.join(dirpath, name) + ":Zone.Identifier")
                except OSError:
                    pass  # no marker, or no write access


def main():
    _unblock_bundle()
    api = Api()
    window = webview.create_window(
        "CS2 Voice Finder",
        str(ROOT / "web" / "index.html"),
        js_api=api,
        width=1040,
        height=720,
        min_size=(760, 560),
        background_color="#%02X%02X%02X" % GROUND,
    )
    api._window = window
    webview.start(_bind, window, http_server=True, debug="--debug" in sys.argv)


if __name__ == "__main__":
    main()
