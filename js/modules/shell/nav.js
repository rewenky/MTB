// Единая навигация MTB Library 4.0: пять разделов и контекстная панель внутри раздела.
// Модуль не знает про базу данных: он только описывает структуру и рисует оболочку.

export const NAV_ITEMS = Object.freeze([
  { id: 'garage', label: 'Гараж', home: 'dashboard' },
  { id: 'catalog', label: 'Каталог', home: 'library' },
  { id: 'studio', label: 'Студия', home: 'overview' },
  { id: 'service', label: 'Сервис', home: 'service' },
  { id: 'tools', label: 'Инструменты', home: 'tools' }
])

export const SUBNAV = Object.freeze({
  garage: [['dashboard', 'Главная'], ['builds', 'Проекты']],
  catalog: [['library', 'Детали'], ['groupsets', 'Групсеты'], ['photos', 'Фото']],
  studio: [['overview', 'Обзор'], ['compatibility', 'Конфигуратор'], ['workspace', 'Компоненты']],
  service: [],
  tools: [['tools', 'Справочники'], ['geometry', 'Geometry Lab'], ['settings', 'Настройки'], ['help', 'Справка']]
})

const ICONS = Object.freeze({
  garage: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-4v-6H8v6H4a1 1 0 0 1-1-1z"/>',
  catalog: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  studio: '<circle cx="6" cy="17" r="3.5"/><circle cx="18" cy="17" r="3.5"/><path d="M6 17l4-8h6l2 8M10 9L9 6H7M13 17l-3-8"/>',
  service: '<path d="M14.7 6.3a4 4 0 0 0-5 5L4 17v3h3l5.7-5.7a4 4 0 0 0 5-5l-2.4 2.4-2.2-.6-.6-2.2z"/>',
  tools: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'
})

export function navIcon(id) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[id] || ''}</svg>`
}

/** Определяет активный раздел и пункт внутри него по состоянию приложения. */
export function getNavState(state = {}) {
  const tab = state.currentTab
  const section = state.builderSection || 'overview'
  if (tab === 'builder') {
    if (section === 'builds') return { group: 'garage', sub: 'builds' }
    if (section === 'library') return { group: 'catalog', sub: state.libraryCategory === 'groupsets' ? 'groupsets' : 'library' }
    if (section === 'compatibility') return { group: 'studio', sub: 'compatibility' }
    if (section === 'workspace' || section === 'workspaceCategory') return { group: 'studio', sub: 'workspace' }
    return { group: 'studio', sub: 'overview' }
  }
  if (tab === 'photos') return { group: 'catalog', sub: 'photos' }
  if (tab === 'service') return { group: 'service', sub: 'service' }
  if (tab === 'tools' || tab === 'geometry' || tab === 'settings' || tab === 'help') return { group: 'tools', sub: tab }
  return { group: 'garage', sub: 'dashboard' }
}

/** Что нужно вызвать, чтобы открыть пункт: [имя функции, аргумент]. */
export function getOpenCall(sub) {
  const map = {
    dashboard: ['openAppSection', 'dashboard'],
    builds: ['openBuilderSection', 'builds'],
    library: ['openBuilderSection', 'library'],
    groupsets: ['openBuilderGroupsets'],
    photos: ['openAppSection', 'photos'],
    overview: ['openAppSection', 'builder'],
    compatibility: ['openBuilderSection', 'compatibility'],
    workspace: ['openBuilderSection', 'workspace'],
    service: ['openAppSection', 'service'],
    tools: ['openAppSection', 'tools'],
    geometry: ['openAppSection', 'geometry'],
    settings: ['openAppSection', 'settings'],
    help: ['openAppSection', 'help']
  }
  return map[sub] || map.dashboard
}

export function openNavTarget(sub, target = globalThis.window) {
  const [fn, arg] = getOpenCall(sub)
  if (target && typeof target[fn] === 'function') {
    if (arg === undefined) target[fn]()
    else target[fn](arg)
  }
}

const esc = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))

export function renderRail(active) {
  return `<div class="rail-brand"><span class="rail-logo" aria-hidden="true">${navIcon('studio')}</span><div><b>MTB Library</b><small>версия 4.0</small></div></div>` +
    NAV_ITEMS.map(item => `<button type="button" class="rail-btn" data-nav-group="${item.id}" ${item.id === active ? 'aria-current="page"' : ''}>${navIcon(item.id)}<span>${esc(item.label)}</span></button>`).join('') +
    '<div class="rail-spacer"></div>'
}

export function renderTabbar(active) {
  return '<span class="mobile-nav-indicator" aria-hidden="true"></span>' +
    NAV_ITEMS.map(item => `<button type="button" class="mobile-nav-btn ${item.id === active ? 'active' : ''}" data-app-section="${item.id}" data-nav-group="${item.id}" ${item.id === active ? 'aria-current="page"' : ''}><span class="mobile-nav-icon">${navIcon(item.id)}</span><span>${esc(item.label)}</span></button>`).join('')
}

export function renderSubnav(group, activeSub) {
  const entries = SUBNAV[group] || []
  if (!entries.length) return ''
  return entries.map(([id, label]) => `<button type="button" class="section-pill" data-nav-sub="${id}" ${id === activeSub ? 'aria-current="page"' : ''}>${esc(label)}</button>`).join('')
}

/** Подключает оболочку к DOM. Возвращает функцию sync(state). */
export function createShell({ doc = document, win = window } = {}) {
  const rail = doc.getElementById('appRail')
  const tabbar = doc.getElementById('mobileBottomNav')
  const sub = doc.getElementById('sectionNav')
  const group = id => NAV_ITEMS.find(item => item.id === id)

  function onClick(event) {
    const node = event.target && typeof event.target.closest === 'function' ? event.target : event.target?.parentElement
    if (!node) return
    const s = node.closest('[data-nav-sub]')
    if (s) { event.preventDefault(); openNavTarget(s.dataset.navSub, win); return }
    const g = node.closest('[data-nav-group]')
    if (g) { event.preventDefault(); const item = group(g.dataset.navGroup); if (item) openNavTarget(item.home, win) }
  }
  for (const el of [rail, tabbar, sub]) if (el) el.addEventListener('click', onClick)

  function placeIndicator() {
    if (!tabbar) return
    const active = tabbar.querySelector('.mobile-nav-btn.active')
    const indicator = tabbar.querySelector('.mobile-nav-indicator')
    if (!active || !indicator) return
    indicator.style.width = `${active.offsetWidth}px`
    indicator.style.transform = `translateX(${active.offsetLeft}px)`
  }

  function sync(state) {
    const nav = getNavState(state)
    if (rail) rail.innerHTML = renderRail(nav.group)
    if (tabbar) {
      const previous = tabbar.querySelector('.mobile-nav-indicator')
      const old = previous ? previous.style.transform : ''
      tabbar.innerHTML = renderTabbar(nav.group)
      const indicator = tabbar.querySelector('.mobile-nav-indicator')
      if (indicator && old) { indicator.style.transform = old; indicator.style.width = previous.style.width }
      win.requestAnimationFrame(placeIndicator)
    }
    if (sub) {
      const html = renderSubnav(nav.group, nav.sub)
      sub.innerHTML = html
      sub.hidden = !html
    }
    doc.body.dataset.navGroup = nav.group
    return nav
  }
  win.addEventListener('resize', placeIndicator, { passive: true })
  return { sync, placeIndicator }
}
