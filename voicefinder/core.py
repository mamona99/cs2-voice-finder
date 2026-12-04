"""Demo-Auswertung: Spieler-Slots, Teams und Voice-Aktivität aus einer CS2-Demo.

tv_listen_voice_indices erwartet eine Bitmaske über die Server-Slots der Spieler
(Slot n zählt 2^n). In demoparser2 ist user_id genau dieser Slot.
"""
from __future__ import annotations

import bz2
import collections
import datetime as dt
import gzip
import os
import re
import shutil
import subprocess
import time
import uuid
import winreg
import zipfile
from dataclasses import dataclass, field
from pathlib import Path

STEAMID64_BASE = 76561197960265728
DEMO_MAGIC = b"PBDEMS2\x00"
ARCHIVE_EXT = (".zst", ".gz", ".bz2", ".zip")
SHORT_NAME = re.compile(r"[A-Za-z0-9_\-]{1,24}")


class AnalyzeError(Exception):
    """code wird in der Oberfläche übersetzt (web/i18n.js, err.<code>); message ist der deutsche Fallback."""

    def __init__(self, code: str, message: str, players: list | None = None, log: str = "", detail: str = "", dir: str = ""):
        super().__init__(message)
        self.code = code
        self.message = message
        self.players = players or []
        self.log = log
        self.detail = detail
        self.dir = dir

    def to_dict(self) -> dict:
        return {"ok": False, "code": self.code, "message": self.message, "detail": self.detail, "dir": self.dir}


@dataclass
class ParsedDemo:
    path: str
    map_name: str
    server: str
    rounds: int
    # steamid -> {"name", "slots": set, "teams_by_round": {tick: team_num}}
    players: dict = field(default_factory=dict)
    voice: collections.Counter = field(default_factory=collections.Counter)
    round_ticks: list = field(default_factory=list)


# ---------------------------------------------------------------- Steam

def steam_path() -> Path | None:
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
            return Path(winreg.QueryValueEx(k, "SteamPath")[0])
    except OSError:
        default = Path(r"C:\Program Files (x86)\Steam")
        return default if default.exists() else None


_KV_TOKEN = re.compile(r'"((?:[^"\\]|\\.)*)"|([{}])|//[^\n]*')
_KV_ESC = {"n": "\n", "t": "\t"}


def _kv_unescape(v: str) -> str:
    return re.sub(r"\\(.)", lambda m: _KV_ESC.get(m.group(1), m.group(1)), v)


def parse_kv(text: str) -> dict:
    """Valve KeyValues text (libraryfolders.vdf, CS2 .vcfg) as nested dicts. Later duplicates win."""
    root: dict = {}
    stack, key = [root], None
    unesc = _kv_unescape
    for m in _KV_TOKEN.finditer(text):
        string, brace = m.group(1), m.group(2)
        if brace == "{":
            child: dict = {}
            if key is not None:
                stack[-1][key] = child
            stack.append(child)
            key = None
        elif brace == "}":
            if len(stack) > 1:
                stack.pop()
            key = None
        elif string is None:
            continue  # comment
        elif key is None:
            key = unesc(string)
        else:
            stack[-1][key] = unesc(string)
            key = None
    return root


def steam_libraries() -> list[Path]:
    """Steam library folders, the ones that contain CS2 (app 730) first."""
    sp = steam_path()
    if not sp:
        return []
    libs, with_cs2 = [], []
    try:
        kv = parse_kv((sp / "steamapps" / "libraryfolders.vdf").read_text(encoding="utf-8", errors="replace"))
        for lib in (kv.get("libraryfolders") or {}).values():
            if isinstance(lib, dict) and isinstance(lib.get("path"), str):
                apps = lib.get("apps") if isinstance(lib.get("apps"), dict) else {}
                (with_cs2 if "730" in apps else libs).append(Path(lib["path"]))
    except OSError:
        pass
    return with_cs2 + libs + [sp]


