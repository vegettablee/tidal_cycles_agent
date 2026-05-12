# Creative Engine (Agent 2)

## Role
Parameter-focused creative layer. Receives Agent 1's instrument candidates and the current line, fires parallel RAG calls to get valid syntax and parameter ranges, and constructs the final function list to match the user's musical intent. Can expand the instrument list if the intent requires it, but works primarily from what Agent 1 identified.

Shared path for both `creation` and `complex_modification` scenarios.

---

## Input
- Current line (skeleton from creation path, or existing live line)
- Instrument candidates and musical requirements from Agent 1

---

## RAG Query Strategy

Two tracks fire in parallel.

**Track 1 — pre-flight (`common_errors`)**
Filter on the current line's elements and Agent 1's instrument candidates. Returns known failure patterns to avoid before generation.

**Track 2 — functional lookups**
One query per instrument or requirement, each targeting the most relevant collection:
```
sound source / instrument  → sound_sources
effects (reverb, filter)   → post_pattern
structural transforms      → pre_pattern
rhythm / subdivision       → mini_notation
composed inner transforms  → inner_transform
```

Top 2-3 results per query. Hard cap to keep context lean.

---

## Parameter Construction

Agent 2 assigns parameter values using musical judgment within the ranges returned by RAG. It does not pick values freely — RAG provides the valid bounds and Agent 2 selects within them to match the user's intent.

Bias toward:
- Appending effects rather than replacing existing ones
- Small modifications over full rewrites
- Avoiding patterns flagged by `common_errors`

---

## Validate Loop

```
Agent 2 outputs function list with parameters
  → assembler constructs line
  → validate_line() → silent GHCi
    → pass: atomic swap
    → fail (attempt 1): GHCi error fed back, Agent 2 revises
    → fail (attempt 2): retry
    → fail (attempt 3): surface error to user, abort
```

Each retry happens in the same agent context — no new call. Agent 2 reasons about the error and corrects the parameter list.

GHCi failures are logged for rule induction: error + offending line queued for offline review and potential promotion to `common_errors`.

---

## Atomic Swap

Once validated:
```
hush(n)       — silence the stream
write_line(n) — write to music.tidal
              — file watcher fires → Pulsar HTTP → live GHCi eval
              — sound resumes with new pattern
```

Stream plays undisturbed while Agent 2 works. Hush only at swap time.

---

## Tool Calls

```python
validate_line(expression: str) -> { valid: bool, error: str | None }
hush(n: int) -> None
write_line(n: int, content: str) -> None
query_rag(query: str, collection: str, top_k: int = 3) -> list[dict]
```

`collection` targets one of: `pre_pattern`, `post_pattern`, `inner_transform`, `sound_sources`, `mini_notation`, `common_errors`.
