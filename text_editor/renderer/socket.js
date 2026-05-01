import { renderEditor } from './editor.js'
import { setStatus, appendMessage } from './agent.js'
import { refresh } from './refresh.js'

const BACKEND_WS = 'ws://localhost:7777'

const connStatus = document.getElementById('connection-status')
const chatInput  = document.getElementById('chat-input')
const sendBtn    = document.getElementById('send-btn')

let socket = null

export function connect() {
  socket = new WebSocket(BACKEND_WS)

  socket.addEventListener('open', () => {
    connStatus.textContent = 'connected'
    connStatus.className = 'connected'
    chatInput.disabled = false
    sendBtn.disabled = false
  })

  socket.addEventListener('close', () => {
    connStatus.textContent = 'disconnected'
    connStatus.className = 'disconnected'
    chatInput.disabled = true
    sendBtn.disabled = true
    setTimeout(connect, 3000)
  })

  socket.addEventListener('message', (event) => {
    handle(JSON.parse(event.data))
  })
}

export function send(payload) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload))
  }
}

function handle(msg) {
  switch (msg.type) {
    case 'file_update':    renderEditor(msg.content);                  break
    case 'ping_refresh':   refresh(currentFile());                     break
    case 'agent_status':   setStatus(msg.status, msg.line ?? null);    break
    case 'agent_message':  appendMessage('agent', msg.content);        break
  }
}

let currentFile = () => null
export function setCurrentFile(getter) { currentFile = getter }