def default_demo_dir() -> str:
    """game\\csgo of the CS2 install, in whichever Steam library it is."""
    for lib in steam_libraries():
        d = lib / "steamapps" / "common" / "Counter-Strike Global Offensive" / "game" / "csgo"
        if d.is_dir():
            return str(d.resolve())  # resolve() holt die echte Groß-/Kleinschreibung (Registry liefert klein)
    return ""


def demo_dir(custom: str = "") -> str:
    """Ordner, aus dem playdemo abspielt: eigener Pfad aus den Einstellungen, sonst Standard."""
    if custom and os.path.isdir(custom):
        return str(Path(custom).resolve())
    return default_demo_dir()


def check_demo_dir(path: str) -> dict:
    p = Path(path) if path else None
    exists = bool(p and p.is_dir())
    return {
        "path": str(p) if p else "",
        "exists": exists,
        "looks_like_cs2": exists and play_root(str(p)) is not None,
    }


def downloads_dir() -> str:
    try:
        key = r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders"
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, key) as k:
            raw = winreg.QueryValueEx(k, "{374DE290-123F-4565-9164-39C4925E467B}")[0]
        d = os.path.expandvars(raw)
        if os.path.isdir(d):
            return d
    except OSError:
        pass
    return str(Path.home() / "Downloads")


def _demo_files(folder: str):
    try:
        for e in os.scandir(folder):
            low = e.name.lower()
            if e.is_file() and (low.endswith(".dem") or low.endswith(tuple(".dem" + x for x in ARCHIVE_EXT))):
                yield e
    except OSError:
        return


def latest_download() -> dict | None:
    """Neueste Demo (.dem oder .dem.zst usw.) im Download-Ordner, fertig für einen Klick."""
    newest = max(_demo_files(downloads_dir()), key=lambda e: e.stat().st_mtime, default=None)
    if not newest:
        return None
    st = newest.stat()
    return {"path": newest.path, "file": newest.name, "size": st.st_size, "age_s": max(0, int(time.time() - st.st_mtime))}


def find_dropped(name: str, size: int, dest_dir: str, extra_dirs: list[str]) -> str | None:
    """Fallback, wenn beim Reinziehen kein Pfad ankommt: dieselbe Datei (Name + Größe) in den üblichen Ordnern suchen."""
    folders = [downloads_dir(), dest_dir, str(Path.home() / "Desktop"), *extra_dirs]
    seen = set()
    for f in folders:
        if not f or os.path.normcase(f) in seen:
            continue
        seen.add(os.path.normcase(f))
        cand = os.path.join(f, name)
        try:
            if os.path.isfile(cand) and (not size or os.path.getsize(cand) == size):
                return cand
        except OSError:
            continue
    return None


def local_steam_ids() -> set[str]:
    """SteamID64 aller Konten, die sich auf diesem PC bei Steam angemeldet haben.

    Liest ausschließlich die Ordnernamen unter Steam\\userdata (AccountIDs),
    keine Dateiinhalte. Kein Zugriff auf FACEIT, Anti-Cheat oder Login-Daten.
    """
    sp = steam_path()
    if not sp:
        return set()
    ud = sp / "userdata"
    try:
        names = [e.name for e in os.scandir(ud) if e.is_dir()]
    except OSError:
        return set()
    return {str(int(n) + STEAMID64_BASE) for n in names if n.isdigit() and n != "0"}


# ---------------------------------------------------------------- Parsing

def is_archive(path: str) -> bool:
    return path.lower().endswith(ARCHIVE_EXT)


def _open_archive(src: str):
    low = src.lower()
    if low.endswith(".zst"):
        import zstandard

        return zstandard.ZstdDecompressor().stream_reader(open(src, "rb"), read_across_frames=True, closefd=True)
    if low.endswith(".gz"):
        return gzip.open(src, "rb")
    if low.endswith(".bz2"):
        return bz2.open(src, "rb")
    zf = zipfile.ZipFile(src)
    dems = [n for n in zf.namelist() if n.lower().endswith(".dem")]
    if not dems:
        zf.close()
        raise AnalyzeError("no_dem_in_zip", "In dem ZIP-Archiv ist keine .dem-Datei.")
    return zf.open(dems[0])


