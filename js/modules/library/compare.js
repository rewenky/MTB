const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))

export function toggleComparedIds(selectedIds, id, max = 2) {
  const next = [...new Set(selectedIds || [])]
  const index = next.indexOf(id)
  if (index >= 0) next.splice(index, 1)
  else if (next.length < max) next.push(id)
  return next
}

export function getComparablePair(selectedIds, items) {
  if (!Array.isArray(selectedIds) || selectedIds.length !== 2) return { ok: false, reason: 'Выбери ровно две детали.' }
  const pair = selectedIds.map(id => items.find(item => item?.id === id)).filter(Boolean)
  if (pair.length !== 2) return { ok: false, reason: 'Одна из выбранных деталей больше недоступна.' }
  if (pair[0].type !== pair[1].type) return { ok: false, reason: 'Можно сравнивать только детали одного типа.' }
  return { ok: true, pair }
}

export function renderCompareButton(item, selectedIds = []) {
  const selected = selectedIds.includes(item.id)
  const blocked = !selected && selectedIds.length >= 2
  return `<button type="button" class="builder-compare-pick ${selected ? 'is-selected' : ''}" data-action="toggle-compare-item" data-id="${esc(item.id)}" aria-pressed="${selected}" ${blocked ? 'disabled title="Сначала сними выбор с одной детали"' : ''}>${selected ? '✓ Выбрано' : '⇄ Сравнить'}</button>`
}

export function renderCompareToolbar(selectedIds = [], mode = false) {
  const count = selectedIds.length
  if (!mode) return `<div class="builder-compare-entry"><span>Хочешь сопоставить характеристики компонентов?</span><button type="button" class="builder-compare-entry-btn" data-action="toggle-compare-mode">⇄ Сравнить</button></div>`
  return `<div class="builder-compare-toolbar"><div><strong>Выбери две детали</strong><small>${count} из 2 выбрано · только один тип компонентов</small></div><div class="builder-compare-toolbar-actions"><button type="button" class="builder-compare-clear" data-action="clear-compare-selection" ${count ? '' : 'disabled'}>Сбросить</button><button type="button" class="builder-compare-open" data-action="open-details-comparison" ${count === 2 ? '' : 'disabled'}>Сравнить (${count}/2)</button><button type="button" class="builder-compare-cancel" data-action="toggle-compare-mode">Отмена</button></div></div>`
}

export function renderDetailsComparison(pair, fields = {}, typeNames = {}) {
  const [a, b] = pair
  const definitions = (fields[a.type] || []).filter(field => !['customBrand','customEcosystem','isSuspension'].includes(field.key))
  const rows = definitions.map(field => {
    const valueFor = item => field.key === 'brand' && item.brand === 'Другое' && item.customBrand ? item.customBrand : item[field.key]
    const av = valueFor(a), bv = valueFor(b)
    const missing = value => value === undefined || value === null || String(value).trim() === '' || String(value).trim() === 'Не указано'
    const same = !missing(av) && !missing(bv) && String(av) === String(bv)
    return `<tr class="${same ? '' : 'is-different'}"><th>${esc(field.label)}</th><td>${missing(av) ? '<span class="compare-missing">Нет данных</span>' : esc(av)}</td><td>${missing(bv) ? '<span class="compare-missing">Нет данных</span>' : esc(bv)}</td></tr>`
  }).join('')
  const title = `${a.brand || 'Без бренда'} ${a.model || ''} · ${b.brand || 'Без бренда'} ${b.model || ''}`
  return `<div class="builder-comparison-heading"><div class="builder-section-kicker">COMPONENT COMPARISON</div><h2>Сравнение: ${esc(typeNames[a.type] || a.type)}</h2><p>Различающиеся значения подсвечены. Отсутствующие характеристики не считаются нулевыми.</p></div><div class="builder-comparison-table-wrap"><table class="builder-comparison-table"><thead><tr><th>Характеристика</th><th>${esc(a.brand || 'Без бренда')} ${esc(a.model || '')}</th><th>${esc(b.brand || 'Без бренда')} ${esc(b.model || '')}</th></tr></thead><tbody>${rows || '<tr><td colspan="3">Для этой категории нет характеристик для сравнения.</td></tr>'}</tbody></table></div><p class="builder-comparison-footnote">${esc(title)}</p>`
}
