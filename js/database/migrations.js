// Централизованные миграции локальной базы MTB Library.
// Сохраняет прежние имена ключей и порядок отметки завершения миграций.
import { SCHEMA_VERSION, migrateRecordToV2 } from './schema.js'

const ITEM_PREFIX = 'item_'

export function createMigrationService(adapter, fieldsByType = {}, normalizeWheelSetup = value => value) {
  if (!adapter || !['get', 'set', 'keys'].every(name => typeof adapter[name] === 'function')) {
    throw new TypeError('Migration service требует адаптер с методами get, set и keys')
  }

  const { get, set, keys } = adapter

  async function migrateLegacyV1() {
    if (await get('mbtb_migrated_v1')) return { migrated: false, items: 0, builds: 0, groupsets: 0 }

    const oldItems = (await get('mbtb_items')) || []
    const oldBuilds = (await get('mbtb_builds')) || []
    const oldGroupsets = (await get('mbtb_groupsets')) || []

    if (!Array.isArray(oldItems) || !Array.isArray(oldBuilds) || !Array.isArray(oldGroupsets)) {
      throw new Error('Старые данные имеют неподдерживаемый формат; миграция не завершена')
    }

    for (const item of oldItems) {
      if (!item || typeof item !== 'object' || !item.id) {
        throw new Error('В старой библиотеке найдена некорректная деталь; миграция не завершена')
      }
      await set(`${ITEM_PREFIX}${item.id}`, {
        ...item,
        weight: item.weight || '',
        price: item.price || '',
        photoId: item.photoId || null,
        createdAt: item.createdAt || Date.now()
      })
    }
    if (oldBuilds.length) await set('mbtb_builds', oldBuilds)
    if (oldGroupsets.length) await set('mbtb_groupsets', oldGroupsets)

    // Флаг ставится только после успешного переноса всех старых данных.
    await set('mbtb_migrated_v1', true)
    return { migrated: true, items: oldItems.length, builds: oldBuilds.length, groupsets: oldGroupsets.length }
  }

  async function migrateSchema() {
    const storedVersion = Number(await get('mbtb_schema_version') || 1)
    if (!Number.isFinite(storedVersion) || storedVersion < 1) {
      throw new Error(`Некорректная версия структуры данных: ${String(storedVersion)}`)
    }
    if (storedVersion > SCHEMA_VERSION) {
      throw new Error(`База данных создана более новой версией приложения (schema v${storedVersion}). Обнови приложение перед запуском.`)
    }
    if (storedVersion >= SCHEMA_VERSION) return { migrated: false, from: storedVersion, to: storedVersion }

    const allKeys = await keys()
    for (const key of allKeys.filter(key => typeof key === 'string' && key.startsWith(ITEM_PREFIX))) {
      const record = await get(key)
      if (record && typeof record === 'object') await set(key, migrateRecordToV2(record, fieldsByType))
    }

    const storedBuilds = (await get('mbtb_builds')) || []
    if (Array.isArray(storedBuilds)) {
      await set('mbtb_builds', storedBuilds.map(build => ({
        ...build,
        data: Object.fromEntries(Object.entries(build.data || {}).map(([slot, snapshot]) => [slot, migrateRecordToV2(snapshot, fieldsByType)])),
        wheelSetup: normalizeWheelSetup(build.wheelSetup)
      })))
    }

    const currentItems = (await get('mbtb_current_build_items')) || []
    if (Array.isArray(currentItems)) {
      await set('mbtb_current_build_items', currentItems.map(item => migrateRecordToV2(item, fieldsByType)))
    }

    const savedCurrentBuild = await get('mbtb_current_build')
    if (savedCurrentBuild && typeof savedCurrentBuild === 'object' && !Array.isArray(savedCurrentBuild)) {
      await set('mbtb_current_build', { ...savedCurrentBuild, wheelSetup: normalizeWheelSetup(savedCurrentBuild.wheelSetup) })
    }

    // Версия обновляется последней: при ошибке миграцию можно безопасно повторить.
    await set('mbtb_schema_version', SCHEMA_VERSION)
    return { migrated: true, from: storedVersion, to: SCHEMA_VERSION }
  }

  async function runMigrations() {
    const legacy = await migrateLegacyV1()
    const schema = await migrateSchema()
    return { legacy, schema }
  }

  return Object.freeze({ migrateLegacyV1, migrateSchema, runMigrations })
}
