import test from 'node:test'
import assert from 'node:assert/strict'
import { bindAppEvents } from './events.js'

function makeElement(dataset = {}) {
  const listeners = {}
  return {
    dataset, listeners, open: false,
    addEventListener(type, handler) { listeners[type] = handler },
    showModal() { this.open = true },
    close() { this.open = false }
  }
}

function makeDocument() {
  const menu = makeElement(); const closeButton = makeElement({ closeDialog: 'menuDialog' })
  const openButton = makeElement()
  const tab = makeElement({ type: 'dashboard' })
  const menuItem = makeElement({ menuSection: 'photos' })
  return {
    menu, closeButton, openButton, tab, menuItem,
    getElementById(id) { return ({ menuDialog: menu, openMenuBtn: openButton })[id] },
    querySelectorAll(selector) {
      return ({ '#mainTabs .tab': [tab], '[data-menu-section]': [menuItem], '[data-close-dialog]': [closeButton] })[selector] || []
    }
  }
}

test('menu button opens menu and menu item delegates section navigation', () => {
  const doc = makeDocument(); const calls = []
  bindAppEvents({ documentRef: doc, navigation: { selectTab() {}, openMenuSection(section) { calls.push(section) } } })
  doc.openButton.listeners.click()
  doc.menuItem.listeners.click()
  assert.equal(doc.menu.open, true)
  assert.deepEqual(calls, ['photos'])
})

test('menu items support Enter and Space keyboard activation', () => {
  const doc = makeDocument(); const calls = []; let prevented = 0
  bindAppEvents({ documentRef: doc, navigation: { selectTab() {}, openMenuSection(section) { calls.push(section) } } })
  doc.menuItem.listeners.keydown({ key: 'Enter', preventDefault() { prevented++ } })
  doc.menuItem.listeners.keydown({ key: ' ', preventDefault() { prevented++ } })
  doc.menuItem.listeners.keydown({ key: 'Escape', preventDefault() { prevented++ } })
  assert.deepEqual(calls, ['photos', 'photos'])
  assert.equal(prevented, 2)
})

test('menu close control closes its dialog', () => {
  const doc = makeDocument(); doc.menu.open = true
  bindAppEvents({ documentRef: doc, navigation: { selectTab() {}, openMenuSection() {} } })
  doc.closeButton.listeners.click()
  assert.equal(doc.menu.open, false)
})

test('delegated data-action handlers support dynamically rendered controls and event-specific dispatch', () => {
  const doc = makeDocument(); const listeners = {}; const calls = []
  const root = { contains: () => true }
  doc.documentElement = root
  doc.addEventListener = (type, handler) => { listeners[type] = handler }
  bindAppEvents({
    documentRef: doc,
    navigation: { selectTab() {}, openMenuSection() {} },
    actions: { 'do-thing': (element, event) => calls.push([element.dataset.value, event.type]) }
  })
  const trigger = { dataset: { action: 'do-thing', actionEvent: 'change', value: 'selected' } }
  trigger.closest = selector => selector === '[data-action]' ? trigger : null
  listeners.click({ target: trigger, type: 'click' })
  listeners.change({ target: trigger, type: 'change' })
  assert.deepEqual(calls, [['selected', 'change']])
})
