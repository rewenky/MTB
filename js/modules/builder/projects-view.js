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
  return `<div class="builder-projects-page"><header class="builder-detail-heading"><div><div class="builder-section-kicker">YOUR GARAGE / PROJECT ARCHIVE</div><h2>Мои проекты</h2><p>Сохранённые конфигурации велосипедов. Открывай проект, сравнивай детали или загружай его в конфигуратор.</p></div><button type="button" class="builder-add-from-detail" data-action="start-new-build">＋ Новая сборка</button></header>${builds.length ? `<section class="build-compare-picker glass-surface"><div><strong>Сравнить две сборки</strong><p>Выбери проекты, чтобы увидеть различия по компонентам, весу и цене.</p></div><div class="build-compare-controls"><label>Первая сборка<select id="compareBuildA">${options}</select></label><label>Вторая сборка<select id="compareBuildB">${options}</select></label><button type="button" class="btn-primary" data-action="compare-builds" ${builds.length < 2 ? 'disabled' : ''}>Сравнить</button></div><div id="buildCompareResult" aria-live="polite"></div></section><div class="builder-project-grid">${cards}</div>` : `<div class="builder-empty-library glass-surface"><span>▣</span><h3>Гараж пока пуст</h3><p>Создай первую конфигурацию в сборщике и сохрани её здесь. Старые проекты будут доступны в этом разделе.</p><button class="builder-config-button" data-action="start-new-build">Создать первую сборку ↗</button></div>`}</div>`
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
