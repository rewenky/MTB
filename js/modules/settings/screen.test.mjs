import test from 'node:test'
import assert from 'node:assert/strict'
import { renderSettingsPage } from './screen.js'

function makeHarness() {
  const handlers = new Map()
  const elements = new Map()
  const element = (id, value = '') => {
    if (!elements.has(id)) elements.set(id, { id, value, textContent: '', checked: false, addEventListener(type, fn) { handlers.set(`${id}:${type}`, fn) } })
    return elements.get(id)
  }
  const selects = [element('quick-0', 'builder'), element('quick-1', 'photos'), element('quick-2', 'tools')]
  const checks = [element('card-builder'), element('card-photos')]
  checks[0].value = 'builder'; checks[0].checked = true
  checks[1].value = 'photos'; checks[1].checked = false
  const documentRef = {
    documentElement: { style: { setProperty() {} } },
    getElementById: id => element(id),
    querySelectorAll(selector) {
      if (selector === '.quick-action-select') return selects
      if (selector === '.mobile-home-card-check') return checks
      if (selector === '.mobile-home-card-check:checked') return checks.filter(x => x.checked)
      return []
    }
  }
  const values = new Map()
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) }
  const main = { innerHTML: '' }
  return { handlers, elements, selects, checks, documentRef, storage, main, values }
}

const QUICK_ACTIONS = { builder: { title: 'Сборщик' }, photos: { title: 'Фото' }, tools: { title: 'Инструменты' } }
const HOME_CARDS = [{ id: 'builder', title: 'Сборщик' }, { id: 'photos', title: 'Фото' }]

test('settings screen renders controls and binds export action', () => {
  const h = makeHarness(); let exported = 0
  renderSettingsPage({ main: h.main, QUICK_ACTIONS, HOME_CARDS, getQuickActions: () => ['builder','photos','tools'], getMobileHomeCards: () => ['builder'], onOpenExport: () => exported++, documentRef: h.documentRef, storage: h.storage })
  assert.match(h.main.innerHTML, /Настройки приложения/)
  h.handlers.get('openSettingsExport:click')()
  assert.equal(exported, 1)
})

test('settings persist appearance and unique quick actions', () => {
  const h = makeHarness()
  renderSettingsPage({ main: h.main, QUICK_ACTIONS, HOME_CARDS, getQuickActions: () => ['builder','photos','tools'], getMobileHomeCards: () => ['builder'], onOpenExport() {}, documentRef: h.documentRef, storage: h.storage })
  h.elements.get('glassBlurRange').value = '30'
  h.elements.get('glassGlowRange').value = '50'
  h.handlers.get('glassBlurRange:input')()
  assert.equal(h.values.get('mtb_glass_blur'), '30')
  assert.equal(h.values.get('mtb_glass_glow'), '50')
  h.selects[0].value = 'builder'; h.selects[1].value = 'builder'; h.selects[2].value = 'tools'
  h.handlers.get('saveQuickActions:click')()
  assert.match(h.elements.get('quickActionStatus').textContent, /три разных/)
  h.selects[1].value = 'photos'
  h.handlers.get('saveQuickActions:click')()
  assert.equal(h.values.get('mtb_quick_actions'), JSON.stringify(['builder','photos','tools']))
})
