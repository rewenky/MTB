import test from 'node:test'
import assert from 'node:assert/strict'
import { renderCurrentScreen } from './router.js'

function context(overrides = {}) {
  const calls = []
  const subTabsEl = { style: {}, innerHTML: '', querySelectorAll: () => [] }
  const ctx = {
    appState: { currentTab: 'dashboard', libraryCategory: null, currentSubTab: 'hub', currentLibrarySubTab: 'crankset' },
    subTabsEl, main: {}, groupParts: ['crankset'], wheelParts: ['hub'], cockpitParts: ['handlebar'],
    typeNames: { crankset: 'Система' }, fields: { frame: true },
    renderLibraryList: () => calls.push('library'), renderDashboard: () => calls.push('dashboard'),
    renderWorkspaceCategories: () => calls.push('components'), renderHelpPage: () => calls.push('help'),
    renderSubTabs: () => calls.push('subtabs'), renderGroupsetTab: () => calls.push('groupset'),
    renderListInto: () => calls.push('list'), renderCompat: () => calls.push('compat'),
    renderWorkspaceCategory: () => calls.push('workspace-category'), render: () => calls.push('rerender'),
    ...overrides
  }
  return { ctx, calls }
}

test('routes dashboard to home renderer', () => {
  const { ctx, calls } = context()
  assert.equal(renderCurrentScreen(ctx), 'home')
  assert.deepEqual(calls, ['dashboard'])
})

test('routes library category to library renderer', () => {
  const { ctx, calls } = context({ appState: { currentTab: 'dashboard', libraryCategory: 'root' } })
  assert.equal(renderCurrentScreen(ctx), 'library')
  assert.deepEqual(calls, ['library'])
})

test('routes compatibility screen to builder renderer', () => {
  const { ctx, calls } = context({ appState: { currentTab: 'compat', libraryCategory: null } })
  assert.equal(renderCurrentScreen(ctx), 'builder')
  assert.deepEqual(calls, ['compat'])
})

test('falls back to ordinary catalog renderer', () => {
  const { ctx, calls } = context({ appState: { currentTab: 'fork', libraryCategory: null } })
  assert.equal(renderCurrentScreen(ctx), 'catalog')
  assert.deepEqual(calls, ['list'])
})