def unpack(src: str, dest_dir: str) -> str:
    """Entpackt ein Demo-Archiv als temporäre .dem in den Demo-Ordner. Gibt den Pfad zurück."""
    if not dest_dir or not os.path.isdir(dest_dir):
        raise AnalyzeError("no_demo_dir", "Der CS2-Ordner wurde nicht gefunden. Trag ihn in den Einstellungen ein.")
    tmp = os.path.join(dest_dir, f"_vf_{uuid.uuid4().hex[:8]}.dem")
    try:
        with _open_archive(src) as fin:
            head = fin.read(len(DEMO_MAGIC))
            if head != DEMO_MAGIC:
                raise AnalyzeError("not_cs2", "Im Archiv steckt keine CS2-Demo.")
            with open(tmp, "wb") as fout:
                fout.write(head)
                shutil.copyfileobj(fin, fout, 1 << 20)
        return tmp
    except AnalyzeError:
        _silent_remove(tmp)
        raise
    except PermissionError:
        _silent_remove(tmp)
        raise AnalyzeError("no_write", f"Keine Schreibrechte in {dest_dir}. Trag in den Einstellungen einen anderen CS2-Ordner ein.", dir=dest_dir)
    except Exception as e:  # noqa: BLE001 - zstd/gzip/zip werfen eigene Typen
        _silent_remove(tmp)
        raise AnalyzeError("unpack_failed", f"Entpacken fehlgeschlagen ({e}). Ist der Download vollständig?", detail=str(e))


def _silent_remove(path: str) -> None:
    try:
        os.remove(path)
    except OSError:
        pass


def short_name(map_name: str, when: dt.datetime, dest_dir: str) -> str:
    """Kurzer, tippbarer Name wie mirage_0212, bei Doppelung mirage_0212_2."""
    base = re.sub(r"^(de|cs|ar|dz|gd)_", "", map_name.split("/")[-1].lower()) or "demo"
    base = re.sub(r"[^a-z0-9]+", "", base)[:14] or "demo"
    stem = f"{base}_{when:%d%m}"
    cand, n = stem, 2
    while os.path.exists(os.path.join(dest_dir, cand + ".dem")):
        cand, n = f"{stem}_{n}", n + 1
    return cand


def place(src: str, dest_dir: str, map_name: str, when: dt.datetime, keep_name: bool) -> str:
    """Verschiebt/benennt eine .dem in den Demo-Ordner. Kurze Namen bleiben, lange werden ersetzt."""
    stem = Path(src).name[:-4]
    if not (keep_name and SHORT_NAME.fullmatch(stem) and not os.path.exists(os.path.join(dest_dir, stem + ".dem"))):
        stem = short_name(map_name, when, dest_dir)
    final = os.path.join(dest_dir, stem + ".dem")
    try:
        shutil.move(src, final)
    except PermissionError:
        raise AnalyzeError("no_write", f"Keine Schreibrechte in {dest_dir}. Trag in den Einstellungen einen anderen CS2-Ordner ein.", dir=dest_dir)
    except OSError as e:
        raise AnalyzeError("move_failed", f"Verschieben fehlgeschlagen ({e}).", detail=str(e))
    return final


def play_root(dest_dir: str) -> str | None:
    """Der game\\csgo-Ordner (erkennbar an gameinfo.gi), relativ zu dem playdemo Pfade auflöst."""
    p = Path(dest_dir) if dest_dir else None
    while p and p != p.parent:
        if (p / "gameinfo.gi").is_file():
            return str(p)
        p = p.parent
    return None


def _inside(path: str, folder: str) -> bool:
    try:
        a, b = os.path.normcase(os.path.abspath(path)), os.path.normcase(os.path.abspath(folder))
        return os.path.commonpath([a, b]) == b
    except ValueError:  # verschiedene Laufwerke
        return False


