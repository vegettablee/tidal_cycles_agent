# Router Agent (Agent 1)

## Role
Classifies requests, handles simple modifications end-to-end, and for creative requests decomposes user intent into instrument candidates before handing off to Agent 2. Never does creative parameter work.

---

## Workflow

Agent 1's first output is always a routing token. The harness reads it and determines what runs next.

### `simple_modification`
- Emits a list of modification function calls targeting the existing line
- Assembler applies them deterministically
- Validates via silent GHCi
- Done — Agent 2 never runs

### `creation`
- Builds a minimal skeleton as a chain of deterministic function calls
- Assembler constructs and validates the line
- Identifies instrument candidates that could produce the desired sound
- Harness routes into `complex_modification` with skeleton as the current line

### `complex_modification`
- Reads the current line
- Parses user intent into musical requirements
- Identifies instrument candidates from that intent
- Passes everything to Agent 2

---

## Instrument Identification

For `creation` and `complex_modification`, Agent 1 determines what instruments and sound sources could plausibly create the sound the user described. This is the primary context Agent 2 needs to fire targeted RAG queries. Agent 1 does not look up syntax or assign parameter values — that is Agent 2's job.

---

## Tool Calls

```python
read_line(n: int) -> str
validate_line(expression: str) -> { valid: bool, error: str | None }
hush(n: int) -> None
write_line(n: int, content: str) -> None
```

---

## Atomic Swap (simple_modification path)

Once the assembler produces a validated line:
```
hush(n)       — silence the stream
write_line(n) — write to music.tidal
              — file watcher fires → Pulsar HTTP → live GHCi eval
              — sound resumes
```

Stream plays undisturbed while the assembler works. Hush only at swap time.
