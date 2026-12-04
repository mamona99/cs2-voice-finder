# Builds CS2 Voice Finder: unmuter (Rust) -> bin\, app (PyInstaller, one folder) -> dist\, then the ZIP.
# Needs: Python 3.13 with requirements.txt + pyinstaller, Rust (cargo) for the unmuter.
# Usage:  .\build.ps1            full build
#         .\build.ps1 -SkipRust  reuse bin\odycs-unmuter.exe
param([switch]$SkipRust)
# Native tools (cargo, python) report progress on stderr; Windows PowerShell 5.1 would treat that
# as an error under "Stop". Their exit codes are checked instead, cmdlets get -ErrorAction Stop.
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$version = "1.0.0"

if (-not $SkipRust) {
    # vendor\source2-demo (0.6.0 + footer patch) is created by the unmuter's own script
    & .\unmuter\prepare-faceit-parser.ps1
    Push-Location unmuter
    cargo build --release --locked 2>&1 | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "cargo build failed" }
    Pop-Location
    New-Item -ItemType Directory -Force bin | Out-Null
    Copy-Item unmuter\target\release\odycs-unmuter.exe bin\odycs-unmuter.exe -Force -ErrorAction Stop
}
if (-not (Test-Path bin\odycs-unmuter.exe)) { throw "bin\odycs-unmuter.exe missing" }

python -m PyInstaller voicefinder.spec --noconfirm --clean 2>&1 | Out-Host
if ($LASTEXITCODE -ne 0) { throw "PyInstaller failed" }
python tools\make_notices.py 2>&1 | Out-Host   # THIRD_PARTY_NOTICES.md + licenses\ for exactly what got bundled
if ($LASTEXITCODE -ne 0) { throw "make_notices failed" }

$app = "dist\CS2 Voice Finder"
Copy-Item README.md, LICENSE, THIRD_PARTY_NOTICES.md $app -Force -ErrorAction Stop
Copy-Item licenses $app -Recurse -Force -ErrorAction Stop

$zip = "dist\CS2-Voice-Finder-v$version-windows-x64.zip"
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path $app -DestinationPath $zip -CompressionLevel Optimal -ErrorAction Stop
$hash = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
"$hash  $(Split-Path $zip -Leaf)" | Set-Content "$zip.sha256" -Encoding ascii
Write-Host "Built $zip"
Write-Host "SHA-256 $hash"