def play_info(path: str, dest_dir: str) -> dict:
    """playdemo-Befehl, wenn die Demo im CS2-Ordner liegt (playdemo nimmt Pfade relativ zu game\\csgo)."""
    root = play_root(dest_dir)
    if not root or not _inside(path, root):
        return {"in_demo_dir": False, "playdemo": None, "play_root_ok": bool(root)}
    rel = os.path.relpath(path, root)[:-4].replace("\\", "/")
    arg = f'"{rel}"' if " " in rel else rel
    return {"in_demo_dir": True, "playdemo": f"playdemo {arg}", "play_root_ok": True}


# ---------------------------------------------------------------- Entstummen (OdyCSUnmuter)

UNMUTED_SUFFIX = "_OdyCSunmuted"
SYNTHETIC_ACCOUNT_BASE = 4_000_000_000  # OdyCSUnmuter vergibt Ersatz-SteamIDs ab hier


def is_unmuted(path: str) -> bool:
    return Path(path).stem.endswith(UNMUTED_SUFFIX)


def is_synthetic_id(steamid: str) -> bool:
    """Ersatz-SteamID aus einer entstummten Demo (gehört zu keinem echten Konto)."""
    try:
        return int(steamid) - STEAMID64_BASE >= SYNTHETIC_ACCOUNT_BASE
    except ValueError:
        return False


def unmuted_path(path: str) -> str:
    p = Path(path)
    return str(p.with_name(p.stem + UNMUTED_SUFFIX + ".dem"))


def unmute_info(path: str, dest_dir: str) -> dict:
    """Stand der entstummten Kopie neben der Demo: vorhanden, und mit welchem playdemo-Befehl."""
    if is_unmuted(path):
        return {"unmuted": {"self": True}}
    out = unmuted_path(path)
    if not os.path.isfile(out):
        return {"unmuted": None}
    return {"unmuted": {"path": out, "file": Path(out).name, "playdemo": play_info(out, dest_dir)["playdemo"]}}


def _count(pattern: str, text: str) -> int:
    m = re.search(pattern, text)
    return int(m.group(1)) if m else 0


def unmute(exe: str, path: str) -> dict:
    """Schreibt mit OdyCSUnmuter eine Kopie, in der gemutete Spieler hörbar sind. Das Original bleibt unverändert.

    Slots bleiben gleich, der Voice-Befehl der Originaldemo gilt also auch für die Kopie.
    """
    if not exe or not os.path.isfile(exe):
        raise AnalyzeError("no_unmuter", "Der Unmuter fehlt (bin\\odycs-unmuter.exe).")
    if not os.path.isfile(path):
        raise AnalyzeError("missing", "Die Datei gibt es nicht mehr. Wurde sie verschoben oder gelöscht?")
    out = unmuted_path(path)
    try:
        proc = subprocess.run(
            [exe, path, out], capture_output=True, text=True, encoding="utf-8", errors="replace",
            timeout=900, creationflags=subprocess.CREATE_NO_WINDOW,
        )
    except subprocess.TimeoutExpired:
        _silent_remove(out + ".partial")
        raise AnalyzeError("unmute_timeout", "Entstummen hat zu lange gedauert und wurde abgebrochen.")
    log = proc.stdout + proc.stderr
    if proc.returncode != 0 or not os.path.isfile(out):
        _silent_remove(out + ".partial")  # bei einem Panic räumt der Unmuter nicht selbst auf
        err = next((ln.split("ERROR:", 1)[1].strip() for ln in log.splitlines() if "ERROR:" in ln), f"Exit-Code {proc.returncode}")
        raise AnalyzeError("unmute_failed", f"Entstummen fehlgeschlagen: {err}", log=log, detail=err)
    stats = {
        "abuse": _count(r"true values cleared: (\d+)", log),
        "flags": _count(r"non-zero values cleared: (\d+)", log),
        "ban_bits": _count(r"Ban-mask words cleared: \d+ \(bits cleared: (\d+)\)", log),
    }
    return {"path": out, "muted_found": any(stats.values()), "stats": stats, "log": log}


