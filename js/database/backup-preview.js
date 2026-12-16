/** Build a read-only restore preview. No storage adapter is accepted by design. */
export function createBackupPreview({ data, photos, current, sourceData = data }) {
  if (!data || !Array.isArray(data.items) || !Array.isArray(data.builds) || !Array.isArray(data.groupsets) || !Array.isArray(photos)) {
    throw new TypeError('Для предпросмотра нужны проверенные данные и фотографии архива')
  }
  const photoKeys = new Set(photos.map(photo => photo.key))
  const missingPhotoRefs = []
  for (const item of data.items) {
    if (item.photoId && !photoKeys.has(`photo_${item.photoId}`)) missingPhotoRefs.push(`Деталь ${item.brand || ''} ${item.model || item.id}`.trim())
  }
  for (const build of data.builds) {
    if (build.coverPhotoId && !photoKeys.has(`photo_${build.coverPhotoId}`)) missingPhotoRefs.push(`Обложка сборки ${build.name || build.id}`)
    for (const [slot, snapshot] of Object.entries(build.data || {})) {
      if (snapshot?.photoId && !photoKeys.has(`photo_${snapshot.photoId}`)) missingPhotoRefs.push(`Сборка ${build.name || build.id}, ${slot}`)
    }
    for (const version of Array.isArray(build.history) ? build.history : []) {
      for (const [slot, snapshot] of Object.entries(version?.data || {})) {
        if (snapshot?.photoId && !photoKeys.has(`photo_${snapshot.photoId}`)) {
          missingPhotoRefs.push(`История сборки ${build.name || build.id}, версия ${version.version || '?'}, ${slot}`)
        }
      }
    }
  }
  const incoming = { items: data.items.length, builds: data.builds.length, groupsets: data.groupsets.length, photos: photos.length }
  const existing = Object.fromEntries(['items', 'builds', 'groupsets', 'photos'].map(key => [key, Math.max(0, Number(current?.[key]) || 0)]))
  return Object.freeze({
    incoming: Object.freeze(incoming),
    existing: Object.freeze(existing),
    delta: Object.freeze(Object.fromEntries(Object.keys(incoming).map(key => [key, incoming[key] - existing[key]]))),
    missingPhotoRefs: Object.freeze(missingPhotoRefs),
    totalPhotoBytes: photos.reduce((sum, photo) => sum + (Number(photo.blob?.size) || 0), 0),
    schemaVersion: Number(sourceData?.schemaVersion ?? 1),
    sourceBackupVersion: Number(sourceData?.backupVersion ?? sourceData?.version ?? 1),
    legacyArchive: Number(sourceData?.backupVersion ?? sourceData?.version ?? 1) === 1
  })
}
