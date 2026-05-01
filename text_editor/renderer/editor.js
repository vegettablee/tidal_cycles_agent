const lineNumbers = document.getElementById('line-numbers')
const codeContent = document.getElementById('code-content')

export function renderEditor(content) {
  codeContent.value = content
  syncLineNumbers()
}

function syncLineNumbers() {
  const count = codeContent.value.split('\n').length
  lineNumbers.innerHTML = Array.from({ length: count }, (_, i) => `<div>${i + 1}</div>`).join('')
  lineNumbers.scrollTop = codeContent.scrollTop
}

codeContent.addEventListener('scroll', () => {
  lineNumbers.scrollTop = codeContent.scrollTop
})

codeContent.addEventListener('input', syncLineNumbers)