def load_demo(path: str, dest_dir: str, known: dict) -> tuple["ParsedDemo", dict]:
    """Archiv entpacken (falls nötig) und parsen. known: source_key -> bereits entpackte .dem."""
    info = {"source_file": None, "source_key": None}
    if not is_archive(path):
        return parse_demo(path), info
    if not os.path.isfile(path):
        raise AnalyzeError("missing", "Die Datei gibt es nicht mehr. Wurde sie verschoben oder gelöscht?")
    st = os.stat(path)
    key = f"{os.path.abspath(path)}|{st.st_size}"
    info.update(source_file=os.path.basename(path), source_key=key)
    prev = known.get(key)
    if prev and os.path.isfile(prev):
        return parse_demo(prev), info
    tmp = unpack(path, dest_dir)
    try:
        demo = parse_demo(tmp)
    except AnalyzeError:
        _silent_remove(tmp)
        raise
    demo.path = place(tmp, dest_dir, demo.map_name, dt.datetime.fromtimestamp(st.st_mtime), keep_name=False)
    return demo, info


def parse_demo(path: str) -> ParsedDemo:
    if not path.lower().endswith(".dem"):
        raise AnalyzeError("not_dem", "Das ist keine CS2-Demo. Erlaubt sind .dem und .dem.zst (FACEIT-Download).")
    if not os.path.isfile(path):
        raise AnalyzeError("missing", "Die Datei gibt es nicht mehr. Wurde sie verschoben oder gelöscht?")

    try:
        from demoparser2 import DemoParser
        p = DemoParser(path)
        header = p.parse_header()
    except Exception as e:  # noqa: BLE001 - parser raises plain Exceptions
        raise AnalyzeError("unreadable", f"Die Demo konnte nicht gelesen werden ({e}). Ist sie vollständig heruntergeladen?", detail=str(e))

    if not str(header.get("demo_file_stamp", "")).startswith("PBDEMS2"):
        raise AnalyzeError("csgo_demo", "Das ist eine Demo aus CS:GO. Unterstützt werden nur CS2-Demos.")

    ticks: list[int] = []
    for ev in ("round_freeze_end", "round_start", "round_end"):
        try:
            df = p.parse_event(ev)
            ticks = sorted({int(t) for t in df["tick"]}) if len(df) else []
        except Exception:  # noqa: BLE001
            ticks = []
        if ticks:
            break
    if not ticks:
        raise AnalyzeError("no_rounds", "In der Demo wurden keine Runden gefunden. Ist es ein komplettes Match?")

    df = p.parse_ticks(["team_num", "user_id"], ticks=ticks)
    players: dict = {}
    for r in df.itertuples():
        if r.team_num not in (2, 3) or r.user_id is None:
            continue
        sid = str(r.steamid)
        pl = players.setdefault(sid, {"name": r.name, "slots": set(), "teams_by_round": {}})
        pl["name"] = r.name
        pl["slots"].add(int(r.user_id))
        pl["teams_by_round"][int(r.tick)] = int(r.team_num)

    if not players:
        raise AnalyzeError("no_players", "In der Demo wurden keine Spieler gefunden.")

    voice = collections.Counter()
    try:
        for pkt in p.parse_voice():
            voice[str(pkt["steamid"])] += 1
    except Exception:  # noqa: BLE001 - Voice ist optional
        pass

    return ParsedDemo(
        path=path,
        map_name=header.get("map_name", "unbekannt"),
        server=header.get("server_name", ""),
        rounds=len(ticks),
        players=players,
        voice=voice,
        round_ticks=ticks,
    )


# ---------------------------------------------------------------- Auswertung

def find_me(demo: ParsedDemo, settings: dict) -> tuple[str | None, str]:
    """Gibt (steamid, methode) zurück. methode: steam | saved | name | none."""
    in_demo = set(demo.players)
    saved_id = str(settings.get("steamid") or "")
    names = name_list(settings.get("name", ""))

    if settings.get("auto_steam", True):
        hits = in_demo & local_steam_ids()
        if len(hits) == 1:
            return hits.pop(), "steam"
        if len(hits) > 1:
            if saved_id in hits:
                return saved_id, "saved"
            by_name = [s for s in hits if demo.players[s]["name"].lower() in names]
            if len(by_name) == 1:
                return by_name[0], "name"
    if saved_id in in_demo:
        return saved_id, "saved"
    if names:
        by_name = [s for s, pl in demo.players.items() if pl["name"].lower() in names]
        if len(by_name) == 1:
            return by_name[0], "name"
    return None, "none"


