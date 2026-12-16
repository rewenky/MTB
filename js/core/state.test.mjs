import test from 'node:test'
import assert from 'node:assert/strict'
import { createAppState } from './state.js'

test('app state provides stable defaults for navigation', () => {
  assert.deepEqual(createAppState(), {
    currentTab: 'dashboard',
    currentSubTab: 'crankset',
    libraryCategory: null,
    currentLibrarySubTab: 'crankset'
  })
})

test('app state accepts the previously active screen', () => {
  const state = createAppState({ currentTab: 'wheels', currentSubTab: 'hub', libraryCategory: 'root' })
  assert.equal(state.currentTab, 'wheels')
  assert.equal(state.currentSubTab, 'hub')
  assert.equal(state.libraryCategory, 'root')
})
