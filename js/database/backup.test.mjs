import test from 'node:test'
import assert from 'node:assert/strict'
import { createBackupService, getPhotoArchiveName, parsePhotoArchiveEntry, validateBackupManifest } from './backup.js'

function memoryAdapter(initial = {}) {
  const data = new Map(Object.entries(initial))
  return { data, async get(key) { return data.get(key) }, async keys() { return [...data.keys()] } }
}
const fields = { tire: [{ key: 'tubeless', options: ['Да', 'Нет'] }] }
const normalizeWheelSetup = value => value || { front: { system: 'Не указано' }, rear: { system: 'Не указано' } }

test('backup payload is versioned and normalizes component records', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  const payload = service.createPayload([{ id: 't1', type: 'tire', tubeless: 'Да' }], [], [])
  assert.equal(payload.backupVersion, 2)
  assert.equal(payload.schemaVersion, 2)
  assert.equal(payload.items[0].fieldStates.tubeless, 'yes')
})

test('backup validation accepts supported v1 and normalizes to v2', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  const data = service.validateBackupData({ version: 1, items: [{ id: 't1', type: 'tire', tubeless: 'Нет' }] })
  assert.equal(data.backupVersion, 2)
  assert.equal(data.items[0].fieldStates.tubeless, 'no')
  assert.deepEqual(data.builds, [])
})

test('backup validation rejects duplicate ids and invalid build slots', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  assert.throws(() => service.validateBackupData({ items: [
    { id: 't1', type: 'tire' }, { id: 't1', type: 'tire' }
  ] }), /Некорректная деталь/)
  assert.throws(() => service.validateBackupData({ items: [], builds: [{ id: 'b1', data: { unknownSlot: { id: 't1', type: 'tire' } } }] }), /сохранённой сборке/)
})

test('backup photo collection returns existing photo blobs only', async () => {
  const blob = new Blob(['image'], { type: 'image/jpeg' })
  const adapter = memoryAdapter({ photo_pic1: blob, item_t1: { id: 't1' }, photo_missing: null })
  const service = createBackupService(adapter, fields, normalizeWheelSetup)
  const photos = await service.collectPhotos()
  assert.equal(photos.length, 1)
  assert.equal(photos[0].key, 'photo_pic1')
  assert.equal(photos[0].blob.size, blob.size)
})


test('photo backup keeps supported original image formats', () => {
  assert.equal(getPhotoArchiveName('photo_jpg1', new Blob(['x'], { type: 'image/jpeg' })), 'photo_jpg1.jpg')
  assert.equal(getPhotoArchiveName('photo_png1', new Blob(['x'], { type: 'image/png' })), 'photo_png1.png')
  assert.equal(getPhotoArchiveName('photo_webp1', new Blob(['x'], { type: 'image/webp' })), 'photo_webp1.webp')
})

test('photo restore preserves the database key and restores MIME from extension', () => {
  const png = parsePhotoArchiveEntry('photo_pic1.png', new Blob(['png']))
  assert.equal(png.key, 'photo_pic1')
  assert.equal(png.blob.type, 'image/png')
  const legacy = parsePhotoArchiveEntry('photo_old1.jpg', new Blob(['jpg']))
  assert.equal(legacy.key, 'photo_old1')
  assert.equal(legacy.blob.type, 'image/jpeg')
})

test('photo restore rejects nested paths, traversal and unknown file types', () => {
  const blob = new Blob(['x'])
  assert.equal(parsePhotoArchiveEntry('../photo_x.png', blob), null)
  assert.equal(parsePhotoArchiveEntry('nested/photo_x.png', blob), null)
  assert.equal(parsePhotoArchiveEntry('photo_x.svg', blob), null)
  assert.throws(() => getPhotoArchiveName('photo_bad/name', blob), /Некорректный ключ/)
})


test('backup manifest validates every exported record count', () => {
  const data = { items: [{ id: 'a' }], builds: [], groupsets: [{ id: 'g' }] }
  const photos = [{ key: 'photo_a', blob: new Blob(['x']) }]
  assert.equal(validateBackupManifest({ format: 'MTB Library full backup', formatVersion: 1, counts: { items: 1, builds: 0, groupsets: 1, photos: 1 } }, data, photos), true)
  assert.throws(() => validateBackupManifest({ format: 'MTB Library full backup', formatVersion: 1, counts: { items: 1, builds: 0, groupsets: 1, photos: 0 } }, data, photos), /количество «photos» не совпадает/)
  assert.throws(() => validateBackupManifest({}, data, photos), /манифест/)
})

test('backup validation rejects malformed optional collections instead of silently dropping them', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  assert.throws(() => service.validateBackupData({ items: [], builds: {} }), /список сборок/)
  assert.throws(() => service.validateBackupData({ items: [], groupsets: {} }), /список групсетов/)
})


test('backup validation preserves and normalizes valid build history snapshots', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  const payload = service.validateBackupData({ items: [], builds: [{
    id: 'b1', data: {}, history: [{ id: 'v1', version: 1, savedAt: 10, reason: 'Создание', name: 'Build', notes: '', data: { selFrame: { id: 'f1', type: 'tire', tubeless: 'Да' } } }]
  }] })
  assert.equal(payload.builds[0].history[0].version, 1)
  assert.equal(payload.builds[0].history[0].data.selFrame.fieldStates.tubeless, 'yes')
})

test('backup validation rejects malformed or oversized build history', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  assert.throws(() => service.validateBackupData({ items: [], builds: [{ id:'b1', data:{}, history:{} }] }), /история версий/)
  assert.throws(() => service.validateBackupData({ items: [], builds: [{ id:'b1', data:{}, history:[{ version:0, savedAt:10, data:{} }] }] }), /истории сборки/)
  assert.throws(() => service.validateBackupData({ items: [], builds: [{ id:'b1', data:{}, history:Array.from({length:41}, (_,i)=>({ version:i+1, savedAt:i+1, data:{} })) }] }), /история версий/)
})

test('4.0 backup carries the service store and old backups without it still validate', () => {
  const service = createBackupService(memoryAdapter(), fields, normalizeWheelSetup)
  const store = { version: 1, km: { b1: 120 }, entries: [], plans: [] }
  const payload = service.createPayload([], [], [], store)
  assert.deepEqual(payload.service, store)
  assert.deepEqual(service.validateBackupData(JSON.parse(JSON.stringify(payload))).service, store)
  assert.equal(service.validateBackupData({ version: 2, items: [] }).service, null)
  assert.equal(service.validateBackupData({ version: 2, items: [], service: [1] }).service, null)
})
