const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]))
const fmt = value => value === null || value === undefined ? '—' : Math.round(value).toLocaleString('ru-RU')

export function renderBuildsView(builds, summarizeBuild, getEffectiveEcosystem) {
  const sorted = [...builds].sort((a,b) => (b.updatedAt || b.date || 0) - (a.updatedAt || a.date || 0))
  const cards = sorted.map(build => {
    const summary = summarizeBuild(build, getEffectiveEcosystem)
    const date = new Date(build.updatedAt || build.date || Date.now()).toLocaleDateString('ru-RU', { day:'numeric', month:'long', year:'numeric' })
    const weight = summary.weightGrams === null ? 'вес не указан' : `${fmt(summary.weightGrams)} г${summary.weightMissing ? ` · ещё ${summary.weightMissing} без данных` : ''}`
    const price = summary.priceRub === null ? 'цена не указана' : `${fmt(summary.priceRub)} ₽${summary.priceMissing ? ` · ещё ${summary.priceMissing} без данных` : ''}`
    const issues = summary.compatibility.fail + summary.compatibility.warn + summary.compatibility.unknown
    return `<button type="button" class="builder-project-card glass-surface" data-action="open-build" data-id="${esc(build.id)}"><div class="builder-project-card-top"><span class="builder-project-icon" data-build-cover="${esc(build.id)}">${build.coverPhotoId ? `<img alt="Обложка сборки" data-cover-photo="${esc(build.coverPhotoId)}">` : '<span class="build-cover-placeholder" aria-hidden="true"><strong>MTB</strong><small>BUILD COVER</small></span>'}</span><span class="builder-project-date">${build.updatedAt ? 'Изменён ' : ''}${date}</span></div><h3>${esc(build.name)}</h3><p>${summary.componentCount} компонентов · ${weight} · ${price}</p><div class="builder-project-open">${issues ? `${issues} замечаний совместимости` : 'Сводка компонентов'} <span>Открыть ↗</span></div></button>`
  }).join('')
  const options = sorted.map(build => `<option value="${esc(build.id)}">${esc(build.name)}</option>`).join('')
  const totalComponents = sorted.reduce((sum, build) => sum + summarizeBuild(build, getEffectiveEcosystem).componentCount, 0)
  const coveredBuilds = sorted.filter(build => build.coverPhotoId).length
  const garageStats = `<section class="garage-stats" aria-label="Статистика гаража"><div><strong>${sorted.length}</strong><span>проектов</span></div><div><strong>${totalComponents}</strong><span>компонентов в сборках</span></div><div><strong>${coveredBuilds}/${sorted.length}</strong><span>с обложками</span></div><div><strong>${sorted.length ? new Date(sorted[0].updatedAt || sorted[0].date || Date.now()).toLocaleDateString('ru-RU',{day:'numeric',month:'short'}) : '—'}</strong><span>последнее изменение</span></div></section>`
  return `<div class="builder-projects-page build-studio"><header class="builder-detail-heading build-studio-heading"><div><div class="builder-section-kicker">MTB LIBRARY / BUILD STUDIO</div><h2>Твоя MTB-мастерская</h2><p>Управляй конфигурациями, отслеживай компоненты и сравнивай проекты. Каждая сборка — отдельная версия твоего велосипеда.</p></div><button type="button" class="builder-add-from-detail" data-action="start-new-build">＋ Новая сборка</button></header>${builds.length ? `${garageStats}${builds.length > 1 ? `<section class="build-compare-picker glass-surface"><div><strong>Сравнить две сборки</strong><p>Выбери проекты, чтобы увидеть различия по компонентам, весу и цене.</p></div><div class="build-compare-controls"><label>Первая сборка<select id="compareBuildA">${options}</select></label><label>Вторая сборка<select id="compareBuildB">${options}</select></label><button type="button" class="btn-primary" data-action="compare-builds" ${builds.length < 2 ? 'disabled' : ''}>Сравнить</button></div><div id="buildCompareResult" aria-live="polite"></div></section>` : ''}<div class="builder-project-grid">${cards}</div>` : `<div class="builder-empty-library glass-surface"><span>▣</span><h3>Гараж пока пуст</h3><p>Создай первую конфигурацию в сборщике и сохрани её здесь. Старые проекты будут доступны в этом разделе.</p><button class="builder-config-button" data-action="start-new-build">Создать первую сборку ↗</button></div>`}</div>`
}

