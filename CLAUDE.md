# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The operating manual is `AGENTS.md`, imported below: process rules, architecture laws, log-format facts, toolchain gotchas and shipping. Add new rules there, not here (it has a 20k-word ceiling enforced by `tests/agentsDoc.test.mts`). This file only adds what is quicker to have in one place.

@AGENTS.md

## Commands

Windows only. Node 24 (what CI uses; the test glob needs 21+). Rust is pinned by `engine/rust-toolchain.toml`.

```bash
npm ci && npm run deps:electron   # install hooks are disabled (.npmrc), so Electron is fetched explicitly
npm run build:engine              # release engined.exe; without an engine the app runs but shows no data
npm run dev                       # watch mode

npm run typecheck                 # node + web
npm run lint                      # lint:fix to autofix
npm test                          # all unit and golden-window tests
npm run test:e2e                  # headless Electron; builds the app and release engine if stale
npm run check:rust-factoring      # Rust complexity/length ratchet

npm run gen:protocol              # after editing protocol/schema/*
npm run dist                      # NSIS installer
```

Single tests:

```bash
node --import tsx --test tests/security.test.mts
node --import tsx --test --test-name-pattern="<name>" tests/security.test.mts
npm run test:e2e -- leveling      # specs whose file name contains "leveling"; add --serial to debug
```

`npm test` and `test:e2e` go through `scripts/testGate.mts`, a machine-wide concurrency limit, so a run may wait for a slot. Running a single unit file with `node` skips the gate.

Rust, run from inside `engine/` so the pinned toolchain applies:

```bash
cargo test --workspace
cargo test -p fold <test_name>
cargo fmt --all --check
cargo clippy --all-targets --all-features -- -D warnings
```

The dev app loads `engine/target/release/engined.exe`. A plain `cargo build` (debug) is only picked up when `EQC_ENGINE_PROFILE=debug` is set.

## Where a change lands

AGENTS.md "Architecture" has the data-flow diagram. A change to what the app shows from the log usually crosses these:

| Layer | Location |
| --- | --- |
| Log line → event | `engine/crates/eqlog` |
| Events → state (modules and combat) | `engine/crates/fold` |
| Serving snapshots and views, ingest, process contract | `engine/crates/engined` (see its README) |
| Wire contract | `protocol/schema` → generated TypeScript (`src/shared/dataServer/`) and Rust (`engine/crates/protocol`) |
| Spawning the engine, being its client, relaying to windows | `src/main/dataServer` (see its README) |
| UI | `src/renderer` (main window and a separate overlay entry) |

- Filtering, sorting and windowing of domain data belong in the engine; lint rejects them in the renderer.
- The wire types are generated; edit the schema, never the generated files.
- TypeScript tests live in `tests/`; engine tests live beside their crates.

## This checkout

`origin` is `gordtulloch/everquest-companion`. The paths in AGENTS.md (repo location, game log, active character) and its owner tooling (Linear board, AWS, triage) describe the upstream author's machine and accounts; check them before relying on any of them.
