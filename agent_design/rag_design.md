# RAG Design

## Purpose
A local knowledge base that informs Agent 2's generation decisions, reducing invalid syntax and GHCi failures before they happen. Rules are retrieved at query time — only the most relevant 4-6 results are injected into Agent 2's context, keeping token usage low regardless of KB size.

---

## Vector Database
**ChromaDB** — embedded, no server, Python-native.

---

## Collections

### `pre_pattern`
Structural transforms that wrap or modify the pattern before the sound source. Position-sensitive — must appear before `$`.

Examples: `every`, `fast`, `slow`, `chunk`, `sometimes`, `often`, `rarely`, `degradeBy`, `superimpose`, `off`

```
every 2 (fast 2) $ sound "bd sn"
sometimes (# crush 4) $ sound "hh*4"
```

---

### `post_pattern`
Effects appended to a pattern via `#`. Order-independent relative to each other — safe to batch validate as a group rather than one at a time.

Examples: `room`, `sz`, `gain`, `pan`, `crush`, `coarse`, `delay`, `delaytime`, `delayfeedback`, `vowel`, `cutoff`, `resonance`, `orbit`, `speed`, `begin`, `end`

```
# room 0.5 # sz 0.8 # gain 0.9
```

---

### `inner_transform`
Functions that go inside parentheses, typically composed with `.` alongside effects or other transforms. Used when an effect or transform should apply only within a structural wrapper rather than to the whole pattern.

```
every 2 (fast 2 . (# room 0.5)) $ sound "bd sn"
```

---

### `sound_sources`
Valid sample and synth names available in SuperDirt. Rules encode not just names but musical context — what a sound is, what role it typically plays, and what effects pair well with it.

Examples: `bd`, `sn`, `hh`, `cp`, `bass`, `arpy`, synth names

---

### `mini_notation`
The rhythm DSL used inside pattern strings. Has its own grammar rules that are a common source of GHCi failures. Encodes subdivision, repetition, rests, alternation, and randomness operators.

| Operator | Meaning | Example |
|---|---|---|
| `*` | subdivide | `"hh*4"` |
| `!` | repeat/weight | `"bd!3 sn"` |
| `~` | rest | `"bd ~ sn ~"` |
| `?` | random omission | `"bd? sn"` |
| `<>` | alternate per cycle | `"<bd sd> sn"` |
| `[]` | sub-pattern grouping | `"[bd bd] sn"` |

---

### `common_errors`
Distilled failure patterns derived from the error log. Acts as light guidance during generation — Agent 2 queries this collection alongside others to avoid known pitfalls before generating.

Not a staging area. Rules here are already confirmed and describe the most frequent causes of compilation failure.

```json
{
  "text": "reverb is not a valid effect — use room for reverb size and sz for wet/dry balance",
  "trigger": "reverb",
  "correct_form": "# room 0.5 # sz 0.8",
  "placement": "post_pattern"
}
```

**How it grows:** the error log (raw GHCi error + offending line) is periodically reviewed by an offline agent that distills recurring patterns into this collection. This agent runs outside the hot path — it does not block generation.

---

## Rule Schema

Rules are granular — one function per entry. No broad categories bundled together. Granularity is what makes RAG work as a functional API reference rather than a semantic sound search.

### Active Collections (`pre_pattern`, `post_pattern`, `mini_notation`, etc.)

```json
{
  "text": "cutoff applies a low-pass filter — lower values cut more high frequencies",
  "function": "cutoff",
  "value_type": "float",
  "value_range": [0.0, 1.0],
  "pairs_with": ["resonance"],
  "placement": "post_pattern"
}
```

```json
{
  "text": "room sets reverb space size — pair with sz for wet/dry control",
  "function": "room",
  "value_type": "float",
  "value_range": [0.1, 0.9],
  "pairs_with": ["sz"],
  "placement": "post_pattern"
}
```

`pairs_with` is informational — Agent 2 uses it to decide whether to include a companion function, not a hard constraint enforced by the assembler.

### `common_errors`

```json
{
  "text": "reverb is not a valid TidalCycles function — use room for reverb size",
  "triggers": ["reverb"],
  "correct_function": "room",
  "confirmed_by": "ghci_validator"
}
```

`triggers` is a metadata field, not an embedding. Queried via ChromaDB `where` filter on exact function name matches — faster and more precise than semantic search for error lookup.

---

## Query Strategy

### Core principle
Agent 2 thinks like a sound designer using its own musical knowledge. RAG is a functional lookup — Agent 2 already knows WHAT it wants to achieve, RAG tells it HOW to achieve it in valid TidalCycles syntax with correct parameter constraints.

Agent 2 never asks RAG "what sounds warm?" — it decides that itself. It asks "what TidalCycles function gives me low-pass filtering and what are its valid parameters?"

### Agent 1 → Agent 2 handoff
Agent 1 decomposes user intent into musical requirements and passes them as a structured goal:

```json
{
  "intent": "make line 12 warmer, more bass, static",
  "requirements": ["low-pass filter", "reverb", "distortion", "gain boost"],
  "current_line_elements": ["bd", "sn", "room"],
  "modification_type": "additive"
}
```

Agent 2 maps each requirement to a RAG query targeting the appropriate collection.

### Parallel query structure
Two tracks fire simultaneously:

**Track 1 — pre-flight (`common_errors`)**
Filter query on `triggers` using `current_line_elements` + Agent 2's intended functions. Returns known failure patterns to avoid before generation starts.

**Track 2 — functional lookups (active collections)**
One query per musical requirement, each targeting the most relevant collection:
```
"low-pass filter"    → post_pattern
"reverb"             → post_pattern
"distortion noise"   → post_pattern
"rhythmic complexity" → pre_pattern + mini_notation
```

Results per query: top 2-3 entries. Hard cap — keeps context injection lean.

### Agent 2 output plan
After receiving merged RAG results, Agent 2 outputs a structured plan — not raw TidalCycles code. The assembler handles all syntax construction.

```json
{
  "pre_pattern": [
    {"function": "every", "args": [2, "fast 2"]}
  ],
  "post_pattern": [
    {"function": "cutoff", "value": 0.3},
    {"function": "room", "value": 0.6},
    {"function": "sz", "value": 0.7},
    {"function": "crush", "value": 6},
    {"function": "gain", "value": 1.1}
  ],
  "mini_notation": "[bd sn]*2",
  "source": "bd"
}
```

Agent 2 assigns values based on musical judgment within the ranges provided by RAG. The assembler constructs the line deterministically from this plan, then passes it to GHCi for validation.

### What prevents repetition
Agent 2 is not browsing for inspiration — it derives requirements from musical intent first, then looks up functions. Different intents produce different requirements, which produce different queries. The diversity comes from Agent 2's musical reasoning, not from RAG randomization.

---

## Deferred Collections

### `pattern_values` *(deferred)*
Using patterns as effect parameter values — e.g. `# room (slow 2 $ range 0.1 0.9 sine)`. Common for evolving, dynamic sounds. Deferred until core collections are stable and the assembler can handle dynamic parameter types.

### `poly_combinators` *(deferred)*
`stack` and `cat` for multi-voice structures within a single stream. Deferred until the line assembler handles expression restructuring reliably. `layer` deferred further — requires reasoning about Haskell function composition.
