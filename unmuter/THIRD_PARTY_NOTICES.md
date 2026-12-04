# Third-party notices

## `source2-demo`

This project uses [`source2-demo`](https://github.com/Rupas1k/source2-demo), a
Source 2 replay parser by Rupas1k and contributors.

The dependency is dual-licensed under the MIT License or Apache License 2.0.
This project uses it under the MIT option.

The vendored copy in `vendor/source2-demo` is version `0.6.0` with one
change: in `src/parser/mod.rs` the initial `CDemoFileInfo` lookup falls back to
empty summary metadata (`unwrap_or_default()`, marked
`FACEIT_MISSING_FOOTER_PATCH`) so demos with a missing or incomplete footer
can still be read. The global Cargo registry copy is not modified.

The vendored source keeps the dependency's original `LICENSE-MIT` and
`LICENSE-APACHE` files.

## Development attribution

Project maintained by Ody. Initial implementation, debugging, and
documentation were developed with assistance from OpenAI's ChatGPT.
