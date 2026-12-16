import test from 'node:test'
import assert from 'node:assert/strict'
import { auditLibrary } from './audit.js'

function adapter(entries) {
  const map = new Map(Object.entries(entries))
  return { async keys() { return [...map.keys()] }, async get(key) { return map.get(key) } }
}

test('audit reports a clean database and calculates photo bytes', async () => {
  const result = await auditLibrary({
    adapter: adapter({ item_a: { id: 'a', photoId: 'p1' }, photo_p1: new Blob(['photo'], { type: 'image/jpeg' }) }),
    items: [{ id: 'a', photoId: 'p1' }], builds: [], groupsets: []
  })
  assert.equal(result.ok, true)
  assert.deepEqual(result.counts, { items: 1, builds: 0, groupsets: 0, photos: 1 })
  assert.equal(result.storage.photoBytes, 5)
})

test('audit detects missing and orphan photos without mutating storage', async () => {
  const db = adapter({ item_a: { id: 'a', photoId: 'missing' }, photo_unused: new Blob(['x']) })
  const result = await auditLibrary({ adapter: db, items: [{ id: 'a', photoId: 'missing' }], builds: [], groupsets: [] })
  assert.equal(result.ok, false)
  assert.deepEqual(result.missingPhotos, ['photo_missing'])
  assert.deepEqual(result.orphanPhotos, ['photo_unused'])
  assert.equal((await db.keys()).length, 2)
})

test('audit detects malformed records, key mismatches and malformed photos', async () => {
  const result = await auditLibrary({
    adapter: adapter({ item_wrong: { id: 'right' }, item_bad: null, photo_bad: 'not-a-blob' }),
    items: [], builds: [{ id: 'broken', data: null }], groupsets: [{ id: 'broken', partIds: null }]
  })
  assert.equal(result.ok, false)
  assert.ok(result.issues.some(issue => issue.includes('Ключ не совпадает')))
  assert.ok(result.issues.some(issue => issue.includes('Некорректная запись детали')))
  assert.equal(result.invalidPhotos, 1)
})

test('audit rejects an invalid adapter', async () => {
  await assert.rejects(auditLibrary({ adapter: {} }), /адаптер/)
})


test('audit keeps historical build snapshot photos referenced', async () => {
  const result = await auditLibrary({
    adapter: adapter({ photo_old_history: new Blob(['history'], { type: 'image/jpeg' }) }),
    items: [],
    builds: [{ id: 'b1', data: {}, history: [{ version: 2, data: { selFork: { id: 'f1', photoId: 'old_history' } } }] }],
    groupsets: []
  })
  assert.equal(result.ok, true)
  assert.deepEqual(result.missingPhotos, [])
  assert.deepEqual(result.orphanPhotos, [])
})

test('audit reports a missing photo referenced only by an old build version', async () => {
  const result = await auditLibrary({
    adapter: adapter({}),
    items: [],
    builds: [{ id: 'b1', data: {}, history: [{ version: 1, data: { selFrame: { id: 'f1', photoId: 'missing_history' } } }] }],
    groupsets: []
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.missingPhotos, ['photo_missing_history'])
  assert.ok(result.issues.some(issue => issue.includes('Не найден файл фотографии: photo_missing_history')))
})
