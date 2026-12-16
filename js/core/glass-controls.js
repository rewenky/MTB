// Accessible glass-style select controls. The original select remains in the form
// as the source of truth; a custom button/listbox supplies the visible interface.
let activeGlassControl = null
let globalListenersReady = false

function closeActiveGlassControl(restoreFocus = false) {
  if (!activeGlassControl) return
  const control = activeGlassControl
  activeGlassControl = null
  control.close(restoreFocus)
}

function ensureGlobalGlassListeners() {
  if (globalListenersReady) return
  globalListenersReady = true
  document.addEventListener('pointerdown', event => {
    if (!activeGlassControl) return
    const { wrapper, popup } = activeGlassControl
    if (!wrapper.contains(event.target) && !popup.contains(event.target)) closeActiveGlassControl()
  })
  document.addEventListener('keydown', event => {
    if (activeGlassControl && event.key === 'Escape') {
      event.preventDefault()
      closeActiveGlassControl(true)
    }
  })
  window.addEventListener('resize', () => closeActiveGlassControl())
  window.addEventListener('scroll', event => {
    // Scrolling inside a long listbox must not dismiss that listbox.
    if (activeGlassControl?.popup.contains(event.target)) return
    closeActiveGlassControl()
  }, true)
}

export function enhanceGlassSelects(root = document) {
  ensureGlobalGlassListeners()
  // Closing a native dialog must also release any listbox portaled into its top layer.
  root.querySelectorAll?.('dialog').forEach(dialog => {
    if (dialog.dataset.glassCloseBound === 'true') return
    dialog.dataset.glassCloseBound = 'true'
    dialog.addEventListener('close', () => {
      if (activeGlassControl && dialog.contains(activeGlassControl.popup)) closeActiveGlassControl()
    })
  })
  const selects = root.querySelectorAll('select')
  selects.forEach(select => {
    if (select.dataset.glassSelectEnhanced === 'true') {
      select._glassRefresh?.()
      return
    }

    select.dataset.glassSelectEnhanced = 'true'
    const wrapper = document.createElement('div')
    wrapper.className = 'glass-select'
    select.parentNode.insertBefore(wrapper, select)
    wrapper.appendChild(select)

    select.classList.add('glass-select-native')
    select.tabIndex = -1
    select.setAttribute('aria-hidden', 'true')

    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'glass-select-trigger'
    trigger.setAttribute('aria-haspopup', 'listbox')
    trigger.setAttribute('aria-expanded', 'false')
    const parentLabel = select.closest('label')
    const firstLabelNode = parentLabel?.childNodes?.[0]
    const labelText = (select.getAttribute('aria-label') || firstLabelNode?.textContent || 'Выбрать значение').trim()
    trigger.setAttribute('aria-label', labelText)
    wrapper.appendChild(trigger)

    const popup = document.createElement('div')
    popup.className = 'glass-select-popup'
    popup.setAttribute('role', 'listbox')
    popup.hidden = true
    // Use the browser top layer for listboxes so modal dialogs and scroll containers
    // cannot clip them. Keep the popup inside its dialog for modal inertness.
    const dialogHost = select.closest('dialog')
    const useTopLayerPopover = typeof popup.showPopover === 'function'
    const popupHost = dialogHost || document.body
    const popupPosition = useTopLayerPopover || !dialogHost ? 'fixed' : 'absolute'
    popup.style.position = popupPosition
    if (useTopLayerPopover) popup.setAttribute('popover', 'manual')
    popupHost.appendChild(popup)

    let isOpen = false
    const close = (restoreFocus = false) => {
      if (!isOpen) return
      isOpen = false
      if (activeGlassControl?.trigger === trigger) activeGlassControl = null
      if (useTopLayerPopover && popup.matches(':popover-open')) popup.hidePopover()
      popup.hidden = true
      if (popupHost.tagName === 'DIALOG') popupHost.classList.remove('glass-select-open')
      trigger.setAttribute('aria-expanded', 'false')
      if (restoreFocus) trigger.focus()
    }
    const refresh = () => {
      const selected = select.selectedOptions?.[0] || select.options?.[select.selectedIndex]
      trigger.textContent = selected?.textContent?.trim() || 'Выбрать…'
      trigger.disabled = select.disabled
      trigger.title = selected?.textContent?.trim() || ''
      if (select.required) trigger.setAttribute('aria-required', 'true')
      if (select.value) trigger.removeAttribute('aria-invalid')
      popup.replaceChildren()
      Array.from(select.options || []).forEach((option, index) => {
        const item = document.createElement('button')
        item.type = 'button'
        item.className = 'glass-select-option'
        item.setAttribute('role', 'option')
        item.setAttribute('aria-selected', option.selected ? 'true' : 'false')
        item.textContent = option.textContent
        item.disabled = option.disabled
        item.dataset.optionIndex = String(index)
        item.addEventListener('click', () => {
          if (option.disabled) return
          select.value = option.value
          select.dispatchEvent(new Event('input', { bubbles: true }))
          select.dispatchEvent(new Event('change', { bubbles: true }))
          refresh()
          close(true)
        })
        popup.appendChild(item)
      })
    }
    const open = () => {
      if (select.disabled || !select.options?.length) return
      closeActiveGlassControl()
      refresh()
      const rect = trigger.getBoundingClientRect()
      const viewportH = document.documentElement.clientHeight || window.innerHeight
      const viewportW = document.documentElement.clientWidth || window.innerWidth
      const edge = 8, gap = 6
      const spaceBelow = Math.max(0, viewportH - rect.bottom - edge - gap)
      const spaceAbove = Math.max(0, rect.top - edge - gap)
      const desired = Math.min(280, Math.max(72, select.options.length * 38 + 12))
      const placeAbove = spaceBelow < Math.min(desired, 150) && spaceAbove > spaceBelow
      const available = Math.max(72, placeAbove ? spaceAbove : spaceBelow)
      const popupHeight = Math.min(desired, available)
      popup.style.width = `${Math.min(rect.width, viewportW - edge * 2)}px`
      popup.style.maxHeight = `${popupHeight}px`
      if (popupPosition === 'absolute') {
        const hostRect = popupHost.getBoundingClientRect()
        const left = rect.left - hostRect.left - popupHost.clientLeft + popupHost.scrollLeft
        const top = placeAbove
          ? rect.top - hostRect.top - popupHost.clientTop + popupHost.scrollTop - popupHeight - gap
          : rect.bottom - hostRect.top - popupHost.clientTop + popupHost.scrollTop + gap
        popup.style.left = `${Math.max(0, left)}px`
        popup.style.top = `${Math.max(0, top)}px`
        popup.style.bottom = 'auto'
      } else {
        popup.style.left = `${Math.max(edge, Math.min(rect.left, viewportW - rect.width - edge))}px`
        popup.style.top = placeAbove ? 'auto' : `${Math.max(edge, Math.min(viewportH - edge - 72, rect.bottom + gap))}px`
        popup.style.bottom = placeAbove ? `${Math.max(edge, viewportH - rect.top + gap)}px` : 'auto'
      }
      popup.hidden = false
      if (useTopLayerPopover) popup.showPopover()
      else if (popupHost.tagName === 'DIALOG') popupHost.classList.add('glass-select-open')
      isOpen = true
      activeGlassControl = { wrapper, popup, trigger, close }
      trigger.setAttribute('aria-expanded', 'true')
      const selected = popup.querySelector('[aria-selected="true"]')
      ;(selected || popup.querySelector('.glass-select-option:not(:disabled)'))?.focus()
    }

    select.addEventListener('invalid', event => {
      event.preventDefault()
      trigger.setAttribute('aria-invalid', 'true')
      trigger.focus()
      open()
    })
    trigger.addEventListener('click', event => {
      event.preventDefault()
      event.stopPropagation()
      if (isOpen) close()
      else open()
    })
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        if (!isOpen) open()
      }
    })
    popup.addEventListener('keydown', event => {
      const options = [...popup.querySelectorAll('.glass-select-option:not(:disabled)')]
      const current = options.indexOf(document.activeElement)
      if (event.key === 'Escape') { event.preventDefault(); close(true); return }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const direction = event.key === 'ArrowDown' ? 1 : -1
        options[(current + direction + options.length) % options.length]?.focus()
      }
      if (event.key === 'Home') { event.preventDefault(); options[0]?.focus() }
      if (event.key === 'End') { event.preventDefault(); options.at(-1)?.focus() }
    })
    select.addEventListener('change', refresh)
    select._glassRefresh = refresh
    refresh()
  })
}