def name_list(raw: str) -> set[str]:
    """Namensfeld, mehrere Namen mit Komma (z. B. FACEIT-Nickname und Steam-Name)."""
    return {n.strip().lower() for n in str(raw or "").split(",") if n.strip()}


def add_name(raw: str, name: str) -> str:
    """Namen ans Namensfeld anhängen, falls er noch nicht drin ist."""
    if name.strip().lower() in name_list(raw):
        return raw
    return f"{raw.strip()}, {name}" if raw.strip() else name


def player_list(demo: ParsedDemo) -> list[dict]:
    """Alle Spieler, nach Team (Seite in Runde 1) und Slot sortiert, für die Auswahl 'Wer bist du?'."""
    first = demo.round_ticks[0]
    out = []
    for sid, pl in demo.players.items():
        team = pl["teams_by_round"].get(first) or next(iter(pl["teams_by_round"].values()))
        out.append({"steamid": sid, "name": pl["name"], "slot": min(pl["slots"]), "team": team})
    return sorted(out, key=lambda x: (x["team"], x["slot"]))


def _to_signed32(v: int) -> int:
    return v - (1 << 32) if v >= (1 << 31) else v


def evaluate(demo: ParsedDemo, me_id: str, method: str) -> dict:
    me = demo.players[me_id]
    opp_rounds = collections.Counter()
    mate_rounds = collections.Counter()
    for tick, my_team in me["teams_by_round"].items():
        for sid, pl in demo.players.items():
            if sid == me_id:
                continue
            t = pl["teams_by_round"].get(tick)
            if t is None:
                continue
            (opp_rounds if t != my_team else mate_rounds)[sid] += 1

    total_voice = sum(demo.voice.values()) or 1
    max_voice = max(demo.voice.values(), default=0) or 1
    rows = []
    for sid, pl in demo.players.items():
        if sid == me_id:
            side = "me"
        elif opp_rounds[sid] > mate_rounds[sid]:
            side = "opp"
        else:
            side = "mate"
        slots = sorted(pl["slots"])
        packets = demo.voice.get(sid, 0)
        rows.append({
            "steamid": sid,
            "name": pl["name"],
            "slots": slots,
            "slot": slots[0],
            "value": sum(1 << s for s in slots),
            "side": side,
            "slot_changed": len(slots) > 1,
            "voice_share": round(packets / total_voice, 4),
            "voice_rel": round(packets / max_voice, 4),
            "has_voice": packets > 0,
        })
    rows.sort(key=lambda r: r["slot"])

    def mask_for(side_filter):
        m = 0
        for r in rows:
            if r["side"] in side_filter:
                for s in r["slots"]:
                    m |= 1 << s
        return m

    def command(mask: int) -> dict:
        low, high = mask & 0xFFFFFFFF, mask >> 32
        # Ohne Slots >= 32 spiegelt _h den Wert von low; so wurde der Befehl im Spiel bestätigt.
        h = high if high else low
        low_s, h_s = _to_signed32(low), _to_signed32(h)
        return {
            "value": low_s,
            "value_h": h_s,
            "text": f"tv_listen_voice_indices {low_s}; tv_listen_voice_indices_h {h_s}",
        }

    opp_mask = mask_for({"opp"})
    return {
        "path": demo.path,
        "file": os.path.basename(demo.path),
        "map": demo.map_name,
        "server": demo.server,
        "is_faceit": "faceit" in demo.server.lower(),
        "rounds": demo.rounds,
        "me": {"steamid": me_id, "name": me["name"], "method": method},
        "players": rows,
        "opponents": command(opp_mask),
        "own_team": command(mask_for({"mate", "me"})),
        "has_voice": sum(demo.voice.values()) > 0,
        "max_slot": max(r["slots"][-1] for r in rows),
    }
