import { appendBuildHistory, getBuildVersion, restoreBuildVersion, compareBuildVersions } from '../../builder/build-history.js'
import { renderBuildHistoryComparison } from './build-history-view.js'

export function createBuildHistoryActions({ getBuilds, saveBuilds, documentRef, confirmRef, summarizeBuild, getEffectiveEcosystem, setActiveBuildId, openBuildDetails }) {
  function compare(buildId, versionId) {
    const build = getBuilds().find(entry => entry.id === buildId)
    const selected = getBuildVersion(build, versionId)
    const latest = Array.isArray(build?.history) ? [...build.history].sort((a, b) => (a.version || 0) - (b.version || 0)).at(-1) : null
    const target = documentRef.getElementById('buildHistoryComparison')
    if (!build || !selected || !latest || !target) return
    target.innerHTML = renderBuildHistoryComparison(selected, latest, compareBuildVersions, summarizeBuild, getEffectiveEcosystem)
    target.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  async function restore(buildId, versionId) {
    const builds = getBuilds()
    const index = builds.findIndex(entry => entry.id === buildId)
    if (index < 0) return
    const build = builds[index]
    const version = getBuildVersion(build, versionId)
    if (!version) return
    const latest = Array.isArray(build.history) ? [...build.history].sort((a, b) => (a.version || 0) - (b.version || 0)).at(-1) : null
    if (latest?.id === version.id) return
    const versionNumber = Number(version.version) || '?'
    if (!confirmRef(`Восстановить версию ${versionNumber} сборки «${build.name}»?\n\nТекущая версия не будет удалена. Восстановление добавит новую запись в историю.`)) return
    const now = Date.now()
    const restored = restoreBuildVersion(build, version, now)
    const historyResult = appendBuildHistory(build, restored, now, `Восстановление версии ${versionNumber}`)
    restored.history = historyResult.history
    builds[index] = restored
    setActiveBuildId(build.id)
    await saveBuilds()
    openBuildDetails(build.id)
  }

  return { compare, restore }
}
