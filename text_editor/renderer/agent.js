const agentStatus = document.getElementById('agent-status')
const statusText  = document.getElementById('status-text')
const messages    = document.getElementById('messages')

const STATUS_LABELS = {
  idle:       () => 'idle',
  validating: (line) => `validating line ${line ?? ''}`,
  retrying:   (line) => `retrying line ${line ?? ''}`,
  failed:     () => 'failed — needs clarification',
  ok:         () => 'applied'
}

export function setStatus(status, line = null) {
  agentStatus.className = `status-${status}`
  statusText.textContent = (STATUS_LABELS[status] ?? (() => status))(line)
}

export function appendMessage(role, content) {
  const el = document.createElement('div')
  el.className = `message ${role}`
  el.innerHTML = `
    <span class="message-role ${role}">${role}</span>
    <div class="message-body">${content}</div>
  `
  messages.appendChild(el)
  messages.scrollTop = messages.scrollHeight
}
