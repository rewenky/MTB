// Сервис подготовки и проверки резервных копий MTB Library.
// Чтение/запись базы остаётся совместимой с keyval-store/keyval.
import { SCHEMA_VERSION, migrateRecordToV2 } from './schema.js'

const ITEM_PREFIX = 'item_'
const PHOTO_PREFIX = 'photo_'
const PHOTO_TYPES = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
})
const PHOTO_MIMES = Object.freeze({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' })

export function getPhotoArchiveName(key, blob) {
  if (typeof key !== 'string' || !/^photo_[A-Za-z0-9_-]{1,64}$/.test(key)) throw new Error('Некорректный ключ фотографии в базе')
  if (!(blob instanceof Blob)) throw new Error(`Фотография ${key} повреждена или имеет неизвестный формат`)
  const extension = PHOTO_TYPES[blob.type] || 'jpg'
  return `${key}.${extension}`
}

export function validateBackupManifest(manifest, data, photos) {
  if (!manifest || typeof manifest !== 'object' || manifest.format !== 'MTB Library full backup' || manifest.formatVersion !== 1 || !manifest.counts) {
    throw new Error('Некорректный манифест резервной копии')
  }
  const expected = { items: data.items.length, builds: data.builds.length, groupsets: data.groupsets.length, photos: photos.length }
  for (const [name, actual] of Object.entries(expected)) {
    if (!Number.isSafeInteger(manifest.counts[name]) || manifest.counts[name] !== actual) {
      throw new Error(`Архив повреждён или неполон: количество «${name}» не совпадает`)
    }
  }
  return true
}

export function parsePhotoArchiveEntry(relativePath, blob) {
  if (typeof relativePath !== 'string' || relativePath.includes('/') || relativePath.includes('\\') || relativePath.startsWith('.')) return null
  const match = /^(photo_[A-Za-z0-9_-]{1,64})\.(jpe?g|png|webp)$/i.exec(relativePath)
  if (!match || !(blob instanceof Blob)) return null
  const extension = match[2].toLowerCase()
  const mime = PHOTO_MIMES[extension]
  return { key: match[1], blob: new Blob([blob], { type: mime }) }
}

const BUILD_SLOTS = new Set(['selFrame','selFork','selCrank','selBB','selCassette','selRDer','selShifter','selChain','selFBrake','selRBrake','selFHub','selRHub','selFRotor','selRRotor','selHandlebar','selStem','selGrips','selHeadset','selRearShock','selFRim','selRRim','selFTire','selRTire'])

export function createBackupService(adapter, fieldsByType = {}, normalizeWheelSetup = value => value) {
  if (!adapter || !['get', 'keys'].every(name => typeof adapter[name] === 'function')) {
    throw new TypeError('Backup service требует адаптер с методами get и keys')
  }
  const { get, keys } = adapter

  function validateBackupData(data) {
    const okId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value)
    if (!data || !Array.isArray(data.items)) throw new Error('В файле нет списка деталей')
    const backupVersion = Number(data.backupVersion ?? data.version ?? 1)
    const sourceSchemaVersion = Number(data.schemaVersion ?? 1)
    if (![1, 2].includes(backupVersion) || (data.version !== undefined && ![1, 2].includes(Number(data.version)))) throw new Error(`Неподдерживаемая версия резервной копии: ${String(data.version ?? backupVersion)}`)
    if (![1, 2].includes(sourceSchemaVersion) || sourceSchemaVersion > SCHEMA_VERSION) throw new Error(`Неподдерживаемая версия структуры данных: ${String(sourceSchemaVersion)}`)
    const itemIds = new Set()
    for (const item of data.items) {
      if (!item || !okId(item.id) || !fieldsByType[item.type] || itemIds.has(item.id)) throw new Error('Некорректная деталь в файле')
      if (item.photoId && !okId(item.photoId)) throw new Error('Некорректный id фото')
      itemIds.add(item.id)
    }
    if (data.builds !== undefined && !Array.isArray(data.builds)) throw new Error('Некорректный список сборок в файле')
    if (data.groupsets !== undefined && !Array.isArray(data.groupsets)) throw new Error('Некорректный список групсетов в файле')
    const builds = Array.isArray(data.builds) ? data.builds : []
    const groupsets = Array.isArray(data.groupsets) ? data.groupsets : []
    const buildIds = new Set()
    for (const build of builds) {
      if (!build || !okId(build.id) || buildIds.has(build.id) || !build.data || typeof build.data !== 'object' || Array.isArray(build.data)) throw new Error('Некорректная сборка в файле')
      buildIds.add(build.id)
      if (build.coverPhotoId && !okId(build.coverPhotoId)) throw new Error('Некорректный id обложки сборки')
      for (const [slot, snapshot] of Object.entries(build.data)) {
        if (!BUILD_SLOTS.has(slot) || !snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) || !okId(snapshot.id) || !fieldsByType[snapshot.type]) throw new Error('Некорректная деталь в сохранённой сборке')
        if (snapshot.photoId && !okId(snapshot.photoId)) throw new Error('Некорректный id фото в сборке')
      }
      if (build.history !== undefined) {
        if (!Array.isArray(build.history) || build.history.length > 40) throw new Error('Некорректная история версий сборки')
        const versionNumbers = new Set()
        for (const version of build.history) {
          if (!version || typeof version !== 'object' || typeof version.id !== 'string' || !version.id || version.id.length > 120 || !Number.isSafeInteger(version.version) || version.version < 1 || !Number.isFinite(version.savedAt) || !version.data || typeof version.data !== 'object' || Array.isArray(version.data) || versionNumbers.has(version.version)) throw new Error('Некорректная версия в истории сборки')
          versionNumbers.add(version.version)
          for (const [slot, snapshot] of Object.entries(version.data)) {
            if (!BUILD_SLOTS.has(slot) || !snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot) || !okId(snapshot.id) || !fieldsByType[snapshot.type]) throw new Error('Некорректная деталь в истории сборки')
            if (snapshot.photoId && !okId(snapshot.photoId)) throw new Error('Некорректный id фото в истории сборки')
          }
        }
      }
    }
    const groupsetIds = new Set()
    for (const group of groupsets) {
      if (!group || !okId(group.id) || groupsetIds.has(group.id) || !Array.isArray(group.partIds) || group.partIds.some(id => !okId(id))) throw new Error('Некорректный групсет в файле')
      groupsetIds.add(group.id)
    }
    const migratedItems = data.items.map(item => migrateRecordToV2(item, fieldsByType))
    const normalizedBuilds = builds.map(build => ({
      ...build,
      data: Object.fromEntries(Object.entries(build.data || {}).map(([slot, snapshot]) => [slot, migrateRecordToV2(snapshot, fieldsByType)])),
      history: Array.isArray(build.history) ? build.history.map(version => ({
        ...version,
        data: Object.fromEntries(Object.entries(version.data || {}).map(([slot, snapshot]) => [slot, migrateRecordToV2(snapshot, fieldsByType)])),
        wheelSetup: normalizeWheelSetup(version.wheelSetup)
      })) : build.history,
      wheelSetup: normalizeWheelSetup(build.wheelSetup)
    }))
    return { version: 2, backupVersion: 2, schemaVersion: SCHEMA_VERSION, items: migratedItems, builds: normalizedBuilds, groupsets, service: data.service && typeof data.service === 'object' && !Array.isArray(data.service) ? data.service : null }
  }

  function createPayload(items, builds, groupsets, service) {
    return {
      version: 2,
      backupVersion: 2,
      schemaVersion: SCHEMA_VERSION,
      items: (items || []).map(item => migrateRecordToV2(item, fieldsByType)),
      builds: Array.isArray(builds) ? builds : [],
      groupsets: Array.isArray(groupsets) ? groupsets : [],
      service: service && typeof service === 'object' ? service : null
    }
  }

  async function collectPhotos() {
    const allKeys = await keys()
    const photoKeys = allKeys.filter(key => typeof key === 'string' && key.startsWith(PHOTO_PREFIX))
    const photos = []
    for (const key of photoKeys) {
      const blob = await get(key)
      if (blob) photos.push({ key, blob })
    }
    return photos
  }

  return Object.freeze({ validateBackupData, createPayload, collectPhotos })
}
