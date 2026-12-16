const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]))
const fmt = value => value === null || value === undefined ? '—' : Math.round(value).toLocaleString('ru-RU')
const dateLabel = value => new Date(Number(value) || 0).toLocaleString('ru-RU', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })
const kindLabel = { added: 'Добавлен', removed: 'Удалён', replaced: 'Заменён', modified: 'Изменены параметры' }
const fieldLabels = { brand:'Бренд', model:'Модель', weight:'Вес', price:'Цена', standard:'Стандарт', axle:'Ось', travel:'Ход', size:'Размер', ecosystem:'Платформа', material:'Материал', speed:'Скорости' }
const fieldValue = value => value === null || value === undefined || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value).slice(0, 100) : String(value)

export function renderBuildHistory(build, summarizeBuild, getEffectiveEcosystem) {
  const history = Array.isArray(build?.history) ? [...build.history].sort((a,b) => (a.version || 0) - (b.version || 0)) : []
  if (!history.length) return `<section class="build-history glass-surface"><div class="build-history-head"><div><span class="builder-section-kicker">VERSION CONTROL</span><h3>История сборки</h3></div></div><p class="build-history-empty">История появится после первого сохранения проекта в этой версии приложения.</p></section>`
  const latest = history[history.length - 1]
  const rows = history.slice().reverse().map((entry, index) => {
    const summary = summarizeBuild(entry, getEffectiveEcosystem)
    const isLatest = entry.id === latest.id
    return `<article class="build-history-entry ${isLatest ? 'is-current' : ''}">
      <div class="build-history-entry-marker">${isLatest ? '●' : '○'}</div>
      <div class="build-history-entry-main"><div class="build-history-entry-title"><strong>Версия ${Number(entry.version) || index + 1}${isLatest ? ' · Текущая' : ''}</strong><time>${esc(dateLabel(entry.savedAt))}</time></div>
      <p>${esc(entry.reason || 'Сохранение')} · ${summary.componentCount} компонентов · ${summary.weightGrams === null ? 'вес —' : `${fmt(summary.weightGrams)} г`} · ${summary.priceRub === null ? 'цена —' : `${fmt(summary.priceRub)} ₽`}</p>
      ${entry.notes ? `<small>${esc(entry.notes)}</small>` : ''}
      <div class="build-history-actions">${!isLatest ? `<button type="button" class="btn-edit" onclick="window.compareBuildHistoryVersions('${esc(build.id)}','${esc(entry.id)}')">Сравнить с текущей</button><button type="button" class="btn-danger" onclick="window.restoreBuildHistoryVersion('${esc(build.id)}','${esc(entry.id)}')">Восстановить эту версию</button>` : '<span class="build-history-current-label">Последняя сохранённая версия</span>'}</div></div>
    </article>`
  }).join('')
  return `<section class="build-history glass-surface"><div class="build-history-head"><div><span class="builder-section-kicker">VERSION CONTROL</span><h3>История сборки</h3><p>${history.length} ${history.length === 1 ? 'версия' : history.length < 5 ? 'версии' : 'версий'} · сохраняется при обновлении проекта</p></div><span class="build-history-count">${history.length}/40</span></div><div class="build-history-timeline">${rows}</div><div id="buildHistoryComparison" aria-live="polite"></div><p class="build-history-footnote">Старые версии не перезаписываются. Восстановление создаёт новую версию, поэтому последующие изменения остаются в истории.</p></section>`
}

export function renderBuildHistoryComparison(before, after, compareBuildVersions, summarizeBuild, getEffectiveEcosystem) {
  const diff = compareBuildVersions(before, after)
  const a = summarizeBuild(before, getEffectiveEcosystem)
  const b = summarizeBuild(after, getEffectiveEcosystem)
  const delta = (left, right, suffix = '') => left === null || right === null ? 'недостаточно данных' : `${right - left > 0 ? '+' : ''}${fmt(right - left)}${suffix}`
  const rows = diff.rows.map(row => `<div class="build-history-diff-row"><strong>${esc(row.label)}</strong><span>${esc(row.before)}</span><b>${esc(kindLabel[row.kind] || 'Изменено')}</b><span>${esc(row.after)}</span>${row.fieldChanges.length ? `<small>${row.fieldChanges.map(change => `${esc(fieldLabels[change.key] || change.key)}: ${esc(fieldValue(change.before))} → ${esc(fieldValue(change.after))}`).join(' · ')}</small>` : ''}</div>`).join('')
  return `<div class="build-history-comparison"><div class="build-history-comparison-head"><strong>Сравнение: версия ${Number(before.version) || '?'} → ${Number(after.version) || '?'}</strong><span>Вес: ${delta(a.weightGrams,b.weightGrams,' г')} · Цена: ${delta(a.priceRub,b.priceRub,' ₽')} · Компоненты: ${delta(a.componentCount,b.componentCount)}</span></div>${rows ? `<div class="build-history-diff-list">${rows}</div>` : '<p class="build-history-empty">Состав компонентов не изменился.</p>'}${diff.wheelSetupChanged ? '<p class="build-history-meta-change">Изменились настройки колёс.</p>' : ''}${diff.nameChanged ? '<p class="build-history-meta-change">Изменилось название сборки.</p>' : ''}${diff.notesChanged ? '<p class="build-history-meta-change">Изменились заметки.</p>' : ''}</div>`
}
