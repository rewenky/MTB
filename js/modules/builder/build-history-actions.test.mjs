import test from 'node:test'
import assert from 'node:assert/strict'
import { createBuildHistoryActions } from './build-history-actions.js'
import { initializeBuildHistory, appendBuildHistory } from '../../builder/build-history.js'

function fixture() {
  const original = { id:'b1', name:'Test bike', notes:'', date:10, updatedAt:10, data:{ selFrame:{ id:'f1', type:'frame', brand:'A', model:'Old', weight:1000 } }, history:[] }
  original.history = initializeBuildHistory(original, 10)
  const current = { ...original, data:{ selFrame:{ id:'f2', type:'frame', brand:'A', model:'New', weight:900 } }, updatedAt:20 }
  current.history = appendBuildHistory(original, current, 20, 'Обновление').history
  const builds = [current]
  const target = { innerHTML:'', scrollIntoView() { this.scrolled = true } }
  const state = { saved:false, activeId:null, opened:null, confirmed:true }
  const actions = createBuildHistoryActions({
    getBuilds: () => builds,
    saveBuilds: async () => { state.saved = true },
    documentRef: { getElementById: id => id === 'buildHistoryComparison' ? target : null },
    confirmRef: () => state.confirmed,
    summarizeBuild: build => ({ componentCount:Object.keys(build.data).length, weightGrams:Object.values(build.data).reduce((sum,item)=>sum+Number(item.weight||0),0), priceRub:null }),
    getEffectiveEcosystem: () => null,
    setActiveBuildId: id => { state.activeId = id },
    openBuildDetails: id => { state.opened = id }
  })
  return { builds, target, state, actions }
}

test('compare action renders the selected version against the latest', () => {
  const { builds, target, actions } = fixture()
  actions.compare('b1', builds[0].history[0].id)
  assert.match(target.innerHTML, /Сравнение/)
  assert.equal(target.scrolled, true)
})

test('restore action appends a new version and keeps the current version in history', async () => {
  const { builds, state, actions } = fixture()
  const beforeCount = builds[0].history.length
  await actions.restore('b1', builds[0].history[0].id)
  assert.equal(builds[0].data.selFrame.model, 'Old')
  assert.equal(builds[0].history.length, beforeCount + 1)
  assert.match(builds[0].history.at(-1).reason, /Восстановление версии/)
  assert.equal(state.saved, true)
  assert.equal(state.activeId, 'b1')
  assert.equal(state.opened, 'b1')
})

test('restore action does nothing when the user cancels', async () => {
  const { builds, state, actions } = fixture()
  state.confirmed = false
  const before = builds[0].history.length
  await actions.restore('b1', builds[0].history[0].id)
  assert.equal(builds[0].history.length, before)
  assert.equal(state.saved, false)
})
