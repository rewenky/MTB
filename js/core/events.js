// DOM event registration for the app's primary navigation.
export function bindAppEvents({ documentRef, navigation, actions = {} }) {
  // One delegated dispatcher handles data-action controls, including elements
  // created later through innerHTML. Existing legacy inline actions remain supported.
  const dispatchAction = event => {
    const trigger = event.target?.closest?.('[data-action]')
    if (!trigger || !documentRef.documentElement.contains(trigger)) return
    const expectedEvent = trigger.dataset.actionEvent || 'click'
    if (expectedEvent !== event.type) return
    const handler = actions[trigger.dataset.action]
    if (typeof handler === 'function') handler(trigger, event)
  }
  if (typeof documentRef.addEventListener === 'function') {
    documentRef.addEventListener('click', dispatchAction)
    documentRef.addEventListener('input', dispatchAction)
    documentRef.addEventListener('change', dispatchAction)
  }

  const openMenuButton = documentRef.getElementById('openMenuBtn')
  if (openMenuButton) {
    openMenuButton.addEventListener('click', () => documentRef.getElementById('menuDialog').showModal())
  }

  documentRef.querySelectorAll('#mainTabs .tab').forEach(tab => {
    tab.addEventListener('click', () => navigation.selectTab(tab))
  })

  // Menu items are handled here rather than through inline HTML handlers.
  documentRef.querySelectorAll('[data-menu-section]').forEach(item => {
    const openSection = () => navigation.openMenuSection(item.dataset.menuSection)
    item.addEventListener('click', openSection)
    item.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      openSection()
    })
  })

  documentRef.querySelectorAll('[data-close-dialog]').forEach(button => {
    button.addEventListener('click', () => {
      const dialog = documentRef.getElementById(button.dataset.closeDialog)
      if (dialog?.open) dialog.close()
    })
  })
}
