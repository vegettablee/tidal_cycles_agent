import { renderEditor } from './editor.js'

// Called when the backend sends { type: 'ping_refresh' }.
// Re-reads the file from disk and re-renders the editor.
export async function refresh(filePath) {
  if (!filePath) return
  const content = await window.app.readFile(filePath)
  renderEditor(content)
}
