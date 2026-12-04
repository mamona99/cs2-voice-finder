"""Demo keys: writes game\\csgo\\cfg\\vf_demo.cfg and vf_normal.cfg.

vf_demo binds the demo controls plus team cycling for the last opened demo.
vf_normal puts every key that vf_demo changes back to the player's own binding.

Restore values come from CS2's key file (Steam\\userdata\\<account>\\730\\local\\cfg\\
cs2_user_keys_0_slot0.vcfg). CS2 writes it when the game closes and stores only keys that
differ from cfg\\user_keys_default.vcfg; a key missing there has its default binding.
If CS2 was closed while vf_demo was active, the file holds demo commands for those keys;
those are ignored and the last real value seen (settings "normal_binds") is used instead.
"""
from __future__ import annotations

import os
import re
from pathlib import Path

from . import core

TICKRATE = 64  # CS2 demos record 64 ticks per second

# (id, default key). Order = order in the app and in vf_demo.cfg.
ACTIONS = (
    ("pause", "SPACE"),
    ("back", "HOME"),
    ("forward", "PGUP"),
    ("ui", "PGDN"),
    ("speed1", "END"),
    ("team", "MOUSE4"),
    ("enemy", "MOUSE5"),
)
ACTION_IDS = tuple(a for a, _ in ACTIONS)
DEFAULT_KEYS = dict(ACTIONS)
LABELS = {  # comments in vf_demo.cfg
    "pause": "pause / resume",
    "back": "back {s} s",
    "forward": "forward {s} s",
    "ui": "demo playback bar",
    "speed1": "normal speed",
    "team": "next player of your team",
    "enemy": "next opponent",
}
TEAM_GROUPS = (("team", "vf_team", {"me", "mate"}, "your team"), ("enemy", "vf_enemy", {"opp"}, "opponents"))

# Key names CS2 accepts in bind (taken from game\bin\win64\inputsystem.dll).
KEY_NAMES = frozenset(
    [chr(c) for c in range(ord("a"), ord("z") + 1)] + [str(d) for d in range(10)]
    + [f"F{n}" for n in range(1, 25)] + [f"KP_{d}" for d in range(10)]
    + "' , - . / ; = [ ] `".split()
    + """SPACE ENTER BACKSPACE TAB CAPSLOCK NUMLOCK SCROLLLOCK ESCAPE PAUSE INS DEL HOME END PGUP PGDN
    UPARROW DOWNARROW LEFTARROW RIGHTARROW SHIFT RSHIFT CTRL RCTRL ALT RALT LWIN RWIN APP SEMICOLON
    KP_DIVIDE KP_MULTIPLY KP_MINUS KP_PLUS KP_ENTER KP_DEL
    MOUSE1 MOUSE2 MOUSE3 MOUSE4 MOUSE5 MWHEELUP MWHEELDOWN""".split()
)
RESERVED = frozenset({"MOUSE1", "MOUSE2", "ESCAPE", "`"})  # shoot/aim, menu, console
_UPPER = {k.upper(): k for k in KEY_NAMES}

SEEK_DEFAULT, SEEK_MIN, SEEK_MAX = 10, 1, 120
START_DEFAULT, START_MAX = 500, 1_000_000

# Values vf_demo (or an older hand-made demo.cfg) puts on a key. Seen in the key file = CS2 was
# closed in demo mode, so the value is not the player's own binding.
_DEMO_VALUE = re.compile(
    r"\s*(demo_togglepause|demoui|demo_timescale\s+\S+|demo_goto(tick)?\s+[^;]*|(spec[AB]|vf_\w+)_next)\s*;?\s*",
    re.I,
)


def _canon(key) -> str | None:
    return _UPPER.get(str(key or "").strip().upper())


# ---------------------------------------------------------------- settings

def keys_of(s: dict) -> dict:
    """action -> key name (None = no key). Unknown or reserved keys fall back to 'none'."""
    saved = s.get("keys") or {}
    out = {}
    for a in ACTION_IDS:
        k = saved.get(a, DEFAULT_KEYS[a]) if isinstance(saved, dict) else DEFAULT_KEYS[a]
        k = _canon(k)
        out[a] = k if k and k not in RESERVED else None
    return out


def _clamp(v, lo, hi, default) -> int:
    try:
        return max(lo, min(hi, int(v)))
    except (TypeError, ValueError):
        return default


def seek_s(s: dict) -> int:
    return _clamp(s.get("seek_s"), SEEK_MIN, SEEK_MAX, SEEK_DEFAULT)


def start_tick(s: dict) -> int:
    return _clamp(s.get("start_tick"), 0, START_MAX, START_DEFAULT)


