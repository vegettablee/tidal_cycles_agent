# Agentic TidalCycles

## Project Goal

A semi-autonomous agent system for TidalCycles live coding. Given a request like "add reverb to line 41", the agent modifies the correct line in the `.tidal` file, validates it, and evals it into the live session — without the user switching windows or touching the compiler.

Secondary goal: a hover/static analysis tool that surfaces suggestions (increase volume, reduce reverb, modify rhythm, add sine waves) when inspecting a line.

---

## Environment

- **Editor:** Pulsar with the `tidalcycles` package
- **Audio:** SuperCollider
- **File:** plain `music.tidal` file
- **Platform:** macOS

---

## Architecture

### Core principle
Never modify GHCi, TidalCycles, or Pulsar's internals. The compiler interface already works — automate around it.

### Components

**1. Pulsar Plugin (30–50 lines JS)**
- Listens on a local socket or HTTP port
- Accepts `{ line: N }` from the file watcher
- Calls Pulsar's tidalcycles eval API for that specific line internally
- Runs entirely in the background — no focus stealing, no tab switching
- Pulsar owns the GHCi session; this plugin stays inside Pulsar

**2. File Watcher**
- Watches `music.tidal` for changes
- Diffs old vs new at line level — only sends lines that actually changed
- On change: calls the Pulsar plugin with the line number
- Does NOT auto-fire on every keystroke — only on deliberate saves or agent writes

**3. Agent** *(see `agent_design/agent_design.md` for full detail)*
- Lives in a macOS app with a code editor view + side panel chat interface
- Receives natural language requests, operates via explicit tool calls
- Validates before writing — never touches the file until GHCi confirms the line is valid
- Maintains a session context store of musical intent, compressed when it grows too large
- Single-line scope now, multi-line later

**4. Silent Validator (separate GHCi session)**
- A second GHCi process with TidalCycles loaded, no SuperCollider connection
- Used only for type/syntax checking — never plays sound
- Agent sends candidate lines here first
- If rejected: agent revises and retries (max N attempts, then surfaces error to user)
- If accepted: agent writes to file

**5. Analyzer** *(TBD — design next)*
- Lightweight pattern-level recognizer (not full Haskell AST parsing)
- Identifies what's already on a line: sound source, effects, pattern operators
- Outputs a structured description handed to the agent
- Also powers the hover feature

---

## Key Design Decisions

**No direct GHCi hijacking** — Pulsar plugin handles eval inside Pulsar's own session. No named pipe wrapper needed.

**Line-level diffing** — unchanged `d1`, `d2` etc. keep playing undisturbed. Only the modified line is re-evaluated.

**Surgical silencing** — agent uses `d1 silence` or targeted muting, not global `hush`, so unrelated streams keep playing.

**GHCi as oracle** — the silent validator session is the ground truth for correctness. The analyzer only needs to be good enough to generate reasonable candidates; GHCi catches what it misses.

**Agent never writes without validation** — bad modifications never reach the live session.

---

## How GHCi Works (relevant internals)

- GHCi is a stateful REPL. Every eval happens in the context of all previous evals. State accumulates.
- Evaluating `d1 $ sound "bd"` is an IO action that tells TidalCycles' background clock thread to swap the pattern bound to `d1`. The clock keeps running independently.
- Errors print to stdout but don't kill the session — the old pattern keeps playing.
- Blank lines in GHCi terminate multiline input — handle carefully.
- GHCi output interleaves prompts, errors, and results — parsing stdout requires accounting for this.

---

## Data Flow

```
User request ("add reverb to line 41")
  → Agent reads line 41 from music.tidal
  → Analyzer describes what's on the line
  → Agent generates modified line
  → Silent GHCi validates
    → fail: agent revises, retry
    → pass: write to music.tidal
  → File watcher detects change on line 41
  → Calls Pulsar plugin with { line: 41 }
  → Plugin evals line 41 in live GHCi session
  → Sound updates
```

---

## Build Order

1. **Pulsar plugin** — socket listener + eval by line number
2. **File watcher** — line-level diff, calls plugin
3. **Silent GHCi validator** — persistent session, input/output parsing
4. Analyzer — TBD (design next)
5. Agent + macOS app — see `agent_design/agent_design.md`

---

## Things to Watch Out For

- **Multiline expressions** — consider constraining to single-line patterns initially
- **Save debouncing** — wait for full file write before diffing
- **GHCi startup time** — silent validator session should be booted once at startup, kept alive
- **Abrupt pattern transitions** — agent can use `xfade`/`anticipate` for smooth crossfades instead of hard replacement
- **Cursor position** — Pulsar plugin eval by line number avoids cursor dependency entirely
