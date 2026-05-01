import { renderEditor } from './editor.js'
import { connect, send, setCurrentFile } from './socket.js'
import { setupChat } from './chat.js'

const overlay  = document.getElementById('launch-overlay')
const openBtn  = document.getElementById('open-btn')
const filename = document.getElementById('filename')

let currentFile = null

openBtn.addEventListener('click', async () => {
  const result = await window.app.openFileDialog()
  if (!result) return
  currentFile = result.path
  filename.textContent = result.path.split('/').pop()
  overlay.classList.add('hidden')
  renderEditor(result.content)
  send({ type: 'open_file', path: result.path })
  window.__autoSave = () => window.app.saveFile(currentFile, document.getElementById('code-content').value)
})

setupChat(() => currentFile)
setCurrentFile(() => currentFile)
connect()