def clean(keys, seek, start) -> dict:
    """Checks what the app sends to save_binds. Returns settings changes."""
    keys = keys if isinstance(keys, dict) else {}
    out, used = {}, set()
    for a in ACTION_IDS:
        k = _canon(keys.get(a))
        if not k or k in RESERVED or k in used:
            out[a] = None
            continue
        used.add(k)
        out[a] = k
    return {
        "keys": out,
        "seek_s": _clamp(seek, SEEK_MIN, SEEK_MAX, SEEK_DEFAULT),
        "start_tick": _clamp(start, 0, START_MAX, START_DEFAULT),
    }


# ---------------------------------------------------------------- CS2 key files

def cfg_root(s: dict) -> str | None:
    """game\\csgo of the CS2 install (cfg folder lives there)."""
    return core.play_root(core.demo_dir(s.get("demo_dir", ""))) or core.play_root(core.default_demo_dir())


def user_key_file(s: dict) -> Path | None:
    """CS2 key file of the player: the account from the settings, otherwise the newest one."""
    sp = core.steam_path()
    if not sp:
        return None
    files = []
    for f in sp.glob("userdata/*/730/local/cfg/cs2_user_keys_0_slot0.vcfg"):
        try:
            files.append((f.stat().st_mtime, f))
        except OSError:
            continue
    if not files:
        return None
    files.sort(reverse=True)
    try:
        account = str(int(s.get("steamid") or 0) - core.STEAMID64_BASE)
    except ValueError:
        account = ""
    return next((f for _, f in files if f.parents[3].name == account), files[0][1])


def _bindings(path) -> dict:
    """KEY (upper case) -> value from a CS2 .vcfg key file."""
    try:
        kv = core.parse_kv(Path(path).read_text(encoding="utf-8", errors="replace"))
    except OSError:
        return {}
    b = (kv.get("config") or {}).get("bindings") or {}
    return {k.upper(): v for k, v in b.items() if isinstance(v, str)} if isinstance(b, dict) else {}


def _unbound(v) -> bool:
    return v is None or v.strip() in ("", "<unbound>")


def _writable(v: str) -> bool:
    """Can go into bind "KEY" "value": one line, no quotes, nothing that failed to decode."""
    return not re.search(r'["\x00-\x1f\x7f�]', v)


def resolve(s: dict, root: str | None, managed: set) -> tuple[dict, dict]:
    """(normal, snapshot): KEY -> the player's own binding (None = unbound) for every key CS2 knows,
    plus the updated snapshot of real values for the keys vf_demo manages."""
    defaults = _bindings(Path(root) / "cfg" / "user_keys_default.vcfg") if root else {}
    kf = user_key_file(s)
    user = _bindings(kf) if kf else {}
    snap = {k: v for k, v in (s.get("normal_binds") or {}).items() if v is None or isinstance(v, str)}

    def default(k):
        v = defaults.get(k)
        return None if _unbound(v) else v

    normal = {}
    for k in set(defaults) | set(user) | set(snap) | managed:
        if k in user:
            v = user[k]
            if _DEMO_VALUE.fullmatch(v):  # closed in demo mode
                normal[k] = snap[k] if k in snap else default(k)
                continue
            v = None if _unbound(v) else v
            normal[k] = v
            if k in managed:
                snap[k] = v
        else:  # not in the key file = CS2 default
            normal[k] = default(k)
            if k in managed:
                snap.pop(k, None)
    return normal, snap


# ---------------------------------------------------------------- cfg text

def _cfg_text(s) -> str:
    """Player names in a cfg comment: one line, no control characters."""
    return re.sub(r"[\x00-\x1f\x7f]+", " ", str(s)).strip()


def _action_cmd(a: str, seek: int) -> str:
    ticks = seek * TICKRATE
    return {
        "pause": "demo_togglepause",
        "back": f"demo_gototick -{ticks} relative",
        "forward": f"demo_gototick +{ticks} relative",
        "ui": "demoui",
        "speed1": "demo_timescale 1",
        "team": "vf_team_next",
        "enemy": "vf_enemy_next",
    }[a]


