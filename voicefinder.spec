# PyInstaller spec: one folder (CS2 Voice Finder\) with the exe, no console window.
# Build with build.ps1 (it also builds the unmuter and packs the ZIP).
from PyInstaller.utils.hooks import collect_all, copy_metadata

datas = [("web", "web"), ("bin/odycs-unmuter.exe", "bin")]
binaries, hiddenimports = [], []
# demoparser2 is a Rust extension that imports pandas, pyarrow and polars at runtime;
# PyInstaller cannot see these imports. pandas and pyarrow have their own PyInstaller hooks,
# polars loads its compiled part from _polars_runtime_32.
for pkg in ("demoparser2", "polars", "_polars_runtime_32"):
    d, b, h = collect_all(pkg)
    datas += d
    binaries += b
    hiddenimports += h
for dist in ("demoparser2", "polars", "polars-runtime-32", "pyarrow", "pandas", "numpy", "pywebview"):
    datas += copy_metadata(dist)

# Optional extras of pandas/pyarrow/polars the app never uses
EXCLUDES = [
    "tkinter", "matplotlib", "IPython", "pytest", "PyQt5", "PyQt6", "PySide2", "PySide6", "gi", "cefpython3",
    "scipy", "sklearn", "numba", "sqlalchemy", "openpyxl", "xlrd", "xlsxwriter", "odf", "pyxlsb", "lxml", "bs4",
    "html5lib", "jinja2", "tables", "h5py", "fsspec", "s3fs", "gcsfs", "botocore", "boto3", "pandas.tests",
    "pyarrow.tests", "polars.testing", "PIL", "notebook", "jupyter_client", "ipykernel", "tqdm", "torch",
    "deltalake", "adbc_driver_manager", "connectorx", "altair", "plotly", "hvplot", "great_tables", "xarray",
    "cryptography", "pydantic", "pydantic_core", "Cython", "yaml", "setuptools", "pkg_resources", "pygame",
    "sqlite3", "markupsafe", "hypothesis", "polars.testing", "cython", "pyximport",
    # network libraries: only pyarrow.util's optional tzdata download imports them, the app never does
    "requests", "urllib3", "certifi", "charset_normalizer", "idna",
]

a = Analysis(
    ["app.py"],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports + ["clr", "zstandard", "pandas", "pyarrow", "numpy"],
    excludes=EXCLUDES,
    noarchive=False,
)
# Top-level modules that end up in the build, for tools/make_notices.py
import json, os
os.makedirs("build", exist_ok=True)
with open(os.path.join("build", "modules.json"), "w", encoding="utf-8") as f:
    json.dump(sorted({e[0].split(".")[0] for e in a.pure} | {os.path.normpath(e[0]).split(os.sep)[0] for e in a.binaries}), f)

pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="CS2 Voice Finder",
    icon="web/icon.ico",
    console=False,
    upx=False,
    version="version_info.txt",
)
coll = COLLECT(exe, a.binaries, a.datas, strip=False, upx=False, name="CS2 Voice Finder")
