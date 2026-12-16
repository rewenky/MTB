const SLOT_LABELS = {
  selFrame: 'Рама', selFork: 'Вилка', selRearShock: 'Амортизатор',
  selCrank: 'Система', selBB: 'Каретка', selCassette: 'Кассета',
  selRDer: 'Задний переключатель', selShifter: 'Манетка', selChain: 'Цепь',
  selFBrake: 'Передний тормоз', selRBrake: 'Задний тормоз',
  selFHub: 'Передняя втулка', selRHub: 'Задняя втулка',
  selFRotor: 'Передний ротор', selRRotor: 'Задний ротор',
  selHandlebar: 'Руль', selStem: 'Вынос', selGrips: 'Грипсы', selHeadset: 'Рулевая',
  selFRim: 'Передний обод', selRRim: 'Задний обод', selFTire: 'Передняя покрышка', selRTire: 'Задняя покрышка'
}

const IGNORED_KEYS = new Set(['history', 'isSaved', 'inWorkspace', '_buildStatus', '_buildSnapshot'])
const clone = value => value == null ? value : JSON.parse(JSON.stringify(value))

function stable(value) {
  if (Array.isArray(value)) return value.map(stable)
  if (!value || typeof value !== 'object') return value
  const result = {}
  for (const key of Object.keys(value).sort()) {
    if (IGNORED_KEYS.has(key)) continue
    result[key] = stable(value[key])
  }
  return result
}

function comparableContent(build) {
  return JSON.stringify(stable({
    name: build?.name || '',
    notes: build?.notes || '',
    data: build?.data && typeof build.data === 'object' ? build.data : {},
    wheelSetup: build?.wheelSetup || {}
  }))
}

export function createBuildVersion(build, version = 1, savedAt = Date.now(), reason = 'Сохранение') {
  return {
    id: `v${version}-${savedAt}`,
    version,
    savedAt,
    reason,
    name: String(build?.name || ''),
    notes: String(build?.notes || ''),
    data: clone(build?.data && typeof build.data === 'object' ? build.data : {}),
    wheelSetup: clone(build?.wheelSetup || {})
  }
}

export function initializeBuildHistory(build, savedAt = build?.updatedAt || build?.date || Date.now()) {
  if (!build || typeof build !== 'object') return []
  if (Array.isArray(build.history) && build.history.length) {
    const valid = build.history.filter(entry => entry && typeof entry === 'object' && typeof entry.id === 'string' && Number.isSafeInteger(entry.version) && entry.version > 0 && Number.isFinite(entry.savedAt) && entry.data && typeof entry.data === 'object' && !Array.isArray(entry.data))
      .sort((a, b) => a.version - b.version).slice(-40)
    if (valid.length) return clone(valid)
  }
  return [createBuildVersion(build, 1, savedAt, 'Исходная версия')]
}

export function initializeBuildHistories(builds) {
  const result = Array.isArray(builds) ? builds : []
  let changed = false
  for (const build of result) {
    if (!build || typeof build !== 'object') continue
    const normalized = initializeBuildHistory(build)
    if (JSON.stringify(normalized) !== JSON.stringify(build.history || null)) {
      build.history = normalized
      changed = true
    }
  }
  return { builds: result, changed }
}

export function appendBuildHistory(existingBuild, nextBuild, savedAt = Date.now(), reason = 'Сохранение') {
  let history = Array.isArray(existingBuild?.history) ? clone(existingBuild.history).filter(entry => entry && typeof entry === 'object' && Number.isSafeInteger(entry.version) && entry.version > 0 && entry.data && typeof entry.data === 'object').sort((a, b) => a.version - b.version) : []
  if (!history.length && existingBuild) {
    history = [createBuildVersion(existingBuild, 1, existingBuild.updatedAt || existingBuild.date || savedAt, 'Исходная версия')]
  }
  const lastVersion = history.reduce((max, entry) => Math.max(max, Number(entry?.version) || 0), 0)
  const latest = history[history.length - 1]
  if (latest && comparableContent(latest) === comparableContent(nextBuild)) {
    return { history, changed: false, version: latest }
  }
  const version = createBuildVersion(nextBuild, lastVersion + 1, savedAt, reason)
  history.push(version)
  // Ограничиваем историю сорока последними версиями, чтобы не раздувать IndexedDB.
  if (history.length > 40) history = history.slice(-40)
  return { history, changed: true, version }
}

function itemName(item) {
  if (!item) return '—'
  return [item.brand, item.model].filter(Boolean).join(' ').trim() || 'Без названия'
}

export function compareBuildVersions(first, second) {
  const before = first?.data && typeof first.data === 'object' ? first.data : {}
  const after = second?.data && typeof second.data === 'object' ? second.data : {}
  const slots = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  const rows = slots.map(slot => {
    const left = before[slot] || null
    const right = after[slot] || null
    const leftStable = JSON.stringify(stable(left))
    const rightStable = JSON.stringify(stable(right))
    let kind = 'unchanged'
    if (!left && right) kind = 'added'
    else if (left && !right) kind = 'removed'
    else if (left && right && left.id !== right.id) kind = 'replaced'
    else if (left && right && leftStable !== rightStable) kind = 'modified'
    return {
      slot,
      label: SLOT_LABELS[slot] || slot,
      kind,
      before: itemName(left),
      after: itemName(right),
      changedFields: kind === 'modified' ? Object.keys({ ...left, ...right }).filter(key => !IGNORED_KEYS.has(key) && JSON.stringify(stable(left[key])) !== JSON.stringify(stable(right[key]))) : [],
      fieldChanges: kind === 'modified' ? Object.keys({ ...left, ...right }).filter(key => !IGNORED_KEYS.has(key) && JSON.stringify(stable(left[key])) !== JSON.stringify(stable(right[key]))).map(key => ({ key, before: clone(left[key]), after: clone(right[key]) })) : []
    }
  }).filter(row => row.kind !== 'unchanged')
  return {
    rows,
    wheelSetupChanged: JSON.stringify(stable(first?.wheelSetup || {})) !== JSON.stringify(stable(second?.wheelSetup || {})),
    nameChanged: (first?.name || '') !== (second?.name || ''),
    notesChanged: (first?.notes || '') !== (second?.notes || '')
  }
}

export function getBuildVersion(build, versionId) {
  if (!Array.isArray(build?.history)) return null
  return build.history.find(entry => entry?.id === versionId) || null
}

export function restoreBuildVersion(build, version, restoredAt = Date.now()) {
  if (!build || !version) return null
  return {
    ...build,
    name: String(version.name || build.name || ''),
    notes: String(version.notes || ''),
    data: clone(version.data || {}),
    wheelSetup: clone(version.wheelSetup || {}),
    updatedAt: restoredAt
  }
}
