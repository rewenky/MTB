import test from 'node:test'
import assert from 'node:assert/strict'
import { createMigrationService } from './migrations.js'

function memoryAdapter(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    async get(key) { return data.get(key) },
    async set(key, value) { data.set(key, value) },
    async keys() { return [...data.keys()] }
  }
}

const fields = { tire: [{ key: 'tubeless', options: ['Да', 'Нет'] }] }
const normalizeWheelSetup = value => value || { front: { system: 'Не указано' }, rear: { system: 'Не указано' } }

test('legacy migration copies old items, builds and groupsets, then marks completion', async () => {
  const adapter = memoryAdapter({
    mbtb_items: [{ id: 't1', type: 'tire', tubeless: 'Да', weight: 0 }],
    mbtb_builds: [{ id: 'b1', data: {} }],
    mbtb_groupsets: [{ id: 'g1' }]
  })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  const result = await service.migrateLegacyV1()
  assert.deepEqual(result, { migrated: true, items: 1, builds: 1, groupsets: 1 })
  assert.equal((await adapter.get('item_t1')).tubeless, 'Да')
  assert.equal((await adapter.get('item_t1')).photoId, null)
  assert.equal(await adapter.get('mbtb_migrated_v1'), true)
})

test('legacy migration is idempotent', async () => {
  const adapter = memoryAdapter({ mbtb_items: [{ id: 't1', type: 'tire' }], mbtb_migrated_v1: true })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  const result = await service.migrateLegacyV1()
  assert.equal(result.migrated, false)
  assert.equal(await adapter.get('item_t1'), undefined)
})

test('schema migration upgrades records, build snapshots and current builder data', async () => {
  const adapter = memoryAdapter({
    'item_t1': { id: 't1', type: 'tire', tubeless: 'Да' },
    mbtb_builds: [{ id: 'b1', data: { selFTire: { id: 't2', type: 'tire', tubeless: 'Нет' } } }],
    mbtb_current_build_items: [{ id: 't3', type: 'tire', tubeless: 'Да' }],
    mbtb_current_build: { selFTire: 't3' },
    mbtb_schema_version: 1
  })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  const result = await service.migrateSchema()
  assert.deepEqual(result, { migrated: true, from: 1, to: 2 })
  assert.equal((await adapter.get('item_t1')).fieldStates.tubeless, 'yes')
  assert.equal((await adapter.get('mbtb_builds'))[0].data.selFTire.fieldStates.tubeless, 'no')
  assert.equal((await adapter.get('mbtb_current_build_items'))[0].schemaVersion, 2)
  assert.equal(await adapter.get('mbtb_schema_version'), 2)
})

test('schema migration does nothing when already current', async () => {
  const adapter = memoryAdapter({ mbtb_schema_version: 2 })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  assert.deepEqual(await service.migrateSchema(), { migrated: false, from: 2, to: 2 })
})

test('newer schema versions are rejected without changing the database', async () => {
  const adapter = memoryAdapter({ mbtb_schema_version: 3, 'item_t1': { id: 't1' } })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  await assert.rejects(() => service.migrateSchema(), /более новой версией приложения/)
  assert.deepEqual(await adapter.get('item_t1'), { id: 't1' })
  assert.equal(await adapter.get('mbtb_schema_version'), 3)
})

test('invalid legacy records do not set the migration-complete flag', async () => {
  const adapter = memoryAdapter({ mbtb_items: [{ type: 'tire' }] })
  const service = createMigrationService(adapter, fields, normalizeWheelSetup)
  await assert.rejects(() => service.migrateLegacyV1(), /некорректная деталь/)
  assert.equal(await adapter.get('mbtb_migrated_v1'), undefined)
})
