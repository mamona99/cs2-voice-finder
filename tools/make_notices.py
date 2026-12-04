"""Writes THIRD_PARTY_NOTICES.md and licenses/ for everything inside the built app.

Run after PyInstaller (needs build/modules.json from voicefinder.spec):
    python tools/make_notices.py
Sources: Python package metadata, demoparser2's CycloneDX SBOM, `cargo tree` of the unmuter
and the crates' own license files in the local Cargo registry.
"""
from __future__ import annotations

import importlib.metadata as md
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "licenses"
TEXTS = Path(__file__).resolve().parent / "license-texts"
LICENSE_FILE = re.compile(r"(LICEN[CS]E|COPYING|NOTICE|AUTHORS)", re.I)

# What each Python distribution is called on PyPI and where its source lives (for the table)
# MIT packages whose wheels ship no license file: (copyright holder, where the license is stated)
NO_LICENSE_FILE = {
    "demoparser2": ("LaihoE and contributors",
                    "demoparser2 is MIT licensed, see https://github.com/LaihoE/demoparser/blob/main/LICENSE"),
    "proxy_tools": ("Jonathan Tushman", "proxy_tools is MIT licensed according to its package metadata (PyPI)."),
}
SPDX_FIX = {"demoparser2": "MIT", "proxy_tools": "MIT", "clr_loader": "MIT"}  # metadata has no license field
SKIP_DISTS = {"pyinstaller", "pyinstaller-hooks-contrib", "altgraph", "pefile", "pywin32-ctypes", "setuptools", "packaging", "pip"}


def spdx_of(meta) -> str:
    expr = meta.get("License-Expression")
    if expr:
        return expr
    lic = (meta.get("License") or "").strip()
    classifiers = [c.split(" :: ")[-1] for c in meta.get_all("Classifier") or [] if c.startswith("License ::")]
    known = {
        "MIT License": "MIT", "BSD License": "BSD-3-Clause", "Apache Software License": "Apache-2.0",
        "Python Software Foundation License": "PSF-2.0", "Mozilla Public License 2.0 (MPL 2.0)": "MPL-2.0",
    }
    if lic and len(lic) < 40 and "\n" not in lic:
        return {"BSD 3-Clause License": "BSD-3-Clause", "Dual License": "Apache-2.0 OR BSD-3-Clause"}.get(lic, lic)
    if classifiers:
        return " AND ".join(dict.fromkeys(known.get(c, c) for c in classifiers))
    return "see license file"


def home_of(meta) -> str:
    for u in meta.get_all("Project-URL") or []:
        label, _, url = u.partition(",")
        if label.strip().lower() in ("source", "source code", "repository", "homepage", "home", "code"):
            return url.strip()
    return (meta.get("Home-page") or "").strip() or f"https://pypi.org/project/{meta['Name']}/"


def python_packages() -> list[dict]:
    mods = json.loads((ROOT / "build" / "modules.json").read_text(encoding="utf-8"))
    top_to_dist = md.packages_distributions()
    names = set()
    for m in mods:
        if m in sys.stdlib_module_names:  # e.g. "uuid" also exists as an old PyPI package
            continue
        for d in top_to_dist.get(m, []):
            names.add(d)
    out = []
    for n in sorted(names, key=str.lower):
        dist = md.distribution(n)
        if dist.metadata["Name"].lower() in SKIP_DISTS:
            continue
        dst = OUT / "python" / dist.metadata["Name"]
        dst.mkdir(parents=True, exist_ok=True)
        copied = []
        for f in dist.files or []:
            if LICENSE_FILE.search(f.name) and "dist-info" in str(f):
                src = Path(dist.locate_file(f))
                if src.is_file():
                    shutil.copy(src, dst / f.name)
                    copied.append(f.name)
        if not copied and dist.metadata.get("License") and len(dist.metadata["License"]) > 200:
            (dst / "LICENSE.txt").write_text(dist.metadata["License"], encoding="utf-8")
            copied.append("LICENSE.txt")
        if not copied and dist.metadata["Name"] in NO_LICENSE_FILE:
            holder, note = NO_LICENSE_FILE[dist.metadata["Name"]]
            text = (TEXTS / "MIT.txt").read_text(encoding="utf-8").replace("<year> <copyright holders>", holder)
            (dst / "LICENSE.txt").write_text(note + "\n\n" + text, encoding="utf-8")
            copied.append("LICENSE.txt")
        lic = SPDX_FIX.get(dist.metadata["Name"]) or spdx_of(dist.metadata)
        out.append({"name": dist.metadata["Name"], "version": dist.version, "license": lic,
                    "url": home_of(dist.metadata), "files": copied})
    return out


