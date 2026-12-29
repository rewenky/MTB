/** Build cover photo storage and hydration helpers. Covers use the existing photo_ store. */
export function createBuildCoverController({ getBuilds, saveBuilds, get, set, del, compressImage, openBuildDetails, alertRef = globalThis.alert, logRef = console }) {
  async function deleteUnusedPhoto(photoId, builds, excludedBuildId = null) {
    if (!photoId || builds.some(entry => entry.id !== excludedBuildId && entry.coverPhotoId === photoId)) return
    try {
      await del(`photo_${photoId}`)
    } catch (error) {
      // The cover has already been saved/removed. A cleanup failure must not
      // make the user think the primary operation failed; the audit can find it.
      logRef.warn('[MTB Library] Не удалось очистить старую обложку', error)
    }
  }

  async function save(buildId, file) {
    if (!file) return
    const builds = getBuilds()
    const build = builds.find(entry => entry.id === buildId)
    if (!build) return

    const previousPhotoId = build.coverPhotoId || null
    const previousUpdatedAt = build.updatedAt
    let newPhotoId = null
    try {
      const blob = await compressImage(file, 1600)
      if (!(blob instanceof Blob) || !blob.type?.startsWith('image/')) {
        throw new Error('Не удалось подготовить фотографию')
      }
      newPhotoId = globalThis.crypto?.randomUUID?.() ?? `cover-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
      await set(`photo_${newPhotoId}`, blob)
      build.coverPhotoId = newPhotoId
      build.updatedAt = Date.now()
      await saveBuilds()
    } catch (error) {
      // Roll back in-memory state as well as the temporary photo if persistence fails.
      build.coverPhotoId = previousPhotoId
      if (previousUpdatedAt === undefined) delete build.updatedAt
      else build.updatedAt = previousUpdatedAt
      if (newPhotoId) {
        try { await del(`photo_${newPhotoId}`) }
        catch (cleanupError) { logRef.warn('[MTB Library] Не удалось удалить временную обложку', cleanupError) }
      }
      logRef.warn('[MTB Library] Не удалось сохранить обложку сборки', error)
      alertRef?.(`Не удалось сохранить обложку: ${error.message || 'ошибка обработки изображения'}`)
      return
    }

    if (previousPhotoId && previousPhotoId !== newPhotoId) {
      await deleteUnusedPhoto(previousPhotoId, builds, buildId)
    }
    openBuildDetails(buildId)
  }

  async function remove(buildId) {
    const builds = getBuilds()
    const build = builds.find(entry => entry.id === buildId)
    if (!build?.coverPhotoId) return

    const oldPhotoId = build.coverPhotoId
    const previousUpdatedAt = build.updatedAt
    build.coverPhotoId = null
    build.updatedAt = Date.now()
    try {
      await saveBuilds()
    } catch (error) {
      // Restore the in-memory model when IndexedDB rejects the update.
      build.coverPhotoId = oldPhotoId
      if (previousUpdatedAt === undefined) delete build.updatedAt
      else build.updatedAt = previousUpdatedAt
      logRef.warn('[MTB Library] Не удалось удалить обложку сборки', error)
      alertRef?.(`Не удалось убрать обложку: ${error.message || 'ошибка сохранения'}`)
      return
    }

    await deleteUnusedPhoto(oldPhotoId, builds, buildId)
    openBuildDetails(buildId)
  }

  return Object.freeze({ save, remove })
}

export async function hydrateBuildCoverImages(root, get, setBlobImage) {
  const images = [...root.querySelectorAll('img[data-cover-photo]')]
  for (const img of images) {
    const blob = await get(`photo_${img.dataset.coverPhoto}`)
    if (blob && img.isConnected) setBlobImage(img, blob)
  }
}
