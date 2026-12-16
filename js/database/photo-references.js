/** Photo references shared by live builds and immutable historical snapshots. */
function hasPhotoInData(data, photoId) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  return Object.values(data).some(snapshot => snapshot && snapshot.photoId === photoId)
}

export function isPhotoReferencedInBuilds(builds, photoId) {
  if (!photoId || !Array.isArray(builds)) return false
  return builds.some(build => {
    if (!build || typeof build !== 'object') return false
    if (build.coverPhotoId === photoId || hasPhotoInData(build.data, photoId)) return true
    return Array.isArray(build.history) && build.history.some(version => hasPhotoInData(version?.data, photoId))
  })
}

/** Mutates build snapshots in place and reports whether anything changed. */
export function clearBuildPhotoReferences(builds, photoId) {
  if (!photoId || !Array.isArray(builds)) return false
  let changed = false
  for (const build of builds) {
    if (!build || typeof build !== 'object') continue
    if (build.coverPhotoId === photoId) {
      build.coverPhotoId = null
      changed = true
    }
    const clearData = data => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return
      for (const snapshot of Object.values(data)) {
        if (snapshot && snapshot.photoId === photoId) {
          snapshot.photoId = null
          changed = true
        }
      }
    }
    clearData(build.data)
    for (const version of Array.isArray(build.history) ? build.history : []) clearData(version?.data)
  }
  return changed
}

export function collectBuildPhotoIds(build) {
  const ids = new Set()
  if (!build || typeof build !== 'object') return ids
  if (typeof build.coverPhotoId === 'string' && build.coverPhotoId) ids.add(build.coverPhotoId)
  const collectData = data => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return
    for (const snapshot of Object.values(data)) {
      if (typeof snapshot?.photoId === 'string' && snapshot.photoId) ids.add(snapshot.photoId)
    }
  }
  collectData(build.data)
  for (const version of Array.isArray(build.history) ? build.history : []) collectData(version?.data)
  return ids
}
