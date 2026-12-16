const ITEM_PREFIX = 'item_'
const PHOTO_PREFIX = 'photo_'
const BUILD_KEY = 'mbtb_builds'
const GROUPSET_KEY = 'mbtb_groupsets'

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function addPhotoReference(references, photoId, source) {
  if (photoId === null || photoId === undefined || photoId === '') return
  if (typeof photoId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(photoId)) {
    references.invalid.push({ source, photoId })
    return
  }
  references.used.add(`${PHOTO_PREFIX}${photoId}`)
}

/** Read-only integrity audit. It never mutates IndexedDB or application state. */
export async function auditLibrary({ adapter, items = [], builds = [], groupsets = [] } = {}) {
  if (!adapter || typeof adapter.keys !== 'function' || typeof adapter.get !== 'function') {
    throw new TypeError('Для проверки базы нужен адаптер с методами keys и get')
  }
  const keys = await adapter.keys()
  const itemKeys = keys.filter(key => typeof key === 'string' && key.startsWith(ITEM_PREFIX))
  const photoKeys = keys.filter(key => typeof key === 'string' && key.startsWith(PHOTO_PREFIX))
  const storedItems = await Promise.all(itemKeys.map(async key => ({ key, value: await adapter.get(key) })))
  const storedPhotos = await Promise.all(photoKeys.map(async key => ({ key, value: await adapter.get(key) })))

  const problems = []
  const warnings = []
  const storedIds = new Set()
  let invalidItemRecords = 0
  for (const entry of storedItems) {
    if (!isRecord(entry.value) || typeof entry.value.id !== 'string' || !entry.value.id) {
      invalidItemRecords++
      problems.push(`Некорректная запись детали: ${entry.key}`)
      continue
    }
    if (entry.key !== `${ITEM_PREFIX}${entry.value.id}`) problems.push(`Ключ не совпадает с ID детали: ${entry.key}`)
    if (storedIds.has(entry.value.id)) problems.push(`Повторяющийся ID детали: ${entry.value.id}`)
    storedIds.add(entry.value.id)
  }

  const refs = { used: new Set(), invalid: [] }
  for (const item of items) addPhotoReference(refs, item?.photoId, `деталь ${item?.id || 'без ID'}`)
  for (const build of builds) {
    if (!isRecord(build)) continue
    addPhotoReference(refs, build.coverPhotoId, `обложка сборки ${build.id || 'без ID'}`)
    if (isRecord(build.data)) {
      for (const [slot, snapshot] of Object.entries(build.data)) {
        addPhotoReference(refs, snapshot?.photoId, `сборка ${build.id || 'без ID'}, ${slot}`)
      }
    }
    // Historical component snapshots can be the only remaining owners of a photo.
    if (Array.isArray(build.history)) {
      for (const version of build.history) {
        if (!isRecord(version?.data)) continue
        for (const [slot, snapshot] of Object.entries(version.data)) {
          addPhotoReference(refs, snapshot?.photoId, `история сборки ${build.id || 'без ID'}, версия ${version.version || '?'}, ${slot}`)
        }
      }
    }
  }
  for (const ref of refs.invalid) problems.push(`Некорректная ссылка на фото (${ref.source})`)

  let invalidPhotos = 0
  let photoBytes = 0
  for (const photo of storedPhotos) {
    if (!(photo.value instanceof Blob)) {
      invalidPhotos++
      problems.push(`Файл фотографии повреждён или имеет неизвестный тип: ${photo.key}`)
    } else {
      photoBytes += photo.value.size
      if (!photo.value.type.startsWith('image/')) warnings.push(`Необычный MIME-тип фотографии: ${photo.key}`)
    }
  }
  const missingPhotos = [...refs.used].filter(key => !photoKeys.includes(key))
  const orphanPhotos = photoKeys.filter(key => !refs.used.has(key))
  for (const key of missingPhotos) problems.push(`Не найден файл фотографии: ${key}`)
  for (const key of orphanPhotos) warnings.push(`Фото не связано с текущими деталями или сборками: ${key}`)

  const invalidBuilds = builds.filter(build => !isRecord(build) || typeof build.id !== 'string' || !isRecord(build.data)).length
  const invalidGroupsets = groupsets.filter(group => !isRecord(group) || typeof group.id !== 'string' || !Array.isArray(group.partIds)).length
  if (invalidBuilds) problems.push(`Некорректных сборок в памяти приложения: ${invalidBuilds}`)
  if (invalidGroupsets) problems.push(`Некорректных групсетов в памяти приложения: ${invalidGroupsets}`)

  return Object.freeze({
    ok: problems.length === 0,
    checkedAt: new Date().toISOString(),
    counts: Object.freeze({ items: itemKeys.length, builds: builds.length, groupsets: groupsets.length, photos: photoKeys.length }),
    storage: Object.freeze({ totalKeys: keys.length, photoBytes }),
    issues: Object.freeze(problems),
    warnings: Object.freeze(warnings),
    invalidItemRecords,
    invalidPhotos,
    missingPhotos: Object.freeze(missingPhotos),
    orphanPhotos: Object.freeze(orphanPhotos)
  })
}