export function renderBuildComparison(first, second, summarizeBuild, compareBuilds, getEffectiveEcosystem) {
  const a = summarizeBuild(first, getEffectiveEcosystem)
  const b = summarizeBuild(second, getEffectiveEcosystem)
  const rows = compareBuilds(first, second)
  return `<div class="build-compare-summary"><div><span>${esc(first.name)}</span><strong>${fmt(a.weightGrams)} г</strong><small>${fmt(a.priceRub)} ₽</small></div><div><span>${esc(second.name)}</span><strong>${fmt(b.weightGrams)} г</strong><small>${fmt(b.priceRub)} ₽</small></div></div><div class="build-compare-table"><div class="build-compare-row build-compare-head"><span>Компонент</span><span>${esc(first.name)}</span><span>${esc(second.name)}</span></div>${rows.map(row => `<div class="build-compare-row ${row.same ? 'is-same' : 'is-different'}"><strong>${esc(row.label)}</strong><span>${esc(row.first)}</span><span>${esc(row.second)}</span></div>`).join('')}</div><p class="build-compare-note">Совпадение определяется по ID детали. Если в проекте сохранены независимые снимки одной и той же модели с разными ID, они будут показаны как различающиеся.</p>`
}

export function renderBuildInsights(summary) {
  const issues = summary.compatibility.fail + summary.compatibility.warn + summary.compatibility.unknown
  return `<section class="build-insights glass-surface"><h3>Сводка сборки</h3><div class="build-insights-grid"><div><strong>${summary.componentCount}</strong><span>компонентов</span></div><div><strong>${summary.weightGrams === null ? '—' : `${fmt(summary.weightGrams)} г`}</strong><span>известный вес${summary.weightMissing ? ` · ${summary.weightMissing} без данных` : ''}</span></div><div><strong>${summary.priceRub === null ? '—' : `${fmt(summary.priceRub)} ₽`}</strong><span>известная цена${summary.priceMissing ? ` · ${summary.priceMissing} без данных` : ''}</span></div><div><strong>${issues}</strong><span>замечаний совместимости</span></div></div><small>Это сумма только заполненных полей. Совместимость оценивается по сохранённым характеристикам и не заменяет проверку по документации производителей.</small></section>`
}


export function renderBuildCompleteness(completeness) {
  const missing = completeness.missing.length
    ? `<div class="completeness-list"><strong>Ещё не выбрано:</strong><ul>${completeness.missing.map(slot => `<li>${esc(slot.label)}</li>`).join('')}</ul></div>`
    : '<div class="completeness-note is-complete">Все основные позиции выбраны.</div>'
  const gaps = completeness.dataGaps.length
    ? `<div class="completeness-list completeness-data-gaps"><strong>Не хватает технических данных:</strong><ul>${completeness.dataGaps.map(gap => `<li>${esc(gap.label)} — ${esc(gap.fieldLabel)}</li>`).join('')}</ul></div>`
    : '<div class="completeness-note">Ключевые технические поля заполнены.</div>'
  const state = completeness.ready ? 'Основные позиции и данные заполнены' : completeness.missing.length ? 'Сборка ещё не завершена' : 'Нужно уточнить технические данные'
  const groups = completeness.groups.map(group => `<div class="compat-row"><span class="status-icon ${group.complete ? 'ok' : 'unknown'}">${group.complete ? '✓' : '＋'}</span><div><div>${esc(group.label)} · ${group.selected}/${group.total}</div><div class="meta">${group.complete ? 'Все позиции узла выбраны' : `Осталось: ${group.missing.map(esc).join(', ')}`}</div></div></div>`).join('')
  return `<section class="compat-group build-completeness build-detail-completeness"><div class="compat-group-title">🧩 Комплектность сборки <span class="meta">· отдельно от совместимости</span></div><div class="completeness-overview"><div class="completeness-score"><strong>${completeness.percent}%</strong><span>${completeness.selected} из ${completeness.total} основных позиций</span></div><div class="completeness-progress" role="progressbar" aria-label="Комплектность сборки" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${completeness.percent}"><i style="width:${completeness.percent}%"></i></div><div class="completeness-state">${state}</div></div>${missing}${gaps}<details class="completeness-groups"><summary>Состав по категориям</summary>${groups}</details></section>`
}
