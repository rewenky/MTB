import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppState } from './state.js'
import { createNavigationController } from './navigation.js'

function makeClassList() {
  const values = new Set()
  return {
    add(value) { values.add(value) },
    remove(value) { values.delete(value) },
    toggle(value, force) {
      const shouldAdd = force === undefined ? !values.has(value) : force
      if (shouldAdd) values.add(value)
      else values.delete(value)
      return shouldAdd
    },
    contains(value) { return values.has(value) }
  }
}

function makeDocument() {
  const tabs = ['dashboard', 'compat', 'help'].map(type => ({ dataset: { type }, classList: makeClassList() }))
  const menu = { open: false, close() { this.open = false } }
  const torque = { opened: false, focused: false, showModal() { this.opened = true }, querySelector() { return { focus: (options) => { this.focused = options?.preventScroll === true } } } }
  const exportDialog = { opened: false, showModal() { this.opened = true } }
  const scrollCalls = []
  return {
    tabs, menu, torque, exportDialog, scrollCalls,
    defaultView: { scrollTo(...args) { scrollCalls.push(args) } },
    getElementById(id) { return ({ menuDialog: menu, torqueDialog: torque, exportDialog })[id] },
    querySelectorAll(selector) { return selector === '.tab' || selector === '#mainTabs .tab' ? tabs : [] }
  }
}

test('navigation changes screen state and renders selected section', () => {
  const state = createAppState()
  const documentRef = makeDocument()
  let rendered = 0
  const nav = createNavigationController({ state, documentRef, render: () => rendered++, renderBuilds() {}, renderPhotoGallery() {} })
  nav.openMenuSection('help')
  assert.equal(state.currentTab, 'help')
  assert.equal(state.libraryCategory, null)
  assert.equal(documentRef.tabs[2].classList.contains('active'), true)
  assert.equal(rendered, 1)
  assert.deepEqual(documentRef.scrollCalls, [[0, 0]])
})

test('tab selection resets library context and sets default subtab', () => {
  const state = createAppState({ libraryCategory: 'root', currentSubTab: 'old' })
  const documentRef = makeDocument()
  let rendered = 0
  const nav = createNavigationController({ state, documentRef, render: () => rendered++, renderBuilds() {}, renderPhotoGallery() {} })
  nav.selectTab(documentRef.tabs[0])
  assert.equal(state.currentTab, 'dashboard')
  assert.equal(state.libraryCategory, null)
  assert.equal(rendered, 1)
})

test('tab selection resets document scroll to the top', () => {
  const state = createAppState()
  const documentRef = makeDocument()
  const nav = createNavigationController({ state, documentRef, render() {}, renderBuilds() {}, renderPhotoGallery() {} })
  nav.selectTab(documentRef.tabs[1])
  assert.deepEqual(documentRef.scrollCalls, [[0, 0]])
})


test('torque dialog opens without leaving the document scrolled down', () => {
  const state = createAppState()
  const documentRef = makeDocument()
  const nav = createNavigationController({ state, documentRef, render() {}, renderBuilds() {}, renderPhotoGallery() {} })
  nav.openMenuSection('torque')
  assert.equal(documentRef.torque.opened, true)
  assert.equal(documentRef.torque.focused, true)
  assert.deepEqual(documentRef.scrollCalls, [[0, 0], [0, 0]])
})
