const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]))

export function renderLibraryFilters(savedItems, { query = '', brand = '', workspace = 'all', type = 'all', typeNames = {}, allowType = false, groupParts = [] } = {}) {
  const brands = [...new Set(savedItems.map(item => item.brand === 'Другое' && item.customBrand ? item.customBrand : item.brand).filter(Boolean))].sort((a,b) => String(a).localeCompare(String(b), 'ru'))
  const brandOptions = brands.map(value => `<option value="${esc(value)}" ${brand === value ? 'selected' : ''}>${esc(value)}</option>`).join('')
  const typeOptions = allowType ? Object.entries(typeNames).filter(([key]) => groupParts.includes(key)).map(([key,label]) => `<option value="${esc(key)}" ${type === key ? 'selected' : ''}>${esc(label)}</option>`).join('') : ''
  return `<div class="builder-library-filters"><div class="builder-library-search"><span>⌕</span><input type="text" placeholder="Поиск по бренду, модели или типу детали" data-action="filter-library" data-action-event="input" id="librarySearchInput" value="${esc(query)}"></div><label>Бренд<select id="libraryBrandFilter" data-action="filter-library" data-action-event="change"><option value="">Все бренды</option>${brandOptions}</select></label><label>Рабочий стол<select id="libraryWorkspaceFilter" data-action="filter-library" data-action-event="change"><option value="all" ${workspace === 'all' ? 'selected' : ''}>Все детали</option><option value="yes" ${workspace === 'yes' ? 'selected' : ''}>Есть на рабочем столе</option><option value="no" ${workspace === 'no' ? 'selected' : ''}>Нет на рабочем столе</option></select></label>${allowType ? `<label>Тип детали<select id="libraryTypeFilter" data-action="filter-library" data-action-event="change"><option value="all">Все типы</option>${typeOptions}</select></label>` : ''}</div>`
}

export function matchesLibraryFilters(card, filters = {}) {
  const query = String(filters.query || '').toLowerCase().trim()
  const brand = String(filters.brand || '')
  const workspace = String(filters.workspace || 'all')
  const type = String(filters.type || 'all')
  return String(card.searchText || '').toLowerCase().includes(query)
    && (!brand || String(card.brand || '') === brand)
    && (workspace === 'all' || (workspace === 'yes' ? Boolean(card.inWorkspace) : !card.inWorkspace))
    && (type === 'all' || String(card.type || '') === type)
}
