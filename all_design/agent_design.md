# Agent Design

## Interface

A native-feeling macOS application that:
- Opens a `.tidal` file in a code editor view
- Has a side panel chat interface for talking to the agent
- Connects to the Pulsar plugin in the background for eval

**Framework decision (open):** Electron (JS, consistent with Pulsar plugin work) or Tauri (Rust + WebView, lighter). Electron is the lower-friction path given the existing JS surface.

---

## Agent Capabilities

**Current scope:** one line at a time  
**Future scope:** multiple lines — architecture should not preclude this, just don't build it yet

The agent receives:
- A natural language request ("add reverb to line 41")
- The current content of the target line
- Musical context from the session context store
- (Optional, experimental) soft per-line history

The agent outputs a modified line by calling the appropriate tool functions — it does not write to the file directly.

---

## Agentic Flow

Two agents handle all requests. The harness controls routing between them — agents never iterate on themselves.

**Agent 1 (Router + Intent Decomposer)** classifies the request, handles simple modifications entirely, and for creative requests identifies what instruments could produce the desired sound before handing off to Agent 2.

**Agent 2 (Creative Engine)** receives Agent 1's instrument list and fires parallel RAG calls to look up syntax constraints and valid parameter ranges. Its primary job is parameter selection — it can expand the instrument list if needed but works from what Agent 1 identified.

### Three Scenarios

**`creation`** — no line number specified  
Agent 1 builds a skeleton and identifies instrument candidates. Assembler validates the skeleton. Harness routes into the `complex_modification` path — Agent 2 handles creative layering from there.

**`simple_modification`** — line number present, syntactic request  
Agent 1 emits modification function calls. Assembler applies them. Agent 2 is never called.

**`complex_modification`** — line number present, open-ended or creative request  
Agent 1 reads the line, parses intent, identifies instrument candidates. Agent 2 takes the handoff.

`creation` collapses into `complex_modification` once the skeleton exists — same code path from that point forward.

---

## Tool / Function Calls

The agent operates via explicit tool calls, not free-form output:

- `read_line(n)` — read line N from the file
- `analyze_line(content)` — get structured description of what's on the line
- `write_line(n, content)` — write modified content to line N (triggers file watcher → Pulsar eval)
- `validate_line(content)` — send to silent GHCi validator, returns pass/fail + error message
- `get_context()` — retrieve current session context store

`write_line` is only called after `validate_line` passes.

---

## Validation Loop

```
Agent generates candidate line
  → validate_line()
    → pass: write_line(), done
    → fail (attempt 1): revise based on error, retry
    → fail (attempt 2): revise again, retry
    → fail (attempt 3): surface error to user, ask for different request
```

Repeated failures are a signal that the request needs clarification or the analyzer did not give the agent enough context — not a reason to force a broken line through.

---

## Session Context Management

**Purpose:** give the agent musical awareness of what is happening in the session, not just the raw file state.

**How it works:**
- Every time a line is added or modified (by agent or by user), an LLM call extracts a short musical intent summary from the surrounding lines
  - e.g. "d1 on line 3 is a kick pattern with reverb added for weight, running at half speed"
- These summaries accumulate in a context store (ordered by recency)
- The context store is injected into every agent call
- When the store approaches a token limit, it is compressed via summarization into a shorter musical narrative
- The compressed narrative replaces the detailed entries, preserving intent without preserving verbatim history

**What gets tracked:** musical intent, not mechanical changes. The LLM reads a few lines and infers what role they play — rhythm, texture, melody, effect — and records that.

---

## Soft Per-Line Context (Experimental)

Optional feature to test whether per-line history improves generation:

- When a line is modified, a lightweight note is stored: `{ line: N, note: "fast 2 was applied here" }`
- This note is optionally injected when the agent is working on that line again
- Goal: test if this helps the agent make better iterative decisions
- Not on by default — toggle to evaluate impact

---

## Iterative Pattern Building

The core creative loop:

1. Agent creates or receives a basic pattern
2. User or agent requests a modification ("make it more complex", "add swing")
3. Agent modifies the existing line, building on what is there
4. Repeat

Complexity emerges through iteration, not from scratch generation. The agent should bias toward small, musical modifications rather than full rewrites — preserving the character of what is already there.

---

## Analyzer Execution Approaches

Two approaches under consideration — same underlying functions, different execution model:

**Approach A: Schema/chain**
The LLM generates a full plan upfront — e.g. `[add_room, add_reverb, add_gain]` — which executes as a pipeline in one shot. Fast and cheap. Works well for purely additive operations where modifications are independent of each other. Risk: if the LLM misjudges the current line state, the whole chain is wrong.

**Approach B: Agentic loop (programmatic tool calling)**
The LLM calls one function at a time, observes the result, then decides the next call. Slower and more tokens, but the model can course-correct mid-execution. Better for modifications that depend on what's already on the line (e.g. "increase the reverb that's already there", "wrap the pattern in `every 3`").

**Current lean:** start with Approach A for pure additions, but design function signatures so Approach B can use the same tools one at a time. Same functions, two modes — quality can be tested on both without rebuilding.

The key question: *how much does the current line state matter for each subsequent modification?* The more interdependent the modifications, the more Approach B wins.

---

## Analyzer — Rule Learning & Validation

The analyzer starts with a hardcoded list of known TidalCycles functions and light grammar constraints. Rules grow autonomously over time through use.

**Failure-driven rule induction:**
```
GHCi rejects a line
  → LLM interprets error + original line → infers candidate rule
  → rule logged as proposed, not yet active
  → manually reviewed and promoted to active constraints
```

**Hypothesis testing (confirmation layer):**
```
GHCi rejects a line
  → LLM generates N candidate fixes informed by the error
  → each fix sent to silent GHCi validator
  → first passing fix → rule inferred from diff (broken vs. fixed)
  → confirmed rule promoted to log
```

These compose: error interpretation narrows the candidate fixes, hypothesis testing confirms correctness before anything is committed. The rule is grounded in what GHCi actually accepts, not just what the LLM thinks the error means.

**Rule promotion:** manual review before a proposed rule becomes an active constraint. Prevents bad rules from a one-off edge case polluting the analyzer.

**Over time:** the rules log is injected into the analyzer context on startup. The more the system is used, the more pre-GHCi filtering happens, reducing unnecessary validator calls.

**On rule violation:**
- Block the tool call entirely
- In testing phase: before blocking, run GHCi recompile on the line to confirm the violation is real
- GHCi result is the ground truth — if GHCi accepts it, the rule was wrong, log the discrepancy
- This double-check is the primary mechanism for catching bad rules early

**Hover (minimal for now):**
- Simple syntactic indicator only — green if valid, red if violating a rule or failing GHCi
- No suggestions, no detailed analysis
- Full hover suggestions deferred until agent generation is stable

---

## Open Decisions

- **App framework:** Electron vs Tauri
- **Context store format:** flat list of summaries vs structured (per-line, per-stream, global)
- **Compression trigger:** token count threshold vs time-based vs manual
- **Soft context toggle:** per-session setting or per-request flag
