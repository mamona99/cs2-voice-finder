"""Einstellungen und Verlauf in %APPDATA%\\CS2 Voice Finder\\settings.json."""
from __future__ import annotations

import json
import os
import threading
import time
from pathlib import Path

DIR = Path(os.environ.get("VF_SETTINGS_DIR") or Path(os.environ.get("APPDATA", Path.home())) / "CS2 Voice Finder")
FILE = DIR / "settings.json"
MAX_RECENT = 8

LANGS = ("de", "en", "ru", "tr")
DEFAULTS = {
    "name": "", "steamid": "", "auto_steam": True, "demo_dir": "", "lang": "en", "recent": [],
    # Demo keys (voicefinder/binds.py): action -> key, seek seconds, start tick of the copy command,
    # last real bindings of the keys vf_demo uses, every key vf_demo has used, last demo written.
    "keys": {}, "seek_s": 10, "start_tick": 500, "normal_binds": {}, "keys_seen": [], "last_spec": "",
}


def load() -> dict:
    try:
        data = json.loads(FILE.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    out = {**DEFAULTS, **data}
    if out["lang"] not in LANGS:  # older versions saved "" for the system language
        out["lang"] = "en"
    return out


def save(data: dict) -> dict:
    DIR.mkdir(parents=True, exist_ok=True)
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(FILE)
    return data


def update(**changes) -> dict:
    data = load()
    data.update(changes)
    return save(data)


def add_recent(result: dict) -> dict:
    data = load()
    entry = {"analyzed_at": int(time.time()), "result": result}
    rest = [r for r in data["recent"] if r["result"]["path"] != result["path"]]
    data["recent"] = [entry, *rest][:MAX_RECENT]
    return save(data)


def patch_recent(path: str, changes: dict) -> dict:
    """Felder eines Verlaufseintrags ergänzen, ohne ihn nach oben zu schieben."""
    data = load()
    for r in data["recent"]:
        if r["result"]["path"] == path:
            r["result"].update(changes)
    return save(data)


_log_lock = threading.Lock()  # JS- und Python-Drop schreiben fast gleichzeitig


def log(name: str, text: str, keep: int = 200) -> None:
    """Kleines Diagnose-Log im Einstellungsordner (nur die letzten `keep` Zeilen)."""
    with _log_lock:
        try:
            DIR.mkdir(parents=True, exist_ok=True)
            f = DIR / name
            lines = f.read_text(encoding="utf-8").splitlines() if f.exists() else []
            lines.append(f"{time.strftime('%Y-%m-%d %H:%M:%S')} {text}")
            f.write_text("\n".join(lines[-keep:]) + "\n", encoding="utf-8")
        except OSError:
            pass


def remove_recent(path: str) -> dict:
    data = load()
    data["recent"] = [r for r in data["recent"] if r["result"]["path"] != path]
    return save(data)
