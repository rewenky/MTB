import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackupPreview } from './backup-preview.js'

test('preview summarizes incoming and current data without modifying archive objects', () => {
  const data = { schemaVersion: 2, items: [{ id: 'a', photoId: 'p1' }], builds: [{ id: 'b', data: {} }], groupsets: [], backupVersion: 2 }
  const photos = [{ key: 'photo_p1', blob: new Blob(['photo']) }]
  const preview = createBackupPreview({ data, photos, current: { items: 4, builds: 1, groupsets: 2, photos: 3 } })
  assert.deepEqual(preview.incoming, { items: 1, builds: 1, groupsets: 0, photos: 1 })
  assert.deepEqual(preview.delta, { items: -3, builds: 0, groupsets: -2, photos: -2 })
  assert.equal(preview.totalPhotoBytes, 5)
  assert.deepEqual(data.items[0], { id: 'a', photoId: 'p1' })
})

test('preview reports missing photo references in details and saved builds', () => {
  const preview = createBackupPreview({
    data: { items: [{ id: 'a', brand: 'Brand', model: 'Part', photoId: 'lost' }], builds: [{ id: 'b', name: 'Bike', data: { selFork: { photoId: 'gone' } } }], groupsets: [] },
    photos: [], current: {}
  })
  assert.equal(preview.missingPhotoRefs.length, 2)
})

test('preview rejects unvalidated shapes', () => {
  assert.throws(() => createBackupPreview({ data: {}, photos: [], current: {} }), /проверенные данные/)
})


test('preview detects missing photos referenced only by historical build snapshots', () => {
  const preview = createBackupPreview({
    data: {
      items: [],
      builds: [{ id: 'b1', name: 'Floater', data: {}, history: [{ version: 3, data: { selFork: { id: 'f1', photoId: 'old_photo' } } }] }],
      groupsets: []
    },
    photos: [], current: {}
  })
  assert.equal(preview.missingPhotoRefs.length, 1)
  assert.match(preview.missingPhotoRefs[0], /История сборки Floater, версия 3, selFork/)
})
