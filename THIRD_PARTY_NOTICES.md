# Third-party notices

CS2 Voice Finder (MIT, see [LICENSE](LICENSE)) ships with the components below. Their license
texts are in [`licenses/`](licenses): `licenses/python/<package>/` and `licenses/rust/<crate>/`
hold each component's own license files, `licenses/texts/` the standard texts, `licenses/other/`
Python, PyInstaller, the fonts and OdyCSUnmuter. Where a component offers a choice
("MIT OR Apache-2.0"), CS2 Voice Finder uses it under MIT.

## At a glance

| Component | License | Notes |
|---|---|---|
| Python 3.13.2 runtime | PSF-2.0 | `licenses/other/Python-PSF-LICENSE.txt` |
| PyInstaller bootloader | GPL-2.0-or-later with bootloader exception | The exception allows distributing the built app under its own license. `licenses/other/PyInstaller-COPYING.txt` |
| [demoparser2](https://github.com/LaihoE/demoparser) by LaihoE | MIT | Reads the demos. Contains the Rust crates listed below |
| [OdyCSUnmuter](https://github.com/OdyCS/OdyCSUnmuter) | MIT, (c) 2026 Ody | `bin/odycs-unmuter.exe`, built from `unmuter/` |
| [source2-demo](https://github.com/Rupas1k/source2-demo) 0.6.0 by Rupas1k | MIT OR Apache-2.0 | Inside OdyCSUnmuter. **Modified:** one line in `src/parser/mod.rs` reads demos with a missing footer (`FACEIT_MISSING_FOOTER_PATCH`) |
| [Hubot Sans](https://github.com/github/hubot-sans), [Martian Mono](https://github.com/evilmartians/mono) | SIL Open Font License 1.1 | Interface fonts, `web/fonts/` |
| Microsoft Edge WebView2 | Microsoft | Part of Windows, not included in the download |

**MPL-2.0** components are included unmodified; their source code is available at the linked
repositories: the crate `smartstring` inside demoparser2 (https://github.com/bodil/smartstring).<br>
**Apache-2.0 NOTICE files** of pyarrow and others are included next to their licenses in `licenses/python/`.

## Python packages (22)

| Package | Version | License | Source |
|---|---|---|---|
| bottle | 0.13.5 | MIT | [source](https://github.com/bottlepy/bottle) |
| cffi | 2.0.0 | MIT | [source](https://github.com/python-cffi/cffi) |
| clr_loader | 0.3.1 | MIT | [source](https://pypi.org/project/clr_loader/) |
| demoparser2 | 0.42.2 | MIT | [source](https://pypi.org/project/demoparser2/) |
| numpy | 2.1.2 | BSD-3-Clause | [source](https://numpy.org) |
| pandas | 2.2.3 | BSD-3-Clause | [source](https://pandas.pydata.org) |
| polars | 2.2.0 | MIT | [source](https://www.pola.rs/) |
| polars-runtime-32 | 2.2.0 | MIT | [source](https://www.pola.rs/) |
| proxy_tools | 0.1.0 | MIT | [source](http://github.com/jtushman/proxy_tools) |
| psutil | 7.1.3 | BSD-3-Clause | [source](https://github.com/giampaolo/psutil) |
| pyarrow | 26.0.1 | Apache-2.0 | [source](https://arrow.apache.org/) |
| pycparser | 2.23 | BSD-3-Clause | [source](https://github.com/eliben/pycparser) |
| pyreadline3 | 3.5.4 | BSD | [source](https://github.com/pyreadline3/pyreadline3) |
| python-dateutil | 2.9.0.post0 | Apache-2.0 OR BSD-3-Clause | [source](https://github.com/dateutil/dateutil) |
| pythonnet | 3.2.1 | MIT | [source](https://pythonnet.github.io/) |
| pytz | 2025.1 | MIT | [source](http://pythonhosted.org/pytz) |
| pywebview | 6.2.1 | BSD-3-Clause | [source](https://pywebview.flowrl.com/) |
| six | 1.17.0 | MIT | [source](https://github.com/benjaminp/six) |
| threadpoolctl | 3.6.0 | BSD-3-Clause | [source](https://github.com/joblib/threadpoolctl) |
| typing_extensions | 4.12.2 | PSF-2.0 | [source](https://github.com/python/typing_extensions) |
| tzdata | 2025.1 | Apache-2.0 | [source](https://github.com/python/tzdata) |
| zstandard | 0.25.0 | BSD-3-Clause | [source](https://github.com/indygreg/python-zstandard) |

## Rust crates in OdyCSUnmuter (40)

| Crate | Version | License | Source |
|---|---|---|---|
| allocator-api2 | 0.2.22 | MIT OR Apache-2.0 | [source](https://github.com/zakarumych/allocator-api2) |
| anyhow | 1.0.104 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/anyhow) |
| bitflags | 2.13.2 | MIT OR Apache-2.0 | [source](https://github.com/bitflags/bitflags) |
| bitter | 0.9.1 | MIT | [source](https://github.com/nickbabcock/bitter) |
| bytes | 1.12.2 | MIT | [source](https://github.com/tokio-rs/bytes) |
| cfg-if | 1.0.5 | MIT OR Apache-2.0 | [source](https://github.com/rust-lang/cfg-if) |
| dirs-next | 2.0.0 | MIT OR Apache-2.0 | [source](https://github.com/xdg-rs/dirs) |
| dirs-sys-next | 0.1.2 | MIT OR Apache-2.0 | [source](https://github.com/xdg-rs/dirs/tree/master/dirs-sys) |
| either | 1.19.0 | MIT OR Apache-2.0 | [source](https://github.com/rayon-rs/either) |
| encode_unicode | 1.0.0 | Apache-2.0 OR MIT | [source](https://github.com/tormol/encode_unicode) |
| equivalent | 1.0.3 | Apache-2.0 OR MIT | [source](https://github.com/indexmap-rs/equivalent) |
| foldhash | 0.2.0 | Zlib | [source](https://github.com/orlp/foldhash) |
| hashbrown | 0.17.2 | MIT OR Apache-2.0 | [source](https://github.com/rust-lang/hashbrown) |
| is-terminal | 0.4.17 | MIT | [source](https://github.com/sunfishcode/is-terminal) |
| itertools | 0.15.0 | MIT OR Apache-2.0 | [source](https://github.com/rust-itertools/itertools) |
| lazy_static | 1.5.1 | MIT OR Apache-2.0 | [source](https://github.com/rust-lang-nursery/lazy-static.rs) |
| prettytable | 0.10.0 | BSD-3-Clause | [source](https://github.com/phsym/prettytable-rs) |
| proc-macro2 | 1.0.107 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/proc-macro2) |
| prost | 0.14.6 | Apache-2.0 | [source](https://github.com/tokio-rs/prost) |
| prost-derive | 0.14.6 | Apache-2.0 | [source](https://github.com/tokio-rs/prost) |
| quote | 1.0.47 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/quote) |
| rustc-hash | 2.1.3 | Apache-2.0 OR MIT | [source](https://github.com/rust-lang/rustc-hash) |
| rustversion | 1.0.23 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/rustversion) |
| serde | 1.0.229 | MIT OR Apache-2.0 | [source](https://github.com/serde-rs/serde) |
| serde_core | 1.0.229 | MIT OR Apache-2.0 | [source](https://github.com/serde-rs/serde) |
| serde_derive | 1.0.229 | MIT OR Apache-2.0 | [source](https://github.com/serde-rs/serde) |
| snap | 1.1.2 | BSD-3-Clause | [source](https://github.com/BurntSushi/rust-snappy) |
| source2-demo | 0.6.0 | MIT OR Apache-2.0 | [source](https://github.com/Rupas1k/source2-demo) |
| source2-demo-macros | 0.6.0 | MIT OR Apache-2.0 | [source](https://github.com/Rupas1k/source2-demo) |
| source2-demo-protobufs | 0.6.0 | MIT OR Apache-2.0 | [source](https://github.com/Rupas1k/source2-demo) |
| syn | 3.0.10 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/syn) |
| syn | 2.0.119 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/syn) |
| term | 0.7.0 | MIT/Apache-2.0 | [source](https://github.com/Stebalien/term) |
| thiserror | 2.0.21 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/thiserror) |
| thiserror-impl | 2.0.21 | MIT OR Apache-2.0 | [source](https://github.com/dtolnay/thiserror) |
| unicode-ident | 1.0.27 | (MIT OR Apache-2.0) AND Unicode-3.0 | [source](https://github.com/dtolnay/unicode-ident) |
| unicode-width | 0.1.14 | MIT OR Apache-2.0 | [source](https://github.com/unicode-rs/unicode-width) |
| winapi | 0.3.9 | MIT/Apache-2.0 | [source](https://github.com/retep998/winapi-rs) |
| windows-link | 0.2.1 | MIT OR Apache-2.0 | [source](https://github.com/microsoft/windows-rs) |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 | [source](https://github.com/microsoft/windows-rs) |

## Rust crates in demoparser2 (192)

From demoparser2's own software bill of materials (CycloneDX, shipped with the package).

<details>
<summary>Show all 192 crates</summary>

| Crate | Version | License |
|---|---|---|
| ahash | 0.8.12 | MIT OR Apache-2.0 |
| aho-corasick | 1.1.4 | Unlicense OR MIT |
| allocator-api2 | 0.2.21 | MIT OR Apache-2.0 |
| anyhow | 1.0.100 | MIT OR Apache-2.0 |
| ar_archive_writer | 0.2.0 | Apache-2.0 WITH LLVM-exception |
| argminmax | 0.6.3 | MIT |
| array-init-cursor | 0.2.1 | MIT OR Apache-2.0 |
| atoi | 2.0.0 | MIT |
| atoi_simd | 0.15.6 | MIT OR Apache-2.0 |
| autocfg | 1.5.0 | Apache-2.0 OR MIT |
| base64 | 0.22.1 | MIT OR Apache-2.0 |
| bit_reverse | 0.1.8 | MIT OR Apache-2.0 |
| bitflags | 2.10.0 | MIT OR Apache-2.0 |
| bitter | 0.7.1 | MIT |
| bytemuck | 1.24.0 | Zlib OR Apache-2.0 OR MIT |
| bytemuck_derive | 1.10.2 | Zlib OR Apache-2.0 OR MIT |
| bytes | 1.11.0 | MIT |
| cc | 1.2.48 | MIT OR Apache-2.0 |
| cfg-if | 1.0.4 | MIT OR Apache-2.0 |
| chrono | 0.4.42 | MIT OR Apache-2.0 |
| chrono-tz | 0.8.6 | MIT OR Apache-2.0 |
| chrono-tz-build | 0.2.1 | MIT OR Apache-2.0 |
| comfy-table | 7.2.1 | MIT |
| convert_case | 0.4.0 | MIT |
| crossbeam-channel | 0.5.15 | MIT OR Apache-2.0 |
| crossbeam-deque | 0.8.6 | MIT OR Apache-2.0 |
| crossbeam-epoch | 0.9.18 | MIT OR Apache-2.0 |
| crossbeam-queue | 0.3.12 | MIT OR Apache-2.0 |
| crossbeam-utils | 0.8.21 | MIT OR Apache-2.0 |
| crossterm | 0.29.0 | MIT |
| crossterm_winapi | 0.9.1 | MIT |
| csgoproto | 0.1.5 | MIT (part of demoparser2) |
| derive_more | 0.99.20 | MIT |
| document-features | 0.2.12 | MIT OR Apache-2.0 |
| dyn-clone | 1.0.20 | MIT OR Apache-2.0 |
| either | 1.15.0 | MIT OR Apache-2.0 |
| enum_dispatch | 0.3.13 | MIT OR Apache-2.0 |
| equivalent | 1.0.2 | Apache-2.0 OR MIT |
| ethnum | 1.5.3 | MIT OR Apache-2.0 |
| fallible-streaming-iterator | 0.1.9 | MIT OR Apache-2.0 |
| fast-float | 0.2.0 | MIT OR Apache-2.0 |
| fastrand | 2.3.0 | Apache-2.0 OR MIT |
| find-msvc-tools | 0.1.5 | MIT OR Apache-2.0 |
| fixedbitset | 0.5.7 | MIT OR Apache-2.0 |
| foreign_vec | 0.1.0 | MIT |
| getrandom | 0.2.16 | MIT OR Apache-2.0 |
| getrandom | 0.3.4 | MIT OR Apache-2.0 |
| glob | 0.3.3 | MIT OR Apache-2.0 |
| hashbrown | 0.14.5 | MIT OR Apache-2.0 |
| hashbrown | 0.16.1 | MIT OR Apache-2.0 |
| heck | 0.5.0 | MIT OR Apache-2.0 |
| hex | 0.4.3 | MIT OR Apache-2.0 |
| home | 0.5.12 | MIT OR Apache-2.0 |
| indexmap | 2.12.1 | Apache-2.0 OR MIT |
| indoc | 2.0.7 | MIT OR Apache-2.0 |
| itertools | 0.13.0 | MIT OR Apache-2.0 |
| itertools | 0.14.0 | MIT OR Apache-2.0 |
| itoa | 1.0.15 | MIT OR Apache-2.0 |
| itoap | 1.0.1 | MIT |
| jobserver | 0.1.34 | MIT OR Apache-2.0 |
| lazy_static | 1.5.0 | MIT OR Apache-2.0 |
| libc | 0.2.177 | MIT OR Apache-2.0 |
| libm | 0.2.15 | MIT |
| litrs | 1.0.0 | MIT OR Apache-2.0 |
| lock_api | 0.4.14 | MIT OR Apache-2.0 |
| log | 0.4.28 | MIT OR Apache-2.0 |
| lz4 | 1.28.1 | MIT |
| lz4-sys | 1.11.1+lz4-1.10.0 | MIT |
| memchr | 2.7.6 | Unlicense OR MIT |
| memmap2 | 0.7.1 | MIT OR Apache-2.0 |
| memmap2 | 0.9.9 | MIT OR Apache-2.0 |
| memoffset | 0.9.1 | MIT |
| multimap | 0.10.1 | MIT OR Apache-2.0 |
| multiversion | 0.7.4 | MIT OR Apache-2.0 |
| multiversion-macros | 0.7.4 | MIT OR Apache-2.0 |
| now | 0.1.3 | MIT |
| ntapi | 0.4.1 | Apache-2.0 OR MIT |
| num-traits | 0.2.19 | MIT OR Apache-2.0 |
| object | 0.32.2 | Apache-2.0 OR MIT |
| once_cell | 1.21.3 | MIT OR Apache-2.0 |
| parking_lot | 0.12.5 | MIT OR Apache-2.0 |
| parking_lot_core | 0.9.12 | MIT OR Apache-2.0 |
| parquet-format-safe | 0.2.4 | MIT OR Apache-2.0 |
| parse-zoneinfo | 0.3.1 | MIT |
| parser | 0.1.1 | MIT (part of demoparser2) |
| percent-encoding | 2.3.2 | MIT OR Apache-2.0 |
| petgraph | 0.7.1 | MIT OR Apache-2.0 |
| phf | 0.11.3 | MIT |
| phf_codegen | 0.11.3 | MIT |
| phf_generator | 0.11.3 | MIT |
| phf_macros | 0.11.3 | MIT |
| phf_shared | 0.11.3 | MIT |
| pkg-config | 0.3.32 | MIT OR Apache-2.0 |
| planus | 0.3.1 | MIT OR Apache-2.0 |
| polars | 0.41.3 | MIT |
| polars-arrow | 0.41.3 | MIT AND Apache-2.0 |
| polars-arrow-format | 0.1.0 | Apache-2.0 |
| polars-compute | 0.41.3 | MIT |
| polars-core | 0.41.3 | MIT |
| polars-error | 0.41.3 | MIT |
| polars-expr | 0.41.3 | MIT |
| polars-io | 0.41.3 | MIT |
| polars-lazy | 0.41.3 | MIT |
| polars-mem-engine | 0.41.3 | MIT |
| polars-ops | 0.41.3 | MIT |
| polars-parquet | 0.41.3 | MIT AND Apache-2.0 |
| polars-pipe | 0.41.3 | MIT |
| polars-plan | 0.41.3 | MIT |
| polars-row | 0.41.3 | MIT |
| polars-sql | 0.41.3 | MIT |
| polars-time | 0.41.3 | MIT |
| polars-utils | 0.41.3 | MIT |
| ppv-lite86 | 0.2.21 | MIT OR Apache-2.0 |
| prettyplease | 0.2.37 | MIT OR Apache-2.0 |
| proc-macro2 | 1.0.103 | MIT OR Apache-2.0 |
| prost | 0.13.5 | Apache-2.0 |
| prost-build | 0.13.5 | Apache-2.0 |
| prost-derive | 0.13.5 | Apache-2.0 |
| prost-types | 0.13.5 | Apache-2.0 |
| protobuf-support | 3.7.2 | MIT |
| psm | 0.1.28 | MIT OR Apache-2.0 |
| pyo3 | 0.27.2 | MIT OR Apache-2.0 |
| pyo3-build-config | 0.27.2 | MIT OR Apache-2.0 |
| pyo3-ffi | 0.27.2 | MIT OR Apache-2.0 |
| pyo3-macros | 0.27.2 | MIT OR Apache-2.0 |
| pyo3-macros-backend | 0.27.2 | MIT OR Apache-2.0 |
| python3-dll-a | 0.2.14 | MIT |
| quote | 1.0.42 | MIT OR Apache-2.0 |
| rand | 0.8.5 | MIT OR Apache-2.0 |
| rand_chacha | 0.3.1 | MIT OR Apache-2.0 |
| rand_core | 0.6.4 | MIT OR Apache-2.0 |
| rand_distr | 0.4.3 | MIT OR Apache-2.0 |
| raw-cpuid | 11.6.0 | MIT |
| rayon | 1.11.0 | MIT OR Apache-2.0 |
| rayon-core | 1.13.0 | MIT OR Apache-2.0 |
| recursive | 0.1.1 | MIT |
| recursive-proc-macro-impl | 0.1.1 | MIT |
| regex | 1.12.2 | MIT OR Apache-2.0 |
| regex-automata | 0.4.13 | MIT OR Apache-2.0 |
| regex-syntax | 0.8.8 | MIT OR Apache-2.0 |
| rustc_version | 0.4.1 | MIT OR Apache-2.0 |
| rustversion | 1.0.22 | MIT OR Apache-2.0 |
| ryu | 1.0.20 | Apache-2.0 OR BSL-1.0 |
| scopeguard | 1.2.0 | MIT OR Apache-2.0 |
| semver | 1.0.27 | MIT OR Apache-2.0 |
| serde | 1.0.228 | MIT OR Apache-2.0 |
| serde_core | 1.0.228 | MIT OR Apache-2.0 |
| serde_derive | 1.0.228 | MIT OR Apache-2.0 |
| serde_json | 1.0.145 | MIT OR Apache-2.0 |
| shlex | 1.3.0 | MIT OR Apache-2.0 |
| simdutf8 | 0.1.5 | MIT OR Apache-2.0 |
| siphasher | 1.0.1 | MIT OR Apache-2.0 |
| smallvec | 1.15.1 | MIT OR Apache-2.0 |
| smartstring | 1.0.1 | MPL-2.0+ |
| snap | 1.1.1 | BSD-3-Clause |
| sqlparser | 0.47.0 | Apache-2.0 |
| stacker | 0.1.22 | MIT OR Apache-2.0 |
| static_assertions | 1.1.0 | MIT OR Apache-2.0 |
| streaming-decompression | 0.1.2 | Apache-2.0 |
| streaming-iterator | 0.1.9 | MIT OR Apache-2.0 |
| strength_reduce | 0.2.4 | MIT OR Apache-2.0 |
| strum | 0.26.3 | MIT |
| strum_macros | 0.26.4 | MIT |
| syn | 1.0.109 | MIT OR Apache-2.0 |
| syn | 2.0.111 | MIT OR Apache-2.0 |
| sysinfo | 0.30.13 | MIT |
| target-features | 0.1.6 | MIT OR Apache-2.0 |
| target-lexicon | 0.13.3 | Apache-2.0 WITH LLVM-exception |
| tempfile | 3.23.0 | MIT OR Apache-2.0 |
| thiserror | 1.0.69 | MIT OR Apache-2.0 |
| thiserror-impl | 1.0.69 | MIT OR Apache-2.0 |
| unicode-ident | 1.0.22 | (MIT OR Apache-2.0) AND Unicode-3.0 |
| unicode-reverse | 1.0.9 | MIT OR Apache-2.0 |
| unicode-segmentation | 1.12.0 | MIT OR Apache-2.0 |
| unicode-width | 0.2.2 | MIT OR Apache-2.0 |
| unindent | 0.2.4 | MIT OR Apache-2.0 |
| uuid | 1.18.1 | Apache-2.0 OR MIT |
| version_check | 0.9.5 | MIT OR Apache-2.0 |
| winapi | 0.3.9 | MIT OR Apache-2.0 |
| windows | 0.52.0 | MIT OR Apache-2.0 |
| windows-core | 0.52.0 | MIT OR Apache-2.0 |
| windows-link | 0.2.1 | MIT OR Apache-2.0 |
| windows-sys | 0.59.0 | MIT OR Apache-2.0 |
| windows-sys | 0.61.2 | MIT OR Apache-2.0 |
| windows-targets | 0.52.6 | MIT OR Apache-2.0 |
| windows_x86_64_msvc | 0.52.6 | MIT OR Apache-2.0 |
| winnow | 0.7.14 | MIT |
| xxhash-rust | 0.8.15 | BSL-1.0 |
| zerocopy | 0.8.31 | BSD-2-Clause OR Apache-2.0 OR MIT |
| zstd | 0.13.3 | MIT |
| zstd-safe | 7.2.4 | MIT OR Apache-2.0 |
| zstd-sys | 2.0.16+zstd.1.5.7 | MIT OR Apache-2.0 |

</details>
