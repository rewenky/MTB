import test from 'node:test'
import assert from 'node:assert/strict'
import { appendBuildHistory, compareBuildVersions, createBuildVersion, getBuildVersion, initializeBuildHistory, initializeBuildHistories, restoreBuildVersion } from './build-history.js'

const base = { id:'b1', name:'Floater', notes:'', date:100, updatedAt:100, data:{ selFrame:{ id:'f1', brand:'A', model:'Frame', weight:1500, price:1000 } }, wheelSetup:{ front:{ system:'Камера' } } }

test('legacy build receives one initial immutable version', () => {
  const history = initializeBuildHistory(base, 100)
  assert.equal(history.length, 1)
  assert.equal(history[0].version, 1)
  assert.equal(history[0].reason, 'Исходная версия')
  assert.equal(history[0].data.selFrame.model, 'Frame')
})

test('saving an unchanged build does not create duplicate history', () => {
  const history = initializeBuildHistory(base, 100)
  const result = appendBuildHistory({ ...base, history }, { ...base, updatedAt:200 }, 200)
  assert.equal(result.changed, false)
  assert.equal(result.history.length, 1)
})

test('changed component creates a new version without mutating previous snapshot', () => {
  const history = initializeBuildHistory(base, 100)
  const next = { ...base, data:{ ...base.data, selFrame:{ ...base.data.selFrame, model:'Frame Pro', weight:1400 } } }
  const result = appendBuildHistory({ ...base, history }, next, 200)
  assert.equal(result.changed, true)
  assert.equal(result.history.length, 2)
  assert.equal(result.history[0].data.selFrame.model, 'Frame')
  assert.equal(result.history[1].data.selFrame.model, 'Frame Pro')
})

test('service flags do not create a false history version', () => {
  const history = initializeBuildHistory(base, 100)
  const next = { ...base, data:{ selFrame:{ ...base.data.selFrame, isSaved:true, inWorkspace:true } } }
  assert.equal(appendBuildHistory({ ...base, history }, next, 200).changed, false)
})

test('version comparison reports add, remove, replace and modified properties', () => {
  const before = createBuildVersion({ data:{ a:{ id:'1', model:'Old', weight:100 }, b:{ id:'2', model:'Keep' }, c:{ id:'3', model:'Gone' } } }, 1, 1)
  const after = createBuildVersion({ data:{ a:{ id:'1', model:'New', weight:90 }, b:{ id:'4', model:'Other' }, d:{ id:'5', model:'Added' } } }, 2, 2)
  const diff = compareBuildVersions(before, after)
  assert.deepEqual(Object.fromEntries(diff.rows.map(row => [row.slot,row.kind])), { a:'modified', b:'replaced', c:'removed', d:'added' })
  assert.ok(diff.rows.find(row => row.slot === 'a').changedFields.includes('model'))
})

test('restoring a historical version copies its data and leaves history outside the snapshot', () => {
  const history = initializeBuildHistory(base, 100)
  const restored = restoreBuildVersion({ ...base, history }, history[0], 300)
  assert.equal(restored.updatedAt, 300)
  assert.equal(restored.data.selFrame.model, 'Frame')
  assert.equal(restored.history, history)
  assert.equal(getBuildVersion({ history }, history[0].id).version, 1)
})

test('history is capped at forty entries and version numbers remain monotonic', () => {
  let build = { ...base, history: initializeBuildHistory(base, 100) }
  for (let i=1;i<=45;i++) {
    const next = { ...build, data:{ selFrame:{ id:'f1', model:`Frame ${i}`, weight:1000 } } }
    const result = appendBuildHistory(build, next, 100+i)
    build = { ...next, history:result.history }
  }
  assert.equal(build.history.length, 40)
  assert.equal(build.history.at(-1).version, 46)
})


test('initializes legacy projects once and leaves existing history untouched', () => {
  const legacy = { ...base }
  const existing = { ...base, id:'b2', history: initializeBuildHistory(base, 100) }
  const first = initializeBuildHistories([legacy, existing])
  assert.equal(first.changed, true)
  assert.equal(first.builds[0].history.length, 1)
  const second = initializeBuildHistories(first.builds)
  assert.equal(second.changed, false)
})

test('malformed local history is normalized to a safe initial version', () => {
  const damaged = { ...base, history:[null, { version:'bad', data:[] }] }
  const result = initializeBuildHistories([damaged])
  assert.equal(result.changed, true)
  assert.equal(result.builds[0].history.length, 1)
  assert.equal(result.builds[0].history[0].reason, 'Исходная версия')
})
