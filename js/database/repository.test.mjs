import test from 'node:test'
import assert from 'node:assert/strict'
import { createRepository } from './repository.js'

function memoryAdapter() {
  const data = new Map()
  return {
    data,
    async get(key) { return data.get(key) },
    async set(key, value) { data.set(key, value) },
    async del(key) { data.delete(key) },
    async keys() { return [...data.keys()] }
  }
}

const fields = {
  tire: [{ key: 'tubeless', options: ['Да', 'Нет'] }]
}

test('repository сохраняет прежний формат ключей и нормализует детали', async () => {
  const adapter = memoryAdapter()
  const repo = createRepository(adapter, fields)
  const saved = await repo.saveItem({ id: 'tire_1', type: 'tire', tubeless: 'Да' })
  assert.equal(adapter.data.has('item_tire_1'), true)
  assert.equal(saved.schemaVersion, 2)
  assert.equal(saved.fieldStates.tubeless, 'yes')
})

test('repository читает и удаляет детали, не затрагивая другие ключи', async () => {
  const adapter = memoryAdapter()
  const repo = createRepository(adapter, fields)
  await repo.set('photo_keep', { marker: true })
  await repo.saveItem({ id: 'one', type: 'tire' })
  await repo.saveItem({ id: 'two', type: 'tire' })
  assert.deepEqual((await repo.listItems()).map(item => item.id).sort(), ['one', 'two'])
  assert.equal((await repo.getItem('one')).id, 'one')
  await repo.deleteItem('one')
  assert.equal(await repo.getItem('one'), undefined)
  assert.equal((await repo.get('photo_keep')).marker, true)
})

test('repository сохраняет сборки, группсеты и фотографии под прежними ключами', async () => {
  const adapter = memoryAdapter()
  const repo = createRepository(adapter, fields)
  const builds = [{ id: 'build_1' }]
  const groupsets = [{ id: 'group_1' }]
  const photo = new Blob(['photo'], { type: 'image/jpeg' })
  await repo.saveBuilds(builds)
  await repo.saveGroupsets(groupsets)
  await repo.savePhoto('photo_1', photo)
  assert.deepEqual(await repo.getBuilds(), builds)
  assert.deepEqual(await repo.getGroupsets(), groupsets)
  assert.equal((await repo.getPhoto('photo_1')).size, photo.size)
  assert.deepEqual([...adapter.data.keys()].sort(), ['mbtb_builds', 'mbtb_groupsets', 'photo_photo_1'])
})

test('repository проверяет входные данные', async () => {
  const repo = createRepository(memoryAdapter(), fields)
  await assert.rejects(() => repo.saveItem({ type: 'tire' }), /id/)
  await assert.rejects(() => repo.saveBuilds({}), /массивом/)
  await assert.rejects(() => repo.saveGroupsets(null), /массивом/)
})
