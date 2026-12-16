import test from 'node:test'
import assert from 'node:assert/strict'
import { bindDashboardActions } from './actions.js'

function makeButton(action) {
  const listeners = {}
  return {
    dataset: { dashboardAction: action },
    addEventListener(type, handler) { listeners[type] = handler },
    click() { listeners.click?.() },
    listeners
  }
}

test('dashboard action buttons bind real click handlers for home cards and quick actions', () => {
  const buttons = ['builder', 'library', 'builds', 'photos', 'tools', 'backup', 'addComponent'].map(makeButton)
  const calls = []
  const handlers = Object.fromEntries(buttons.map(button => [button.dataset.dashboardAction, () => calls.push(button.dataset.dashboardAction)]))
  const count = bindDashboardActions({ querySelectorAll: selector => {
    assert.equal(selector, '[data-dashboard-action]')
    return buttons
  } }, handlers)
  assert.equal(count, buttons.length)
  buttons.forEach(button => button.click())
  assert.deepEqual(calls, ['builder', 'library', 'builds', 'photos', 'tools', 'backup', 'addComponent'])
})

test('unknown dashboard actions are left inert without throwing', () => {
  const button = makeButton('unknown')
  const count = bindDashboardActions({ querySelectorAll: () => [button] }, {})
  assert.equal(count, 0)
  assert.equal(button.listeners.click, undefined)
})
