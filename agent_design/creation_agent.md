# Creation Agent

## Role
Scaffolder. Receives a user request for a new line, outputs a deterministic structural skeleton, then hands it into the modification path for creative layering.

## Entry Point
User request with NO line number specified.

---

## Agent 1 — Structural Router

### Responsibilities
- Parse user intent into discrete categories
- Output a deterministic skeleton line (valid TidalCycles, no creativity yet)
- Hand skeleton to the modification path (Agent 2)

### Output Categories
```json
{
  "stream": "d1",
  "structural_transforms": ["every 2 (fast 2)"],
  "cycle_count": 2,
  "base_sound": "bd sn",
  "base_effects": ["room 0.3", "gain 0.8"]
}
```

### Code Step (deterministic)
After Agent 1 outputs categories, a deterministic code function assembles the skeleton:
- Structural transforms go before the sound block
- Cycle count sets pattern length (e.g. `[bd sn]*2`)
- Base effects appended with `#`

Example output skeleton:
```
d1 $ every 2 (fast 2) $ sound "[bd sn]*2" # room 0.3 # gain 0.8
```

Skeleton is validated by silent GHCi before entering the modification path. If it fails, Agent 1 is retried with the error.

---

## Agent 2 — Creative Layer (shared with modification path)

See `modification_agent.md`. The skeleton is passed in as the "current line" — Agent 2 does not know or care that it came from creation vs. a live line.

---

## Data Flow

```
User: "create a kick pattern with some swing"
  → Agent 1 categorizes
  → Code builds skeleton: d1 $ every 2 (fast 2) $ sound "[bd]*2"
  → Validator confirms skeleton is valid
  → Passes to modification path as current line
  → Agent 2 layers creative additions
  → Validated → write_line → file watcher → Pulsar eval
```

---

## Stopping Condition
Agent 2 runs once. User re-prompts via the modification path to iterate further. The system does not autonomously judge creative quality — only GHCi validity.
