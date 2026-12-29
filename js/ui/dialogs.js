// Лёгкие внутриинтерфейсные диалоги и уведомления (замена нативных alert/confirm).
let toastContainer = null

function ensureToastContainer() {
  if (toastContainer && toastContainer.isConnected) return toastContainer
  toastContainer = document.createElement('div')
  toastContainer.id = 'appToastContainer'
  toastContainer.setAttribute('aria-live', 'polite')
  toastContainer.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:calc(var(--tabbar-h, 70px) + 24px + env(safe-area-inset-bottom, 0px))',
    'transform:translateX(-50%)',
    'z-index:120',
    'display:flex',
    'flex-direction:column',
    'gap:8px',
    'max-width:min(92vw, 420px)',
    'pointer-events:none'
  ].join(';')
  document.body.appendChild(toastContainer)
  return toastContainer
}

export function showToast(message, kind = 'info', duration = 3200) {
  if (typeof document === 'undefined' || !document.body) return
  const container = ensureToastContainer()
  const el = document.createElement('div')
  const borderColor = kind === 'error'
    ? 'var(--bad, #e86f68)'
    : kind === 'ok'
      ? 'var(--ok, #6ecb8b)'
      : 'var(--border, rgba(214,234,230,.12))'
  el.textContent = String(message ?? '')
  el.style.cssText = [
    'background:var(--card, #171d20)',
    'color:var(--text, #edf1f2)',
    `border:1px solid ${borderColor}`,
    'border-radius:14px',
    'padding:10px 14px',
    'font-size:13.5px',
    'line-height:1.4',
    'box-shadow:0 12px 28px rgba(0,0,0,.45)',
    'pointer-events:auto',
    'opacity:0',
    'transform:translateY(8px)',
    'transition:opacity .2s ease, transform .2s ease'
  ].join(';')
  container.appendChild(el)
  requestAnimationFrame(() => {
    el.style.opacity = '1'
    el.style.transform = 'translateY(0)'
  })
  setTimeout(() => {
    el.style.opacity = '0'
    el.style.transform = 'translateY(8px)'
    setTimeout(() => el.remove(), 220)
  }, duration)
}

function createModalDialog({ title, message, confirmText = 'ОК', cancelText = null, danger = false }) {
  const dialog = document.createElement('dialog')
  dialog.style.cssText = [
    'background:var(--card, #171d20)',
    'color:var(--text, #edf1f2)',
    'border:1px solid var(--border, rgba(214,234,230,.16))',
    'border-radius:18px',
    'padding:20px',
    'width:min(92vw, 420px)',
    'box-shadow:0 20px 50px rgba(0,0,0,.6)'
  ].join(';')

  const heading = document.createElement('h3')
  heading.textContent = title
  heading.style.cssText = 'margin:0 0 10px;font-size:17px;color:var(--ui-heading, #f2f5f6);'

  const body = document.createElement('p')
  body.textContent = String(message ?? '')
  body.style.cssText = 'margin:0 0 18px;font-size:14px;line-height:1.5;color:var(--text-soft, #c4cdd1);white-space:pre-line;'

  const actions = document.createElement('div')
  actions.className = 'form-actions'
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:0;'

  const cancelBtn = cancelText ? document.createElement('button') : null
  if (cancelBtn) {
    cancelBtn.type = 'button'
    cancelBtn.className = 'btn-edit'
    cancelBtn.textContent = cancelText
    actions.appendChild(cancelBtn)
  }

  const okBtn = document.createElement('button')
  okBtn.type = 'button'
  okBtn.className = danger ? 'btn-danger' : 'btn-primary'
  okBtn.textContent = confirmText
  actions.appendChild(okBtn)

  dialog.append(heading, body, actions)
  document.body.appendChild(dialog)
  return { dialog, okBtn, cancelBtn }
}

export function appAlert(message, { title = 'Уведомление', confirmText = 'Понятно' } = {}) {
  if (typeof document === 'undefined' || !document.body) return Promise.resolve()
  return new Promise(resolve => {
    const { dialog, okBtn } = createModalDialog({ title, message, confirmText })
    const finish = () => {
      dialog.close()
      dialog.remove()
      resolve()
    }
    okBtn.addEventListener('click', finish)
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish() })
    dialog.showModal()
    okBtn.focus()
  })
}

export function appConfirm(message, { title = 'Подтверждение', confirmText = 'Подтвердить', cancelText = 'Отмена', danger = false } = {}) {
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(false)
  return new Promise(resolve => {
    const { dialog, okBtn, cancelBtn } = createModalDialog({ title, message, confirmText, cancelText, danger })
    const finish = result => {
      dialog.close()
      dialog.remove()
      resolve(result)
    }
    okBtn.addEventListener('click', () => finish(true))
    cancelBtn.addEventListener('click', () => finish(false))
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false) })
    dialog.showModal()
    okBtn.focus()
  })
}
