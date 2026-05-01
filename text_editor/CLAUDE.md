# Text Editor

Bare-bones Electron app. UI shell only — no agent logic, no file writing, no GHCi. The backend owns everything; this app displays state and relays messages.

---

## Structure

```
main.js          — window creation, file picker dialog, reads file from disk
preload.js       — exposes window.app.openFileDialog() to renderer
renderer/
  renderer.js    — entry point, currentFile state, file picker handler
  editor.js      — textarea display, line number sync
  agent.js       — status indicator, message history
  socket.js      — WebSocket connection, message router (handle())
  chat.js        — chat input events
```

---

## Lifecycle

1. App launches → `renderer.js` calls `connect()` and `setupChat()`
2. WebSocket tries `ws://localhost:7777` — chat stays disabled until connected
3. User opens file → `main.js` reads it, returns `{ path, content }` → textarea renders, backend notified via `open_file`
4. User sends chat → `socket.js` sends `{ type: 'chat', content, file }` to backend
5. Backend responds → `handle()` in `socket.js` routes to the right module

---

## Backend Message Contract

**In:** `{ type: 'open_file', path }` · `{ type: 'chat', content, file }`

**Out:** `{ type: 'file_update', content }` · `{ type: 'agent_status', status, line }` · `{ type: 'agent_message', content }`

---

## Where to add things

| Change | File |
|---|---|
| New backend message type | `socket.js` → `handle()` |
| Agent status states or chat bubbles | `agent.js` |
| Editor behaviour | `editor.js` |
| New OS-level dialog | `main.js` + `preload.js` |
