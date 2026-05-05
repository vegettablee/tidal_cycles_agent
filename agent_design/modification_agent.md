# Modification Agent

## Role
Creative engine. Takes an existing line (from a live stream or from the creation path skeleton), layers modifications onto it using RAG-informed generation, and atomically swaps it into the live session once validated.

This is the shared creative path — both the creation flow and direct user modification requests run through here.

---

## Entry Points

**From user modification request** (line number present):
- Agent 1 calls `read_line(n)` to retrieve current content
- Passes line + user intent to Agent 2

**From creation path** (no line number):
- Skeleton built by creation Agent 1 is passed directly
- Agent 2 treats it identically to a live line

---

## Agent 1 — Modification Router

### Responsibilities
- Detect modification intent (line number present in user input)
- Call `read_line(n)` to get current line content
- Pass line + user request to Agent 2
- Does NOT hush the line — stream keeps playing until swap is ready

### Tool Calls
- `read_line(n)` — fetch current content of line N

---

## Agent 2 — Creative Modifier

### Input
- Current line content
- User intent / modification request
- RAG query results (retrieved by Agent 2 based on intent)

### RAG Query Strategy
Agent 2 breaks the modification request into focused queries before generating:
- Function/effect lookups: `"fast pattern transformer usage"`
- Relationship rules: `"effects that pair well with room"`
- Structural rules: `"operator ordering with every"`

Top 4-6 results injected into context. Hard cap to avoid context overload.

### Generation
Agent 2 produces a modified line in one creative pass. It does not rewrite the whole line — it makes surgical additions or modifications while preserving the existing character.

Bias toward:
- Small changes over full rewrites
- Appending effects rather than replacing them
- Using RAG rules to avoid known invalid patterns

### Validate Loop
```
Agent 2 generates candidate line
  → validate_line() → silent GHCi
    → pass: proceed to swap
    → fail (attempt 1): feed GHCi error back to Agent 2, retry
    → fail (attempt 2): retry with error
    → fail (attempt 3): surface error + broken line to user, abort
```

On each retry, the GHCi error is fed back into the same agent context — no new agent call. Agent 2 reasons about the error and corrects.

Failed expressions also feed the rule induction pipeline: error + original line logged as a candidate rule for RAG KB review.

### Atomic Swap
Once a candidate passes validation:
```
hush(n)         — silence the stream
write_line(n)   — write validated content to music.tidal
                — file watcher fires → Pulsar HTTP → live GHCi eval
                — sound resumes with new pattern
```

Hush happens only at swap time, not during generation. Stream plays undisturbed while Agent 2 works.

---

## Tool Signatures

```python
read_line(n: int) -> str
validate_line(expression: str) -> { valid: bool, error: str | None }
hush(n: int) -> None
write_line(n: int, content: str) -> None
query_rag(query: str, top_k: int = 4) -> list[str]
```

---

## Data Flow

```
User: "add swing and more reverb to line 3"
  → Agent 1: read_line(3) → "d1 $ sound 'bd sn' # room 0.2"
  → Agent 2: query_rag("swing in tidal"), query_rag("reverb room sz pairing")
  → Agent 2 generates: "d1 $ swing 0.1 $ sound 'bd sn' # room 0.5 # sz 0.8"
  → validate_line() → pass
  → hush(3) → write_line(3, ...) → file watcher → Pulsar eval
  → stream 3 resumes with modified pattern
```

---

## Rule Induction (side effect)
Every GHCi failure during the validate loop is logged:
```json
{
  "expression": "d1 $ sound 'bd' # reverb 0.5",
  "error": "Variable not in scope: reverb",
  "status": "proposed"
}
```
Proposed rules are reviewed before promotion to active RAG KB. Once active, they reduce future validation failures by informing Agent 2's generation upfront.
