import { appendMessage } from './agent.js'
import { send } from './socket.js'

const chatInput = document.getElementById('chat-input')
const sendBtn   = document.getElementById('send-btn')

export function setupChat(getCurrentFile) {
  sendBtn.addEventListener('click', () => submit(getCurrentFile))
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit(getCurrentFile)
    }
  })
}

function submit(getCurrentFile) {
  const content = chatInput.value.trim()
  if (!content) return
  appendMessage('user', content)
  send({ type: 'chat', content, file: getCurrentFile() })
  chatInput.value = ''
}
