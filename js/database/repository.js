// Единая точка доступа к данным MTB Library.
// Формат базы keyval-store/keyval и существующие ключи намеренно не меняются.
import * as idb from '../storage/idb-keyval.js'
import { migrateRecordToV2 } from './schema.js'
import { FIELDS } from '../data/catalog.js'

const ITEM_PREFIX = 'item_'
const PHOTO_PREFIX = 'photo_'

export function createRepository(adapter, fieldsByType = {}) {
  if (!adapter || !['get', 'set', 'del', 'keys'].every(name => typeof adapter[name] === 'function')) {
    throw new TypeError('Repository требует адаптер с методами get, set, del и keys')
  }

  const get = key => adapter.get(key)
  const set = (key, value) => adapter.set(key, value)
  const del = key => adapter.del(key)
  const keys = () => adapter.keys()

  async function getItem(id) {
    if (!id) return undefined
    return get(`${ITEM_PREFIX}${id}`)
  }

  async function saveItem(item) {
    if (!item || typeof item !== 'object' || !item.id) throw new TypeError('Для сохранения детали нужен объект с id')
    const normalized = migrateRecordToV2(item, fieldsByType)
    await set(`${ITEM_PREFIX}${item.id}`, normalized)
    const saved = await get(`${ITEM_PREFIX}${item.id}`)
    if (!saved || saved.id !== item.id) throw new Error(`Не удалось проверить сохранение детали ${item.id}`)
    return saved
  }

  async function deleteItem(id) {
    if (!id) return
    await del(`${ITEM_PREFIX}${id}`)
  }

  async function listItems() {
    const allKeys = await keys()
    const itemKeys = allKeys.filter(key => typeof key === 'string' && key.startsWith(ITEM_PREFIX))
    const records = await Promise.all(itemKeys.map(key => get(key)))
    return records.filter(record => record && typeof record === 'object')
  }

  async function getBuilds() { return (await get('mbtb_builds')) || [] }
  async function saveBuilds(builds) {
    if (!Array.isArray(builds)) throw new TypeError('Сборки должны быть массивом')
    await set('mbtb_builds', builds)
    return getBuilds()
  }

  async function getGroupsets() { return (await get('mbtb_groupsets')) || [] }
  async function saveGroupsets(groupsets) {
    if (!Array.isArray(groupsets)) throw new TypeError('Групсеты должны быть массивом')
    await set('mbtb_groupsets', groupsets)
    return getGroupsets()
  }

  async function getPhoto(id) { return id ? get(`${PHOTO_PREFIX}${id}`) : undefined }
  async function savePhoto(id, blob) {
    if (!id || !blob) throw new TypeError('Для сохранения фотографии нужны id и файл')
    await set(`${PHOTO_PREFIX}${id}`, blob)
    return getPhoto(id)
  }
  async function deletePhoto(id) { if (id) await del(`${PHOTO_PREFIX}${id}`) }

  return Object.freeze({
    get, set, del, keys,
    getItem, saveItem, deleteItem, listItems,
    getBuilds, saveBuilds, getGroupsets, saveGroupsets,
    getPhoto, savePhoto, deletePhoto
  })
}

export const repository = createRepository(idb, FIELDS)
export const { get, set, del, keys, getItem, saveItem, deleteItem, listItems,
  getBuilds, saveBuilds, getGroupsets, saveGroupsets, getPhoto, savePhoto, deletePhoto } = repository