def demoparser_crates() -> list[dict]:
    dist = md.distribution("demoparser2")
    sbom = next(Path(dist.locate_file(f)) for f in dist.files if str(f).endswith(".cyclonedx.json"))
    data = json.loads(sbom.read_text(encoding="utf-8"))
    own = {"csgoproto", "parser"}  # demoparser2's own crates (same repository, MIT)
    fixes = {"polars-arrow-format": "Apache-2.0"}  # crates.io lists a license file; it is Apache-2.0
    out = []
    for c in data.get("components", []):
        lic = " / ".join(l.get("expression") or l.get("license", {}).get("id") or "" for l in c.get("licenses") or [])
        if c["name"] in own:
            lic = "MIT (part of demoparser2)"
        lic = fixes.get(c["name"], lic) or "unknown"
        out.append({"name": c["name"], "version": c.get("version", ""), "license": lic})
    return sorted(out, key=lambda x: (x["name"], x["version"]))


def unmuter_crates() -> list[dict]:
    try:
        res = subprocess.run(
            ["cargo", "tree", "--offline", "-e", "normal", "--prefix", "none", "--format", "{p}|{l}|{r}"],
            cwd=ROOT / "unmuter", capture_output=True, text=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        return []
    reg = Path(os.environ.get("CARGO_HOME", Path.home() / ".cargo")) / "registry" / "src"
    seen, out = set(), []
    for line in res.stdout.splitlines():
        line = line.replace(" (*)", "").replace(" (proc-macro)", "")
        pkg, lic, url = (line.split("|") + ["", ""])[:3]
        m = re.match(r"(\S+) v(\S+)", pkg)
        if not m or m.group(1) == "odycs-unmuter" or (m.group(1), m.group(2)) in seen:
            continue
        name, ver = m.groups()
        seen.add((name, ver))
        local = ROOT / "unmuter" / "vendor" / name if name == "source2-demo" else None
        cands = [local] if local and local.is_dir() else list(reg.glob(f"*/{name}-{ver}"))
        files = []
        for d in cands[:1]:
            dst = OUT / "rust" / f"{name}-{ver}"
            for f in d.iterdir():
                if f.is_file() and LICENSE_FILE.search(f.name):
                    dst.mkdir(parents=True, exist_ok=True)
                    shutil.copy(f, dst / f.name)
                    files.append(f.name)
        out.append({"name": name, "version": ver, "license": lic.strip(), "url": url.strip(), "files": files})
    return sorted(out, key=lambda x: x["name"])


def table(rows, cols) -> str:
    head = "| " + " | ".join(c for c, _ in cols) + " |\n|" + "---|" * len(cols) + "\n"
    return head + "".join("| " + " | ".join(str(f(r)) for _, f in cols) + " |\n" for r in rows)


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(TEXTS, OUT / "texts")
    (OUT / "other").mkdir()
    shutil.copy(Path(sys.base_prefix) / "LICENSE.txt", OUT / "other" / "Python-PSF-LICENSE.txt")
    pyi = md.distribution("pyinstaller")
    shutil.copy(next(Path(pyi.locate_file(f)) for f in pyi.files if f.name == "COPYING.txt"), OUT / "other" / "PyInstaller-COPYING.txt")
    for f in (ROOT / "web" / "fonts").glob("OFL-*.txt"):
        shutil.copy(f, OUT / "other" / f.name)
    shutil.copy(ROOT / "unmuter" / "LICENSE", OUT / "other" / "OdyCSUnmuter-LICENSE.txt")

    py = python_packages()
    dp = demoparser_crates()
    um = unmuter_crates()
    pyver = ".".join(map(str, sys.version_info[:3]))
    link = lambda r: f"[source]({r['url']})" if r.get("url") else ""

    mpl = "".join(f", {r['name']} ({r['url']})" for r in py if "MPL" in r["license"])
    md_text = f"""# Third-party notices

CS2 Voice Finder (MIT, see [LICENSE](LICENSE)) ships with the components below. Their license
texts are in [`licenses/`](licenses): `licenses/python/<package>/` and `licenses/rust/<crate>/`
hold each component's own license files, `licenses/texts/` the standard texts, `licenses/other/`
Python, PyInstaller, the fonts and OdyCSUnmuter. Where a component offers a choice
("MIT OR Apache-2.0"), CS2 Voice Finder uses it under MIT.

## At a glance

| Component | License | Notes |
|---|---|---|
| Python {pyver} runtime | PSF-2.0 | `licenses/other/Python-PSF-LICENSE.txt` |
| PyInstaller bootloader | GPL-2.0-or-later with bootloader exception | The exception allows distributing the built app under its own license. `licenses/other/PyInstaller-COPYING.txt` |
| [demoparser2](https://github.com/LaihoE/demoparser) by LaihoE | MIT | Reads the demos. Contains the Rust crates listed below |
| [OdyCSUnmuter](https://github.com/OdyCS/OdyCSUnmuter) | MIT, (c) 2026 Ody | `bin/odycs-unmuter.exe`, built from `unmuter/` |
| [source2-demo](https://github.com/Rupas1k/source2-demo) 0.6.0 by Rupas1k | MIT OR Apache-2.0 | Inside OdyCSUnmuter. **Modified:** one line in `src/parser/mod.rs` reads demos with a missing footer (`FACEIT_MISSING_FOOTER_PATCH`) |
| [Hubot Sans](https://github.com/github/hubot-sans), [Martian Mono](https://github.com/evilmartians/mono) | SIL Open Font License 1.1 | Interface fonts, `web/fonts/` |
| Microsoft Edge WebView2 | Microsoft | Part of Windows, not included in the download |

**MPL-2.0** components are included unmodified; their source code is available at the linked
repositories: the crate `smartstring` inside demoparser2 (https://github.com/bodil/smartstring){mpl}.<br>
**Apache-2.0 NOTICE files** of pyarrow and others are included next to their licenses in `licenses/python/`.

## Python packages ({len(py)})

{table(py, [("Package", lambda r: r["name"]), ("Version", lambda r: r["version"]), ("License", lambda r: r["license"]), ("Source", link)])}
## Rust crates in OdyCSUnmuter ({len(um)})

{table(um, [("Crate", lambda r: r["name"]), ("Version", lambda r: r["version"]), ("License", lambda r: r["license"]), ("Source", link)])}
## Rust crates in demoparser2 ({len(dp)})

From demoparser2's own software bill of materials (CycloneDX, shipped with the package).

<details>
<summary>Show all {len(dp)} crates</summary>

{table(dp, [("Crate", lambda r: r["name"]), ("Version", lambda r: r["version"]), ("License", lambda r: r["license"])])}
</details>
"""
    (ROOT / "THIRD_PARTY_NOTICES.md").write_text(md_text, encoding="utf-8")
    print(f"notices: {len(py)} python packages, {len(um)} unmuter crates, {len(dp)} demoparser2 crates")
    missing = [r["name"] for r in py if not r["files"]]
    if missing:
        print("python packages without license file:", ", ".join(missing))


if __name__ == "__main__":
    main()