def team_block(result: dict | None, keys: dict) -> list[str]:
    """Aliases that cycle spec_player through one team. spec_player N = server slot + 1 (verified in game).
    A player with several slots (reconnect) gets all of them in one step; invalid ones do nothing."""
    if not result:
        return [
            "",
            "// Team keys: no demo opened in CS2 Voice Finder yet.",
            'alias "vf_team_next" "echo CS2 Voice Finder: open this demo in the app first"',
            'alias "vf_enemy_next" "echo CS2 Voice Finder: open this demo in the app first"',
        ]
    lines = ["", f"// Teams of: {_cfg_text(result['file'])} ({_cfg_text(result['map'])})"]
    for action, prefix, sides, title in TEAM_GROUPS:
        team = sorted((p for p in result["players"] if p["side"] in sides), key=lambda p: p["slots"][0])
        who = ", ".join(f"{_cfg_text(p['name'])} ({'/'.join(str(x + 1) for x in p['slots'])})" for p in team)
        lines.append(f"// {keys.get(action) or 'no key'} = {title}: {who or 'nobody'}")
        if not team:
            lines.append(f'alias "{prefix}_next" "echo CS2 Voice Finder: no players"')
            continue
        n = len(team)
        for i, p in enumerate(team, 1):
            spec = "; ".join(f"spec_player {x + 1}" for x in p["slots"])
            lines.append(f'alias "{prefix}_{i}" "{spec}; alias {prefix}_next {prefix}_{i % n + 1}"')
        lines.append(f'alias "{prefix}_next" "{prefix}_1"')
    return lines


def demo_cfg(s: dict, result: dict | None) -> str:
    keys, seek = keys_of(s), seek_s(s)
    lines = [
        "// CS2 Voice Finder - demo keys. Load in the console: exec vf_demo",
        "// Back to your own keys before you play: exec vf_normal",
        "// Written by the app, changes here are overwritten. Change keys in the app (Settings > Demo keys).",
        "",
    ]
    for a in ACTION_IDS:
        if keys[a]:
            lines.append(f'bind "{keys[a]}" "{_action_cmd(a, seek)}"'.ljust(48) + f" // {LABELS[a].format(s=seek)}")
    lines += team_block(result, keys)
    lines += ["", 'echo "CS2 Voice Finder: demo keys on. Before you play: exec vf_normal"']
    return "\n".join(lines) + "\n"


def normal_cfg(normal: dict, managed: list) -> str:
    lines = [
        "// CS2 Voice Finder - puts back your own binding on every key vf_demo uses. Load: exec vf_normal",
        "// Values come from your CS2 key settings, as CS2 saved them the last time the game was closed.",
        "",
    ]
    for k in managed:
        v = normal.get(k.upper())
        if v is not None and not _writable(v):
            lines.append(f'unbind "{k}"'.ljust(48) + " // your binding has characters a cfg cannot hold, bind it again")
        elif v is None:
            lines.append(f'unbind "{k}"')
        else:
            lines.append(f'bind "{k}" "{v}"')
    lines += ["", 'echo "CS2 Voice Finder: normal keys back"']
    return "\n".join(lines) + "\n"


def _write(path: str, text: str) -> None:
    tmp = path + ".vf_tmp"
    try:
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        os.replace(tmp, path)
    except OSError:
        core._silent_remove(tmp)
        raise


def managed_keys(s: dict) -> list:
    """Keys vf_normal resets: current keys plus every key an earlier vf_demo may have bound."""
    cur = [k for k in keys_of(s).values() if k]
    old = [c for c in (_canon(k) for k in s.get("keys_seen") or []) if c and c not in cur]
    return cur + sorted(old)


def write_cfgs(s: dict, result: dict | None) -> dict:
    """Writes vf_demo.cfg and vf_normal.cfg. Returns {"ok", ...} plus settings changes in "save"."""
    root = cfg_root(s)
    if not root:
        return {"ok": False, "code": "spec_no_cfg"}
    managed = managed_keys(s)
    normal, snap = resolve(s, root, {k.upper() for k in managed})
    cfg = os.path.join(root, "cfg")
    try:
        os.makedirs(cfg, exist_ok=True)
        _write(os.path.join(cfg, "vf_demo.cfg"), demo_cfg(s, result))
        _write(os.path.join(cfg, "vf_normal.cfg"), normal_cfg(normal, managed))
    except OSError as e:
        return {"ok": False, "code": "spec_write_failed", "detail": str(e), "cfg": cfg}
    return {
        "ok": True, "cfg": cfg, "file": result["file"] if result else None,
        "save": {"normal_binds": snap, "keys_seen": managed},
    }


def info(s: dict) -> dict:
    """Everything the app needs for the key dialog and the copy command."""
    root = cfg_root(s)
    managed = managed_keys(s)
    normal, _ = resolve(s, root, {k.upper() for k in managed})
    return {
        "actions": list(ACTION_IDS),
        "keys": keys_of(s),
        "defaults": DEFAULT_KEYS,
        "seek_s": seek_s(s),
        "start_tick": start_tick(s),
        "normal": normal,
        "key_file": bool(user_key_file(s)),
        "cfg_dir": os.path.join(root, "cfg") if root else "",
    }
