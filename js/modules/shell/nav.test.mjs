import test from 'node:test'
import assert from 'node:assert/strict'
import { NAV_ITEMS, SUBNAV, getNavState, getOpenCall, openNavTarget, renderTabbar, renderSubnav } from './nav.js'

test('в навигации пять разделов в нужном порядке', () => {
  assert.deepEqual(NAV_ITEMS.map(item => item.id), ['garage', 'catalog', 'studio', 'service', 'tools'])
})

test('состояние приложения определяет раздел и пункт', () => {
  assert.deepEqual(getNavState({ currentTab: 'dashboard' }), { group: 'garage', sub: 'dashboard' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'builds' }), { group: 'garage', sub: 'builds' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'library', libraryCategory: 'root' }), { group: 'catalog', sub: 'library' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'library', libraryCategory: 'groupsets' }), { group: 'catalog', sub: 'groupsets' })
  assert.deepEqual(getNavState({ currentTab: 'photos' }), { group: 'catalog', sub: 'photos' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'overview' }), { group: 'studio', sub: 'overview' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'compatibility' }), { group: 'studio', sub: 'compatibility' })
  assert.deepEqual(getNavState({ currentTab: 'builder', builderSection: 'workspaceCategory' }), { group: 'studio', sub: 'workspace' })
  assert.deepEqual(getNavState({ currentTab: 'service' }), { group: 'service', sub: 'service' })
  for (const tab of ['tools', 'geometry', 'settings', 'help']) assert.deepEqual(getNavState({ currentTab: tab }), { group: 'tools', sub: tab })
})

test('каждый пункт подпанели умеет открываться', () => {
  const calls = []
  const target = new Proxy({}, { get: (_, name) => (...args) => calls.push([name, ...args]) })
  for (const entries of Object.values(SUBNAV)) for (const [id] of entries) openNavTarget(id, target)
  assert.equal(calls.length, Object.values(SUBNAV).flat().length)
  assert.deepEqual(getOpenCall('groupsets'), ['openBuilderGroupsets'])
})

test('нижняя панель сохраняет индикатор и отмечает активный раздел', () => {
  const html = renderTabbar('studio')
  assert.match(html, /mobile-nav-indicator/)
  assert.equal((html.match(/mobile-nav-btn/g) || []).length, 5)
  assert.match(html, /data-app-section="studio"[^>]*aria-current="page"/)
})

test('у раздела без подпунктов подпанель пустая', () => {
  assert.equal(renderSubnav('service', 'service'), '')
  assert.match(renderSubnav('tools', 'geometry'), /Geometry Lab/)
})
