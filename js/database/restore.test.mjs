import test from 'node:test'
import assert from 'node:assert/strict'
import { createRestoreService } from './restore.js'

function fixture(initial = {}) {
  const data = new Map(Object.entries(initial))
  const adapter = {
    get: async key => data.get(key),
    set: async (key, value) => data.set(key, value),
    del: async key => data.delete(key),
    keys: async () => [...data.keys()]
  }
  return { data, service: createRestoreService(adapter) }
}

test('replace commits new values and leaves unrelated keys untouched', async () => {
  const { data, service } = fixture({ item_old: { id: 'old' }, photo_old: 'blob', settings: 'keep' })
  await service.replace({
    matches: key => key.startsWith('item_') || key.startsWith('photo_'),
    apply: async ({ set }) => { await set('item_new', { id: 'new' }); await set('photo_new', 'new-photo') },
    verify: async ({ get }) => assert.equal((await get('item_new')).id, 'new')
  })
  assert.deepEqual([...data.keys()].sort(), ['item_new', 'photo_new', 'settings'])
})

test('failed verification removes partial data and restores exact previous values', async () => {
  const old = { id: 'old', nested: { value: 7 } }
  const { data, service } = fixture({ item_old: old, photo_old: 'old-photo', settings: 'keep' })
  await assert.rejects(service.replace({
    matches: key => key.startsWith('item_') || key.startsWith('photo_'),
    apply: async ({ set }) => { await set('item_partial', { id: 'partial' }); await set('photo_partial', 'partial') },
    verify: async () => { throw new Error('simulated verification failure') }
  }), /simulated verification failure/)
  assert.deepEqual([...data.keys()].sort(), ['item_old', 'photo_old', 'settings'])
  assert.deepEqual(data.get('item_old'), old)
  assert.equal(data.get('photo_old'), 'old-photo')
})

test('snapshot failure happens before mutation', async () => {
  const data = new Map([['item_old', 'safe']])
  const service = createRestoreService({
    get: async () => { throw new Error('snapshot read failed') },
    set: async (k, v) => data.set(k, v), del: async k => data.delete(k), keys: async () => [...data.keys()]
  })
  await assert.rejects(service.replace({ matches: k => k.startsWith('item_'), apply: async () => {} }), /snapshot read failed/)
  assert.equal(data.get('item_old'), 'safe')
})


test('write failure rolls back partially written replacement data', async () => {
  const data = new Map([['item_old', { id: 'old' }], ['settings', 'keep']])
  let failOnce = true
  const service = createRestoreService({
    get: async key => data.get(key),
    set: async (key, value) => {
      if (key === 'item_new' && failOnce) { failOnce = false; throw new Error('simulated write failure') }
      data.set(key, value)
    },
    del: async key => data.delete(key),
    keys: async () => [...data.keys()]
  })
  await assert.rejects(service.replace({
    matches: key => key.startsWith('item_'),
    apply: async ({ set }) => { await set('item_partial', 'partial'); await set('item_new', 'new') }
  }), /simulated write failure/)
  assert.deepEqual([...data.keys()].sort(), ['item_old', 'settings'])
  assert.deepEqual(data.get('item_old'), { id: 'old' })
})
