import { get, set, keys, del, saveItem, deleteItem, repository } from './database/repository.js'
    import { createMigrationService } from './database/migrations.js'
    import { createBackupService, getPhotoArchiveName, parsePhotoArchiveEntry, validateBackupManifest } from './database/backup.js'
    import { createRestoreService } from './database/restore.js'
    import { auditLibrary } from './database/audit.js'
    import { createBackupPreview } from './database/backup-preview.js'
    import { isPhotoReferencedInBuilds, clearBuildPhotoReferences, collectBuildPhotoIds } from './database/photo-references.js'
    import { ECOSYSTEM_OPTIONS, HINTS, FIELDS, TYPE_NAMES, GROUPSET_PARTS, WHEEL_PARTS, COCKPIT_PARTS, GROUP_PRESETS } from './data/catalog.js'
    import { renderCompatibilityView } from './modules/builder/compatibility-view.js'
    import { getBuildCompleteness } from './builder/completeness.js'
    import { summarizeBuild, compareBuilds } from './builder/build-insights.js'
    import { initializeBuildHistory, initializeBuildHistories, appendBuildHistory } from './builder/build-history.js'
    import { renderBuildHistory } from './modules/builder/build-history-view.js'
    import { createBuildHistoryActions } from './modules/builder/build-history-actions.js'
    import { renderBuildsView, renderBuildComparison, renderBuildInsights } from './modules/builder/projects-view.js'
    import { createBuildCoverController, hydrateBuildCoverImages } from './modules/builder/build-covers.js'
    import { renderLibraryFilters, matchesLibraryFilters } from './modules/library/filters.js'
    import { renderSavedGroupsets, renderGroupsetParts } from './modules/library/groupsets-view.js'
    import { renderProgressiveDetails } from './modules/library/progressive-details.js'
    import { toggleComparedIds, getComparablePair, renderCompareButton, renderCompareToolbar, renderDetailsComparison } from './modules/library/compare.js'
    import { renderBackupReminder } from './modules/home/backup-reminder.js'
    import { createPhotoGalleryController } from './modules/photos/screen.js'
    import { SCHEMA_VERSION, migrateRecordToV2 } from './database/schema.js'
    import { createAppState } from './core/state.js'
    import { createNavigationController } from './core/navigation.js'
    import { bindAppEvents } from './core/events.js'
    import { renderCurrentScreen } from './modules/router.js'
    import { renderToolsScreen } from './modules/tools/screen.js'
    import { renderSettingsPage as renderSettingsScreen } from './modules/settings/screen.js'
    import { renderHelpPage as renderHelpScreen } from './modules/help/screen.js'
    import { bindDashboardActions } from './modules/home/actions.js'
    import { enhanceGlassSelects } from './core/glass-controls.js'
    import { loadPhotoThumbnails } from './storage/photo-thumbnails.js'

    async function compressImage(file, maxSize = 1200) {
      if (!file || !file.type || !file.type.startsWith('image/')) throw new Error('Выберите файл изображения')
      return new Promise((resolve, reject) => {
        const img = new Image(), sourceUrl = URL.createObjectURL(file)
        img.onload = () => {
          try {
            let width = img.width, height = img.height
            if (width > height && width > maxSize) { height *= maxSize / width; width = maxSize }
            else if (height > maxSize) { width *= maxSize / height; height = maxSize }
            const canvas = document.createElement('canvas')
            canvas.width = Math.max(1, Math.round(width)); canvas.height = Math.max(1, Math.round(height))
            const ctx = canvas.getContext('2d')
            if (!ctx) throw new Error('Не удалось обработать изображение')
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Не удалось сжать изображение')), 'image/jpeg', 0.8)
          } catch (err) { reject(err) }
          finally { URL.revokeObjectURL(sourceUrl) }
        }
        img.onerror = () => { URL.revokeObjectURL(sourceUrl); reject(new Error('Файл не удалось открыть как изображение')) }
        img.src = sourceUrl
      })
    }

    let tempPhotoBlob = null;
    let removeExistingPhoto = false;
    let photoProcessingPromise = null;
    let photoSelectionToken = 0;

    // Создаёт временный URL для Blob и освобождает его после загрузки изображения.
    function setBlobImage(img, blob) {
      const objectUrl = URL.createObjectURL(blob)
      const release = () => {
        URL.revokeObjectURL(objectUrl)
        img.removeEventListener('load', release)
        img.removeEventListener('error', release)
      }
      img.addEventListener('load', release, { once: true })
      img.addEventListener('error', release, { once: true })
      img.src = objectUrl
    }

    let items = [], builds = [], groupsets = []
    const DEFAULT_WHEEL_SETUP = {
      front: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' },
      rear: { system: 'Не указано', tubeType: 'Не указано', insert: 'Не указано' }
    }
    function normalizeWheelSetup(value) {
      const source = value && typeof value === 'object' ? value : {}
      const normalizeSide = side => {
        const v = source[side] && typeof source[side] === 'object' ? source[side] : {}
        return {
          system: ['Tubeless', 'Камера'].includes(v.system) ? v.system : 'Не указано',
          tubeType: ['Бутиловая', 'TPU'].includes(v.tubeType) ? v.tubeType : 'Не указано',
          insert: ['Нет', 'Tire Insert'].includes(v.insert) ? v.insert : 'Не указано'
        }
      }
      return { front: normalizeSide('front'), rear: normalizeSide('rear') }
    }
    const migrationService = createMigrationService(repository, FIELDS, normalizeWheelSetup)
    const backupService = createBackupService(repository, FIELDS, normalizeWheelSetup)
    const restoreService = createRestoreService(repository)

    let currentBuild = {}
    let activeBuildId = null // Проект, который сейчас редактируется; null означает новую сборку
    let currentBuildItems = [] // Временный массив для деталей из загруженной сборки
    let librarySearchQuery = ''
    let libraryBrandFilter = ''
    let libraryWorkspaceFilter = 'all'
    let libraryTypeFilter = 'all'
    let comparedItemIds = []
    let compareSelectionMode = false
    const appState = createAppState({
      currentTab: 'dashboard',
      currentSubTab: 'crankset',
      libraryCategory: null,
      currentLibrarySubTab: 'crankset',
      builderSection: 'overview',
      workspaceCategoryType: null
    })
    let currentPresetKey = null, editingId = null, saveNewComponentToLibrary = false
    const main = document.getElementById('main'), subTabsEl = document.getElementById('subTabs')

    async function load() {
      document.documentElement.style.setProperty('--glass-blur', `${Number(localStorage.getItem('mtb_glass_blur') || 24)}px`)
      document.documentElement.style.setProperty('--glass-glow', String(Number(localStorage.getItem('mtb_glass_glow') || 38) / 100))
      const migrationResult = await migrationService.runMigrations()
      const legacy = migrationResult.legacy
      if (legacy.migrated && (legacy.items || legacy.builds || legacy.groupsets)) {
        alert('Старые данные перенесены в новую структуру базы данных.')
      }

      const allKeys = await keys()
      const itemKeys = allKeys.filter(k => typeof k === 'string' && k.startsWith('item_'))
      items = await Promise.all(itemKeys.map(k => get(k)))
      for (const item of items) {
        if (item && (item.ecosystem === 'SRAM Eagle' || item.ecosystem === 'SRAM Eagle (классика / AXS)')) {
          item.ecosystem = 'SRAM Eagle (общая платформа)'
          await saveItem(item)
        }
      }
      items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))

      const historyState = initializeBuildHistories((await get('mbtb_builds')) || [])
      builds = historyState.builds
      if (historyState.changed) await saveBuilds()
      groupsets = (await get('mbtb_groupsets')) || []
      currentBuild = (await get('mbtb_current_build')) || {}
      if (!currentBuild || typeof currentBuild !== 'object' || Array.isArray(currentBuild)) currentBuild = {}
      currentBuild.wheelSetup = normalizeWheelSetup(currentBuild.wheelSetup)
      currentBuildItems = (await get('mbtb_current_build_items')) || []
      if (!Array.isArray(currentBuildItems)) currentBuildItems = []
      if (!currentBuild || typeof currentBuild !== 'object' || Array.isArray(currentBuild)) currentBuild = {}

      render()
    }

    async function deleteItemFromDb(id) { await deleteItem(id) }
    async function saveBuilds() { await set('mbtb_builds', builds) }

    // Перед окончательным удалением детали обновляем снимки всех сохранённых сборок.
    // Тогда после удаления сборка сохранит последнюю версию детали, а не первоначальную.
    async function preserveLatestItemInBuildSnapshots(item) {
      if (!item || !item.id) return false
      let changed = false
      for (const build of builds) {
        if (!build || !build.data) continue
        for (const [slot, snapshot] of Object.entries(build.data)) {
          if (snapshot && snapshot.id === item.id) {
            build.data[slot] = { ...item }
            changed = true
          }
        }
      }
      if (changed) await saveBuilds()
      return changed
    }
    async function saveGroupsets() { await set('mbtb_groupsets', groupsets) }

    // Сравниваем снимок сборки с актуальной деталью библиотеки.
    // Служебные флаги рабочего пространства не считаются изменением характеристик.
    function stableBuildValue(value) {
      if (Array.isArray(value)) return value.map(stableBuildValue)
      if (!value || typeof value !== 'object') return value
      const result = {}
      Object.keys(value).sort().forEach(key => {
        if (['isSaved', 'inWorkspace', '_buildStatus', '_buildSnapshot'].includes(key)) return
        result[key] = stableBuildValue(value[key])
      })
      return result
    }

    function getBuildItemState(snapshot) {
      if (!snapshot || !snapshot.id) return { status: 'unknown', live: null }
      const live = items.find(item => item.id === snapshot.id) || null
      if (!live) return { status: 'deleted', live: null }
      const same = JSON.stringify(stableBuildValue(snapshot)) === JSON.stringify(stableBuildValue(live))
      return { status: same ? 'current' : 'changed', live }
    }

    function getBuildItemStateLabel(snapshot) {
      const state = getBuildItemState(snapshot)
      if (state.status === 'deleted') return '<span style="color:var(--muted);">Деталь удалена — сохранён снимок</span>'
      if (state.status === 'changed') return '<span style="color:var(--accent);">Деталь изменилась после сохранения</span>'
      if (state.status === 'current') return '<span style="color:var(--ok);">Актуальная деталь</span>'
      return '<span style="color:var(--muted);">Состояние не определено</span>'
    }

    function esc(s) { return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }
    function getEffectiveEcosystem(item) {
      if (!item || !item.ecosystem || item.ecosystem === 'Не указано') return null
      const eco = item.ecosystem
      if (eco === 'SRAM Eagle (классика / AXS)' || eco === 'SRAM Eagle') return 'SRAM Eagle (общая платформа)'
      if (eco === 'SRAM Eagle (механика)' || eco === 'SRAM Eagle AXS') return 'SRAM Eagle (общая платформа)'
      if (eco === 'SRAM Transmission' || eco === 'SRAM Eagle Transmission (T-Type, UDH)') return 'SRAM Eagle Transmission (T-Type, UDH)'
      if (eco === 'Shimano HG' || eco === 'Shimano HG (Deore / XT)') return 'Shimano HG (Deore / XT)'
      if (eco === 'Другое / Своё') return item.customEcosystem || 'Своё'
      return eco
    }

    // Удаляем фото только если на него не ссылаются библиотека или сохранённые сборки.
    async function cleanupOrphanPhotos(photoId, excludeItemId = null) {
      if (!photoId) return
      const usedByLibrary = items.some(i => i && i.id !== excludeItemId && i.photoId === photoId)
      const usedByBuild = isPhotoReferencedInBuilds(builds, photoId)
      const usedByCurrentBuild = currentBuildItems.some(item => item && item.photoId === photoId)
      if (!usedByLibrary && !usedByBuild && !usedByCurrentBuild) await del(`photo_${photoId}`)
    }

    // Полностью удаляем фото и очищаем все сохранённые ссылки на него.
    async function removePhotoEverywhere(photoId) {
      if (!photoId) return
      for (const item of items) {
        if (item && item.photoId === photoId) {
          item.photoId = null
          await saveItem(item)
        }
      }
      const buildsChanged = clearBuildPhotoReferences(builds, photoId)
      if (buildsChanged) await saveBuilds()
      let currentChanged = false
      for (const snapshot of currentBuildItems) {
        if (snapshot && snapshot.photoId === photoId) {
          snapshot.photoId = null
          currentChanged = true
        }
      }
      if (currentChanged) await set('mbtb_current_build_items', currentBuildItems)
      await del(`photo_${photoId}`)
    }

    function updatePageChrome() {
      const inLibrary = !!appState.libraryCategory
      const inPhotos = appState.currentTab === 'photos' && !inLibrary
      if (!inPhotos || inLibrary) releasePhotoGalleryUrls()
      document.getElementById('mainTabs').style.display = 'none'
      subTabsEl.style.display = 'none'
      main.classList.toggle('wide-gallery', inPhotos)
      main.classList.toggle('dashboard-main', appState.currentTab === 'dashboard' && !inLibrary)
      document.body.classList.toggle('app-at-home', appState.currentTab === 'dashboard')
    }

    function getRenderContext() {
      return {
        appState, subTabsEl, main,
        groupParts: GROUPSET_PARTS, wheelParts: WHEEL_PARTS, cockpitParts: COCKPIT_PARTS,
        typeNames: TYPE_NAMES, fields: FIELDS, renderLibraryList, renderDashboard,
        renderWorkspaceCategories, renderHelpPage, renderSubTabs, renderGroupsetTab,
        renderListInto, renderCompat, renderWorkspaceCategory, render
      }
    }

    function syncMobileNavigation() {
      const active = appState.currentTab === 'builder' ? 'builder' : appState.currentTab
      const buttons = [...document.querySelectorAll('.mobile-nav-btn')]
      buttons.forEach(button => {
        const selected = button.dataset.appSection === active
        button.classList.toggle('active', selected)
        if (selected) button.setAttribute('aria-current', 'page')
        else button.removeAttribute('aria-current')
      })
      const index = buttons.findIndex(button => button.dataset.appSection === active)
      const indicator = document.querySelector('.mobile-nav-indicator')
      if (indicator && index >= 0) {
        const selectedButton = buttons[index]
        indicator.style.width = `${selectedButton.offsetWidth}px`
        indicator.style.transform = `translateX(${selectedButton.offsetLeft - 7}px)`
      }
    }

    window.addEventListener('resize', syncMobileNavigation, { passive:true })

    function attachBuilderNavigation() {
      const nav = document.createElement('nav')
      nav.className = 'builder-subnav builder-studio-nav glass-surface'
      nav.setAttribute('aria-label', 'Разделы сборщика')
      const active = appState.builderSection || 'overview'
      nav.innerHTML = `
        <div class="builder-nav-label"><span class="builder-nav-label-dot"></span><span>BUILD STUDIO</span></div>
        <button type="button" class="builder-subnav-btn ${active === 'overview' ? 'active' : ''}" onclick="window.openAppSection('builder')"><span>⌂</span> Обзор</button>
        <button type="button" class="builder-subnav-btn ${active === 'compatibility' || active === 'workspace' || active === 'workspaceCategory' ? 'active' : ''}" onclick="window.openBuilderSection('compatibility')"><span>◈</span> Конфигуратор</button>
        <button type="button" class="builder-subnav-btn ${active === 'library' ? 'active' : ''}" onclick="window.openBuilderSection('library')"><span>▤</span> Каталог деталей</button>
        <button type="button" class="builder-subnav-btn ${active === 'builds' ? 'active' : ''}" onclick="window.openBuilderSection('builds')"><span>▣</span> Проекты</button>`
      main.prepend(nav)
    }

    function renderBuilderLanding() {
      const activeParts = new Map()
      for (const item of [...items, ...currentBuildItems]) {
        if (item && item.inWorkspace) activeParts.set(item.id, item)
      }
      const savedCount = items.filter(item => item && item.isSaved).length
      const workspaceCount = activeParts.size
      const buildItemsById = new Map([...items, ...currentBuildItems].filter(Boolean).map(item => [item.id, item]))
      const landingParts = Object.fromEntries(['frame','fork','rearShock','crank','bb','cassette','rder','shifter','chain','fBrake','rBrake','fRotor','rRotor','fHub','rHub','fRim','rRim','fTire','rTire','handlebar','stem','grips','headset'].map(key => [key, buildItemsById.get(currentBuild?.[key]) || null]))
      const landingCompleteness = getBuildCompleteness(landingParts)
      const recentItems = [...items].filter(item => item && item.isSaved).sort((a,b) => (b.createdAt || b.updatedAt || 0) - (a.createdAt || a.updatedAt || 0)).slice(0,3)
      const systems = [
        { title:'Рама и подвеска', subtitle:'Основа велосипеда и контроль хода', icon:'01', types:['frame','fork','rearShock'] },
        { title:'Групсет', subtitle:'Все компоненты трансмиссии в одной категории', icon:'02', types:['groupset'] },
        { title:'Тормозная система', subtitle:'Контроль скорости и тормозные узлы', icon:'03', types:['frontBrake','rearBrake','rotor'] },
        { title:'Колёса', subtitle:'Втулки, обода и покрышки', icon:'04', types:['hub','rim','tire'] },
        { title:'Кокпит', subtitle:'Управление и посадка', icon:'05', types:['handlebar','stem','grips','headset'] }
      ]
      const recentHtml = recentItems.length ? recentItems.map(item => `<button type="button" class="builder-recent-item" onclick="window.openLibraryCategory('${GROUPSET_PARTS.includes(item.type) ? 'groupset' : item.type}')"><span class="builder-recent-mark">${(TYPE_NAMES[item.type] || 'Д').slice(0,1)}</span><span class="builder-recent-copy"><strong>${esc(item.brand || 'Компонент')} ${esc(item.model || '')}</strong><small>${esc(TYPE_NAMES[item.type] || 'Деталь')}</small></span><span class="builder-recent-arrow">↗</span></button>`).join('') : `<div class="builder-recent-empty">Сохранённые компоненты появятся здесь. Добавь первую деталь в каталог.</div>`
      main.innerHTML = `
        <div class="builder-landing builder-studio">
          <section class="builder-hero builder-studio-hero">
            <div class="builder-hero-copy">
              <div class="builder-hero-kicker"><span></span> MTB LIBRARY / BUILD STUDIO</div>
              <div class="builder-hero-overline">ТВОЯ МАСТЕРСКАЯ</div>
              <h2>Собери велосипед.<br><em>Продумай каждую деталь.</em></h2>
              <p>Подбирай компоненты, собирай конфигурации и следи за совместимостью в одном техническом пространстве.</p>
              <div class="builder-hero-actions">
                <button type="button" class="builder-primary-action" onclick="window.openBuilderSection('compatibility')"><span>◈</span> Открыть конфигуратор <b>↗</b></button>
                <button type="button" class="builder-secondary-action" onclick="window.openBuilderSection('library')">Перейти к каталогу <span>→</span></button>
              </div>
            </div>
            <div class="builder-hero-art" aria-hidden="true">
              <div class="builder-art-orbit builder-art-orbit-one"></div><div class="builder-art-orbit builder-art-orbit-two"></div>
              <div class="builder-art-code">FRAME / DRIVE / CONTROL</div>
              <img class="builder-enduro-bike" src="./assets/enduro-bike.webp" alt="Тёмный двухподвесный эндуро-MTB в профиль" loading="lazy" decoding="async" fetchpriority="low">
              <div class="builder-art-caption"><span>DESIGNED TO FIT</span><b>01 — 05</b></div>
            </div>
            <div class="builder-hero-index">01 <span>/</span> BUILD WORKSPACE</div>
          </section>

          <section class="builder-stats-row" aria-label="Статистика сборщика">
            <div class="builder-stat-card"><span class="builder-stat-icon">▤</span><div><strong>${savedCount}</strong><small>деталей в каталоге</small></div><span class="builder-stat-note">LIBRARY</span></div>
            <div class="builder-stat-card"><span class="builder-stat-icon">◈</span><div><strong>${workspaceCount}</strong><small>деталей на рабочем столе</small></div><span class="builder-stat-note">ACTIVE</span></div>
            <div class="builder-stat-card"><span class="builder-stat-icon">▣</span><div><strong>${builds.length}</strong><small>сохранённых проектов</small></div><span class="builder-stat-note">GARAGE</span></div>
          </section>

          <section class="builder-current-config glass-surface">
            <div class="builder-current-copy"><div class="builder-section-kicker">ТЕКУЩАЯ РАБОТА <span>·</span> CONFIGURATION</div><h3>Твоя сборка</h3><p>Открой конфигуратор, выбери детали из каталога и проверь, насколько они подходят друг другу.</p>
              <div class="builder-config-progress"><span><i style="width:${landingCompleteness.percent}%"></i></span><small>${landingCompleteness.selected} из ${landingCompleteness.total} обязательных позиций заполнено</small></div>
            </div>
            <div class="builder-current-actions"><button type="button" class="builder-config-button" onclick="window.openBuilderSection('compatibility')">Продолжить сборку <span>↗</span></button><button type="button" class="builder-config-link" onclick="window.openBuilderSection('builds')">Открыть сохранённые проекты</button></div>
            <div class="builder-current-watermark" aria-hidden="true">MTB</div>
          </section>

          <section class="builder-systems-section">
            <div class="builder-section-heading"><div><div class="builder-section-kicker">COMPONENT MAP / 05 SYSTEMS</div><h3>Системы велосипеда</h3><p>Каталог разбит по узлам велосипеда — открой нужную систему и найди конкретную деталь.</p></div><button type="button" class="builder-text-link" onclick="window.openBuilderSection('library')">Весь каталог <span>↗</span></button></div>
            <div class="builder-systems-grid">${systems.map(system => {
              const count = system.types.reduce((sum,type) => sum + (type === 'groupset' ? items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.isSaved).length : items.filter(item => item && item.type === type && item.isSaved).length), 0)
              const rows = system.types.map(type => {
                const qty = type === 'groupset' ? items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.isSaved).length : items.filter(item => item && item.type === type && item.isSaved).length
                const label = type === 'groupset' ? 'Групсет' : (TYPE_NAMES[type] || type)
                return `<button type="button" class="builder-system-row" data-open-category="${type}"><span class="builder-type-symbol">${(label || '•').slice(0,1)}</span><span class="builder-type-name">${esc(label)}</span><span class="builder-type-count">${qty}</span><span class="builder-type-arrow">↗</span></button>`
              }).join('')
              return `<article class="builder-system-card glass-surface"><div class="builder-system-card-head"><span class="builder-system-index">${system.icon}</span><div><h4>${system.title}</h4><p>${system.subtitle}</p></div><span class="builder-system-total">${count}</span></div><div class="builder-system-rows">${rows}</div></article>`
            }).join('')}</div>
          </section>

          <section class="builder-lower-grid">
            <div class="builder-recent-panel glass-surface"><div class="builder-panel-heading"><div><div class="builder-section-kicker">RECENT PARTS</div><h3>Недавно добавлено</h3></div><button type="button" class="builder-text-link" onclick="window.openBuilderSection('library')">Каталог <span>↗</span></button></div><div class="builder-recent-list">${recentHtml}</div></div>
            <div class="builder-garage-panel glass-surface"><div class="builder-garage-mark">▣</div><div class="builder-section-kicker">YOUR GARAGE</div><h3>Проекты и группсеты</h3><p>Сохраняй готовые конфигурации, возвращайся к ним и загружай наборы компонентов в сборку.</p><div class="builder-garage-actions"><button type="button" onclick="window.openBuilderSection('builds')">Мои проекты <span>↗</span></button><button type="button" onclick="window.openBuilderGroupsets()">Групсеты <span>↗</span></button></div></div>
          </section>
          <footer class="builder-studio-footer"><span>MTB LIBRARY / BUILD STUDIO</span><span>COMPONENTS · FITMENT · PROJECTS</span></footer>
        </div>`
      main.querySelectorAll('[data-open-category]').forEach(button => button.addEventListener('click', () => window.openLibraryCategory(button.dataset.openCategory)))
    }

    function renderBuilderView() {
      const outerTab = appState.currentTab
      const section = appState.builderSection || 'overview'
      appState.libraryCategory = section === 'library' && !appState.libraryCategory ? 'root' : appState.libraryCategory

      if (section === 'overview') {
        appState.libraryCategory = null
        renderBuilderLanding()
      } else if (section === 'compatibility') {
        appState.libraryCategory = null
        appState.currentTab = 'compat'
        appState.builderSection = 'compatibility'
        renderCurrentScreen(getRenderContext())
        const compatView = main.querySelector('.compat')
        const heading = `<section class="builder-inner-heading"><div><div class="builder-section-kicker">BUILD CONFIGURATOR / LIVE CHECK</div><h2>Конфигуратор</h2><p>Выбирай компоненты для велосипеда. Сборщик проверит стандарты и покажет, где стоит обратить внимание на совместимость.</p></div><button type="button" class="builder-config-button" onclick="window.openBuilderSection('library')">＋ Каталог деталей <span>↗</span></button></section>`
        if (compatView) compatView.insertAdjacentHTML('beforebegin', heading)
        else main.insertAdjacentHTML('afterbegin', heading)
      } else if (section === 'library') {
        if (!appState.libraryCategory) appState.libraryCategory = 'root'
        renderCurrentScreen(getRenderContext())
      } else if (section === 'builds') {
        appState.libraryCategory = null
        renderBuilds()
      } else if (section === 'workspace') {
        appState.libraryCategory = null
        appState.currentTab = 'components'
        renderCurrentScreen(getRenderContext())
      } else if (section === 'workspaceCategory') {
        appState.libraryCategory = null
        appState.currentTab = appState.workspaceCategoryType || 'frame'
        renderCurrentScreen(getRenderContext())
      } else {
        appState.libraryCategory = null
        appState.currentTab = 'compat'
        renderCurrentScreen(getRenderContext())
      }

      appState.currentTab = outerTab
      attachBuilderNavigation()
    }

    function renderSettingsPage() {
      renderSettingsScreen({ main, QUICK_ACTIONS, HOME_CARDS, getQuickActions, getMobileHomeCards, onOpenExport: () => window.openMenuSection('export') })
    }

    let lastScreenTransitionKey = ''
    let pendingScreenAnimation = false
    function animateMainScreen() {
      main.classList.remove('screen-enter')
      void main.offsetWidth
      main.classList.add('screen-enter')
      main.addEventListener('animationend', () => main.classList.remove('screen-enter'), { once:true })
    }
    function showFatal() {
      main.innerHTML = `
        <section class="card" role="alert">
          <h2>Не удалось отобразить страницу</h2>
          <p>Произошла ошибка интерфейса. Обнови страницу. Данные импорта не были подтверждены.</p>
        </section>
      `
    }

    function render() {
      const transitionKey = `${appState.currentTab}:${appState.builderSection || ''}:${appState.libraryCategory || ''}`
      const shouldAnimateScreen = !!lastScreenTransitionKey && transitionKey !== lastScreenTransitionKey
      lastScreenTransitionKey = transitionKey
      pendingScreenAnimation = shouldAnimateScreen
      updatePageChrome()
      if (appState.currentTab === 'builder') {
        renderBuilderView()
      } else if (appState.currentTab === 'tools') {
        subTabsEl.style.display = 'none'
        renderToolsScreen({ main, onOpenTorque: () => document.getElementById('torqueDialog').showModal() })
      } else if (appState.currentTab === 'settings') {
        subTabsEl.style.display = 'none'
        renderSettingsPage()
      } else if (appState.currentTab === 'photos') {
        subTabsEl.style.display = 'none'
        renderPhotoGallery()
      } else {
        renderCurrentScreen(getRenderContext())
      }
      enhanceGlassSelects(document)
      syncMobileNavigation()
      if (pendingScreenAnimation && appState.currentTab !== 'photos') {
        animateMainScreen()
        pendingScreenAnimation = false
      }
    }

function renderWorkspaceCategories() {
      const groups = [
        { title: 'Основное', types: ['frame','fork','rearShock'] },
        { title: 'Групсет', types: ['groupset'] },
        { title: 'Тормоза', types: ['frontBrake','rearBrake','rotor'] },
        { title: 'Колёса', types: ['hub','rim','tire'] },
        { title: 'Рулевое', types: ['handlebar','stem','grips','headset'] }
      ]
      main.innerHTML = `<div style="padding-top:22px;"><button class="btn-back" onclick="window.openBuilderSection('library')" style="margin-bottom:14px;">← В каталог деталей</button><div class="card"><h2 style="margin:0 0 5px;">Рабочий стол компонентов</h2><div class="meta">Рабочий стол: детали, которые участвуют в сборке</div></div>${groups.map(group => `<section class="card"><h3>${group.title}</h3><div class="dash-menu-grid" style="padding:8px 0 0;">${group.types.filter(type => type === 'groupset' || FIELDS[type]).map(type => { const count = type === 'groupset' ? items.filter(item => GROUPSET_PARTS.includes(item.type) && item.inWorkspace).length : items.filter(item => item.type === type && item.inWorkspace).length; return `<button class="dash-menu-card" onclick="window.openWorkspaceCategory('${type}')"><span class="dash-menu-icon">${({frame:'🚲',fork:'🪝',rearShock:'🌀',crankset:'⚙️',bottomBracket:'🔩',cassette:'⚙️',rearDerailleur:'⚙️',shifter:'🎛',chain:'⛓',frontBrake:'🛑',rearBrake:'🛑',rotor:'💿',hub:'🛞',rim:'⭕',tire:'🛞',handlebar:'🛞',stem:'🔧',grips:'✊',headset:'🧭'})[type] || '📦'}</span><strong>${esc(type === 'groupset' ? 'Групсет' : (TYPE_NAMES[type] || type))}</strong><span>${count} на рабочем столе</span></button>` }).join('')}</div></section>`).join('')}</div>`
    }

    function renderWorkspaceCategory(type) {
      if (type === 'groupset') {
        const parts = items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.inWorkspace)
        main.innerHTML = `<div style="padding-top:22px;"><button class="btn-back" onclick="window.openMenuSection('components')" style="margin-bottom:14px;">← Ко всем компонентам</button><div class="card" style="margin-bottom:14px;"><h2>Групсет</h2><div class="meta">Все детали трансмиссии на рабочем столе</div></div>${parts.map(item => `<article class="builder-project-card glass-surface"><h3>${esc(item.brand || '')} ${esc(item.model || '')}</h3><p>${esc(TYPE_NAMES[item.type] || item.type)}</p><button class="builder-add-part-btn" onclick="window.editItem('${item.id}')">Изменить</button></article>`).join('') || '<div class="empty">На рабочем столе пока нет деталей группсета.</div>'}</div>`
        return
      }
      main.innerHTML = `<div style="padding-top:22px;"><button class="btn-back" onclick="window.openMenuSection('components')" style="margin-bottom:14px;">← Ко всем компонентам</button><div class="card" style="margin-bottom:14px;"><h2 style="margin:0 0 4px;">${esc(TYPE_NAMES[type] || type)}</h2><div class="meta">Компоненты на рабочем столе</div></div><div id="workspaceCategoryList"></div></div>`
      renderListInto(document.getElementById('workspaceCategoryList'), type)
    }

    window.openWorkspaceCategory = (type) => { if (type !== 'groupset' && !FIELDS[type]) return; appState.libraryCategory = null; appState.builderSection = 'workspaceCategory'; appState.workspaceCategoryType = type; appState.currentTab = 'builder'; render() }

    const QUICK_ACTIONS = {
      addComponent: { title: 'Добавить компонент', description: 'Новая деталь в библиотеку', icon: '＋', action: "window.quickAddComponent()" },
      builder: { title: 'Открыть сборщик', description: 'Настроить велосипед', icon: '⚙', action: "window.openAppSection('builder')" },
      builds: { title: 'Проекты сборщика', description: 'Сохранённые конфигурации', icon: '▣', action: "window.openBuilderSection('builds')" },
      photos: { title: 'Галерея фото', description: 'Фотографии компонентов', icon: '▧', action: "window.openAppSection('photos')" },
      tools: { title: 'Инструменты', description: 'Советы и техническая база', icon: '⌁', action: "window.openAppSection('tools')" },
      library: { title: 'Каталог деталей', description: 'Подбор и характеристики', icon: '▤', action: "window.openBuilderSection('library')" },
      backup: { title: 'Резервная копия', description: 'Экспорт и импорт данных', icon: '⇅', action: "window.openMenuSection('export')" }
    }
    const HOME_CARDS = [
      { id: 'builder', title: 'Сборщик', description: 'Сборка велосипеда и проверка совместимости', icon: '⚙', action: "window.openAppSection('builder')" },
      { id: 'photos', title: 'Фото', description: 'Галерея фотографий компонентов', icon: '▧', action: "window.openAppSection('photos')" },
      { id: 'tools', title: 'Инструменты', description: 'Советы, расчёты и техническая база', icon: '⌁', action: "window.openAppSection('tools')" },
      { id: 'torque', title: 'Моменты затяжки', description: 'Справочные значения и предупреждения', icon: '🔩', action: "window.openMenuSection('torque')" },
      { id: 'backup', title: 'Резервная копия', description: 'Сохранить или восстановить данные', icon: '⇅', action: "window.openMenuSection('export')" },
      { id: 'help', title: 'Справка', description: 'Как пользоваться MTB Library', icon: 'ⓘ', action: "window.openAppSection('help')" }
    ]
    function getQuickActions() {
      try {
        const saved = JSON.parse(localStorage.getItem('mtb_quick_actions') || 'null')
        if (Array.isArray(saved) && saved.length === 3 && new Set(saved).size === 3 && saved.every(key => QUICK_ACTIONS[key])) return saved
      } catch (error) {
        console.warn('[MTB Library] Не удалось прочитать быстрые действия из localStorage; используются значения по умолчанию.', error)
      }
      return ['addComponent', 'builder', 'builds']
    }
    function getMobileHomeCards() {
      const fallback = ['builder', 'photos', 'tools', 'torque', 'backup', 'help']
      try {
        const saved = JSON.parse(localStorage.getItem('mtb_mobile_home_cards') || 'null')
        if (Array.isArray(saved) && saved.length <= 6 && new Set(saved).size === saved.length && saved.every(id => HOME_CARDS.some(card => card.id === id))) return saved
      } catch (error) {
        console.warn('[MTB Library] Не удалось прочитать настройки главной страницы из localStorage; используются значения по умолчанию.', error)
      }
      return fallback
    }

    function backupReminderHtml() {
      let lastBackup = 0
      try { lastBackup = Number(localStorage.getItem('mtb_last_full_backup_at') || 0) } catch (error) { console.warn('[MTB Library] Не удалось прочитать дату резервной копии', error) }
      return renderBackupReminder(lastBackup)
    }

    function renderDashboard() {
      main.classList.add('dashboard-main')
      const savedCount = items.filter(item => item && item.isSaved).length
      const latestBuild = [...builds].sort((a,b) => (b.date || 0) - (a.date || 0))[0]
      const recentItems = [...items].sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0,3)
      const recentHtml = recentItems.length ? recentItems.map(item => `<div class="dash-recent-row"><span class="dash-dot"></span><div><strong>${esc(item.brand || 'Компонент')} ${esc(item.model || '')}</strong><small>${esc(TYPE_NAMES[item.type] || 'Деталь')} · ${item.isSaved ? 'В библиотеке' : 'Черновик'}</small></div></div>`).join('') : `<div class="dash-empty">Пока нет компонентов. Добавленные детали появятся здесь.</div>`
      const quickHtml = getQuickActions().map(key => { const item = QUICK_ACTIONS[key]; return `<button type="button" data-dashboard-action="${key}"><span class="quick-ico">${item.icon}</span><span><strong>${item.title}</strong><small>${item.description}</small></span></button>` }).join('')
      const cards = window.matchMedia && window.matchMedia('(max-width: 720px), (max-width: 900px) and (orientation: portrait) and (pointer: coarse), (max-width: 1000px) and (max-height: 560px) and (pointer: coarse)').matches ? getMobileHomeCards().map(id => HOME_CARDS.find(card => card.id === id)).filter(Boolean) : HOME_CARDS
      main.innerHTML = `
        <div class="dashboard">
          <div class="dash-build-marker">MTB LIBRARY 3.4.0 · STAGE 3.4 · BUILD COMPLETENESS</div>
          <section class="dash-welcome"><div><div class="dash-eyebrow">Твоя техническая мастерская</div><h2>Всё для твоего MTB<br>в одном пространстве.</h2><p>Сборка, детали, фотографии, расчёты и полезные знания — без разрозненных разделов.</p></div><div class="dash-version">MTB LIBRARY · WORKSPACE</div></section>
          ${backupReminderHtml()}
          <section class="dash-quick" aria-label="Быстрые действия">${quickHtml}</section>
          <div class="dash-layout">
            <section>
              <div class="dash-panel"><div class="dash-panel-head"><div><div class="dash-panel-title">Рабочие разделы</div><div class="dash-panel-sub">Основные возможности приложения</div></div><span class="dash-pill">${cards.length} разделов</span></div>
                <div class="dash-menu-grid">${cards.map(card => `<button class="dash-menu-card" type="button" data-dashboard-action="${card.id}"><span class="dash-menu-icon">${card.icon}</span><strong>${card.title}</strong><span>${card.description}</span></button>`).join('')}</div>
              </div>
              <div class="dash-panel"><div class="dash-panel-head"><div><div class="dash-panel-title">Последний проект</div><div class="dash-panel-sub">Быстрое продолжение работы</div></div><button class="dash-project-link" onclick="window.openBuilderSection('builds')">Все проекты ↗</button></div>
                ${latestBuild ? `<article class="dash-project"><div class="dash-project-visual" data-dashboard-build-cover="${esc(latestBuild.id)}">${latestBuild.coverPhotoId ? `<img alt="Обложка сборки" data-cover-photo="${esc(latestBuild.coverPhotoId)}">` : '<span class="build-cover-placeholder" aria-hidden="true"><strong>MTB</strong><small>BUILD COVER</small></span>'}</div><div class="dash-project-info"><div><strong>${esc(latestBuild.name)}</strong><small>Сохранённая сборка · ${new Date(latestBuild.date || Date.now()).toLocaleDateString('ru-RU')}</small></div><button class="dash-project-link" onclick="window.openBuildDetails('${latestBuild.id}')">Открыть →</button></div></article>` : `<div class="dash-empty">Сохранённых сборок пока нет. Создай конфигурацию в Сборщике.</div>`}
                <div class="dash-stats"><div class="dash-stat"><b>${items.length}</b><span>Компоненты</span></div><div class="dash-stat"><b>${builds.length}</b><span>Сборки</span></div><div class="dash-stat"><b>${savedCount}</b><span>В библиотеке</span></div></div>
              </div>
            </section>
            <aside>
              <div class="dash-panel"><div class="dash-panel-head"><div><div class="dash-panel-title">Недавние компоненты</div><div class="dash-panel-sub">Последние добавленные детали</div></div><span class="dash-pill">${recentItems.length} записи</span></div><div class="dash-recent">${recentHtml}</div></div>
              <div class="dash-panel"><div class="dash-panel-head"><div><div class="dash-panel-title">Быстрый переход</div><div class="dash-panel-sub">Дополнительные действия</div></div></div><div class="dash-side-list">
                <button class="dash-side-item" onclick="window.openBuilderSection('workspace')"><span class="dash-side-icon">▦</span><span><strong>Рабочий стол деталей</strong><small>Компоненты текущей сборки</small></span><span class="dash-side-arrow">›</span></button>
                <button class="dash-side-item" onclick="window.openAppSection('tools')"><span class="dash-side-icon">⌁</span><span><strong>Основы и техническая база</strong><small>Советы и справочные материалы</small></span><span class="dash-side-arrow">›</span></button>
                <button class="dash-side-item" onclick="window.openMenuSection('export')"><span class="dash-side-icon">⇅</span><span><strong>Резервная копия</strong><small>Экспорт и импорт данных</small></span><span class="dash-side-arrow">›</span></button>
              </div></div>
            </aside>
          </div>
          <footer class="dash-footer"><span>MTB LIBRARY · YOUR MTB WORKSPACE</span><span>Данные хранятся на этом устройстве</span></footer>
        </div>`
      hydrateBuildCoverImages(main, get, setBlobImage).catch(error => console.warn('[MTB Library] Не удалось загрузить обложку главного экрана', error))
      bindDashboardActions(main, {
        addComponent: () => window.quickAddComponent(),
        builder: () => window.openAppSection('builder'),
        builds: () => window.openBuilderSection('builds'),
        photos: () => window.openAppSection('photos'),
        tools: () => window.openAppSection('tools'),
        library: () => window.openBuilderSection('library'),
        backup: () => window.openMenuSection('export'),
        torque: () => window.openMenuSection('torque'),
        help: () => window.openAppSection('help')
      })
    }

    window.goDashboardSection = (section) => { appState.libraryCategory = null; appState.currentTab = 'dashboard'; render() }
    window.quickAddComponent = () => {
      const select = document.getElementById('quickAddType')
      if (!select.options.length || select.options.length === 1) {
        select.innerHTML = '<option value="">Выбери категорию</option>' + Object.keys(FIELDS).map(key => `<option value="${key}">${esc(TYPE_NAMES[key] || key)}</option>`).join('')
      }
      enhanceGlassSelects(document)
      document.getElementById('quickAddDialog').showModal()
    }
    document.getElementById('quickAddForm').onsubmit = (event) => {
      event.preventDefault()
      const type = document.getElementById('quickAddType').value
      if (!type || !FIELDS[type]) return
      document.getElementById('quickAddDialog').close()
      appState.libraryCategory = null; appState.currentTab = 'builder'; appState.builderSection = 'workspaceCategory'; appState.workspaceCategoryType = type; editingId = null; form.reset(); formType.value = type
      document.getElementById('dialogTitle').textContent = 'Добавить: ' + (TYPE_NAMES[type] || type)
      buildFormFields(type); enhanceGlassSelects(document); dialog.showModal()
    }

function renderHelpPage() {
      renderHelpScreen({ main })
    }

    window.openHelpSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

    function renderSubTabs(partsList) {
      subTabsEl.innerHTML = partsList.map(p => `<button class="sub-tab ${appState.currentSubTab === p ? 'active' : ''}" data-sub="${p}">${TYPE_NAMES[p]}</button>`).join('')
      subTabsEl.querySelectorAll('.sub-tab').forEach(btn => { btn.onclick = () => { appState.currentSubTab = btn.dataset.sub; render() } })
    }

    function renderGroupsetTab() {
      main.innerHTML = `
        <div style="display:flex; gap:8px; margin-bottom:12px;">
          <select id="presetSelect" class="preset-select" style="flex:1; margin:0;">
            <option value="">➕ Добавить пресет…</option>
            ${Object.entries(GROUP_PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.label)}</option>`).join('')}
            ${groupsets.length ? `<optgroup label="Мои наборы">${groupsets.map(g => `<option value="custom_${g.id}">${esc(g.name)}</option>`).join('')}</optgroup>` : ''}
          </select>
          <button class="btn-primary" onclick="window.saveCurrentGroupset()" style="white-space:nowrap;">📦 Собрать свой</button>
        </div>
        <div id="listContainer"></div>
      `
      document.getElementById('presetSelect').onchange = async (e) => {
        const key = e.target.value; e.target.value = ''
        if (!key) return
        if (key.startsWith('custom_')) {
          const gs = groupsets.find(g => g.id === key.replace('custom_', ''))
          if (gs) {
            for (const id of gs.partIds) {
              const it = items.find(i => i.id === id)
              if (it) { it.inWorkspace = true; await saveItem(it) }
            }
            render()
          }
        } else { openPresetDialog(key) }
      }
      renderListInto(document.getElementById('listContainer'), appState.currentSubTab)
    }

    function renderListInto(container, type) {
      let list = items.filter(i => i.type === type && i.inWorkspace)
      if (['hub', 'rim', 'tire', 'rotor'].includes(type)) list.sort((a, b) => (a.position || '').localeCompare(b.position || ''))

      if (!list.length) {
        const icons = { frame: '🚲', fork: '🪝', crankset: '⚙️', bottomBracket: '🔩', cassette: '⚙️', rearDerailleur: '⚙️', shifter: '🎛', chain: '⛓', frontBrake: '🛑', rearBrake: '🛑', hub: '🛞', rim: '⭕', tire: '🛞', rotor: '💿', handlebar: '🛞', stem: '🔧', grips: '✊', headset: '🧭', rearShock: '🌀' }
        const icon = icons[type] || '📦'
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">${icon}</div>
            <div class="empty-title">Здесь пока пусто</div>
            <div class="empty-desc">У вас еще нет добавленных деталей в этой категории. Самое время это исправить!</div>
            <button class="btn-primary" onclick="document.getElementById('fab').click()">➕ Добавить деталь</button>
          </div>
        `
        return
      }

      const fields = FIELDS[type] || []
      container.innerHTML = list.map(item => {
        let specsHtml = '', displayBrand = item.brand === 'Другое' && item.customBrand ? item.customBrand : item.brand
        for (const f of fields) {
          if (f.key === 'customBrand' || f.key === 'customEcosystem' || f.key === 'isSuspension') continue
          const rawValue = f.key === 'ecosystem' ? item.ecosystem : item[f.key]
          if (rawValue === undefined || rawValue === null || rawValue === '' || rawValue === 'Не указано') continue
          const label = f.key === 'ecosystem' ? 'Семейство' : f.label
          specsHtml += `<div><span>${label}:</span> <span>${esc(rawValue)}</span></div>`
        }
        const badge = item.isSaved ? `<span style="color:var(--ok); font-size:12px;">(В библиотеке)</span>` : `<span style="color:var(--warn); font-size:12px;">(Черновик)</span>`
        const saveBtn = item.isSaved ? '' : `<button class="btn-save" onclick="window.saveToLibrary('${item.id}')">💾 В библиотеку</button>`

        const thumbHtml = item.photoId ? `<img src="" class="card-thumbnail" data-photoid="${item.photoId}" loading="lazy" decoding="async" onclick="event.stopPropagation()">` : ''

        return `<div class="card">
          ${thumbHtml}
          <h3>${esc(displayBrand)} ${esc(item.model)} ${item.position ? `(${esc(item.position)})` : ''} ${badge}</h3>
          <div class="meta">${TYPE_NAMES[item.type]}</div>
          <div class="specs">${specsHtml}</div>
          <div class="actions">${saveBtn}<button class="btn-edit" onclick="window.editItem('${item.id}')">Редактировать</button><button class="btn-danger" onclick="window.deleteItem('${item.id}')">Убрать со стола</button></div>
        </div>`
      }).join('')

      loadPhotoThumbnails(container, { getBlob: get, setImage: setBlobImage })
    }

    function libraryFilterMarkup(savedItems, allowType = false) {
      return renderLibraryFilters(savedItems, { query: librarySearchQuery, brand: libraryBrandFilter, workspace: libraryWorkspaceFilter, type: libraryTypeFilter, typeNames: TYPE_NAMES, allowType, groupParts: GROUPSET_PARTS })
    }

    function renderLibraryList() {
      if (appState.libraryCategory === 'root') {
        const categories = [
          { title:'Рама и подвеска', note:'Геометрия, стандарты, вилка и амортизатор', number:'01', types:['frame','fork','rearShock'] },
          { title:'Групсет', note:'Шатуны, каретка, кассета, переключатель, манетка и цепь', number:'02', types:['groupset'] },
          { title:'Тормоза', note:'Передний и задний тормоз, роторы', number:'03', types:['frontBrake','rearBrake','rotor'] },
          { title:'Колёса', note:'Втулки, обода и покрышки', number:'04', types:['hub','rim','tire'] },
          { title:'Кокпит', note:'Руль, вынос, грипсы и рулевая', number:'05', types:['handlebar','stem','grips','headset'] }
        ]
        const total = items.filter(item => item && item.isSaved).length
        const groupsetCards = `<button type=\"button\" class=\"builder-groupset-tile\" onclick=\"window.openBuilderGroupsets()\"><span class=\"builder-groupset-tile-icon\">⛓</span><span class=\"builder-groupset-tile-copy\"><strong>Мои группсеты</strong><small>Сохранённые наборы компонентов</small></span><b>${groupsets.length}</b><span class=\"builder-category-arrow\">↗</span></button>`
        main.innerHTML = `<div class=\"builder-library-page\">
          <section class=\"builder-library-hero glass-surface\"><div><div class=\"builder-section-kicker\">COMPONENT DATABASE / LIBRARY</div><h2>Каталог деталей</h2><p>Твоя база компонентов. Выбирай систему велосипеда, открывай категорию и добавляй нужные детали в текущую сборку.</p></div><div class=\"builder-library-summary\"><strong>${total}</strong><span>деталей<br>в каталоге</span></div></section>
          <div class=\"builder-library-tools\"><div><span class=\"builder-library-tools-label\">КАТЕГОРИИ КОМПОНЕНТОВ</span><span class=\"builder-library-tools-note\">${categories.length} систем · ${Object.keys(TYPE_NAMES).length} типов деталей</span></div>${groupsetCards}</div>
          <div class=\"builder-library-groups\">${categories.map(group => {
            const groupCount = group.types.reduce((sum,type) => sum + (type === 'groupset' ? items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.isSaved).length : items.filter(item => item && item.type === type && item.isSaved).length), 0)
            const rows = group.types.map(type => {
              const count = type === 'groupset' ? items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.isSaved).length : items.filter(item => item && item.type === type && item.isSaved).length
              const inBuild = type === 'groupset' ? items.filter(item => item && GROUPSET_PARTS.includes(item.type) && item.inWorkspace).length : items.filter(item => item && item.type === type && item.inWorkspace).length
              const descriptions = {frame:'Геометрия и стандарты рамы',fork:'Ход, ось и шток',rearShock:'Длина, ход и крепление',crankset:'Шатуны и передняя звезда',bottomBracket:'Стандарт и вал',cassette:'Диапазон и барабан',rearDerailleur:'Задний переключатель',shifter:'Манетка и скорости',chain:'Цепь и совместимость',frontBrake:'Передний тормоз',rearBrake:'Задний тормоз',rotor:'Диаметр и крепление',hub:'Передняя и задняя втулка',rim:'Обод и внутренняя ширина',tire:'Покрышка и ширина',handlebar:'Ширина и диаметр зажима',stem:'Длина и зажим руля',grips:'Грипсы и фиксация',headset:'Стандарт рулевой'}
              return `<button type=\"button\" class=\"builder-library-category\" onclick=\"window.openLibraryCategory('${type}')\"><span class=\"builder-library-category-glyph\">${(type === 'groupset' ? 'Г' : (TYPE_NAMES[type] || '•')).slice(0,1)}</span><span class=\"builder-library-category-copy\"><strong>${type === 'groupset' ? 'Групсет' : esc(TYPE_NAMES[type] || type)}</strong><small>${type === 'groupset' ? 'Все детали трансмиссии вместе' : (descriptions[type] || 'Характеристики компонентов')}</small></span><span class=\"builder-library-counts\"><b>${count}</b><small>${inBuild ? `${inBuild} в сборке` : 'в каталоге'}</small></span><span class=\"builder-category-arrow\">↗</span></button>`
            }).join('')
            return `<section class=\"builder-library-group glass-surface\"><header><span class=\"builder-library-group-number\">${group.number}</span><div><h3>${group.title}</h3><p>${group.note}</p></div><span class=\"builder-library-group-total\">${groupCount} <small>шт.</small></span></header><div class=\"builder-library-category-list\">${rows}</div></section>`
          }).join('')}</div>
          <div class=\"builder-library-footnote\"><span>ⓘ</span><p>Удаление компонента из каталога не стирает сохранённые снимки этой детали внутри старых проектов.</p></div>
        </div>`
      } else if (appState.libraryCategory === 'groupsets') {
        main.innerHTML = renderSavedGroupsets(groupsets, esc)
      } else if (appState.libraryCategory === 'groupset') {
        const savedItems = items.filter(item => GROUPSET_PARTS.includes(item.type) && item.isSaved)
        main.innerHTML = `<div class="builder-library-detail-page">${renderCompareToolbar(comparedItemIds, compareSelectionMode)}</div>` + renderGroupsetParts(savedItems, { fields: FIELDS, typeNames: TYPE_NAMES, escapeHtml: esc, filtersHtml: libraryFilterMarkup(savedItems, true), compareIds: comparedItemIds, compareMode: compareSelectionMode, compareButton: renderCompareButton })
        window.filterLibraryItems(librarySearchQuery)
        loadPhotoThumbnails(main, { getBlob: get, setImage: setBlobImage })
      } else {
        const savedItems = items.filter(i => i.type === appState.libraryCategory && i.isSaved)

        const html = savedItems.map(item => {
          const specRows = [], displayBrand = item.brand === 'Другое' && item.customBrand ? item.customBrand : item.brand
          const fields = FIELDS[item.type] || []
          for (const f of fields) {
            if (f.key === 'ecosystem') {
              if (item.ecosystem !== undefined && item.ecosystem !== null && String(item.ecosystem).trim() !== '' && String(item.ecosystem).trim() !== 'Не указано') specRows.push(`<div><span>Семейство:</span> <span>${esc(item.ecosystem)}</span></div>`)
            } else if (f.key === 'customBrand' || f.key === 'customEcosystem' || f.key === 'isSuspension') {
            } else {
              const value = item[f.key]
              if (value !== undefined && value !== null && String(value).trim() !== '' && String(value).trim() !== 'Не указано') specRows.push(`<div><span>${f.label}:</span> <span>${esc(value)}</span></div>`)
            }
          }

          const thumbHtml = item.photoId ? `<img src="" class="builder-part-thumbnail" data-photoid="${item.photoId}" alt="Фото ${esc(displayBrand)} ${esc(item.model)}" loading="lazy" decoding="async">` : `<div class="builder-part-placeholder"><span>${(TYPE_NAMES[item.type] || 'Д').slice(0,1)}</span><small>NO IMAGE</small></div>`
          const searchText = `${displayBrand} ${item.model} ${TYPE_NAMES[item.type]}`.toLowerCase()
          const specsText = renderProgressiveDetails(specRows, { previewCount: 3 })
          const inWorkspace = !!item.inWorkspace

          return `<article class="builder-part-card" data-searchtext="${esc(searchText)}" data-brand="${esc(displayBrand || '')}" data-workspace="${inWorkspace ? 'true' : 'false'}" data-type="${esc(item.type)}">
            <div class="builder-part-visual">${thumbHtml}<span class="builder-part-photo-label">${item.photoId ? 'PHOTO' : 'COMPONENT'}</span></div>
            <div class="builder-part-content"><div class="builder-part-type-line"><span>${esc(TYPE_NAMES[item.type] || 'Компонент')}</span>${item.position ? `<span>${esc(item.position)}</span>` : ''}</div>
              <h3>${esc(displayBrand || 'Без бренда')} ${esc(item.model || 'Без названия')}</h3>
              ${specsText}
              <div class="builder-part-card-footer"><span class="builder-part-state ${inWorkspace ? 'is-active' : ''}"><i></i>${inWorkspace ? 'В текущей сборке' : 'В каталоге'}</span><div class="builder-part-actions">${compareSelectionMode ? renderCompareButton(item, comparedItemIds) : ''}<button class="builder-add-part-btn" onclick="window.addToWorkspaceFromLibrary('${item.id}')">${inWorkspace ? 'Добавить ещё раз' : 'В сборку'} <span>↗</span></button><button class="builder-edit-part-btn" onclick="window.editItem('${item.id}')" aria-label="Редактировать компонент">Изменить</button><button class="builder-delete-part-btn" title="Удалить из каталога" aria-label="Удалить компонент" onclick="window.deleteFromLibrary('${item.id}')">×</button></div></div>
            </div>
          </article>`
        }).join('')

        main.innerHTML = `<div class="builder-library-detail-page">
          <button class="builder-back-link" onclick="window.backToLibraryRoot()"><span>←</span> Все системы каталога</button>
          <header class="builder-detail-heading"><div><div class="builder-section-kicker">COMPONENT LIBRARY / ${esc((TYPE_NAMES[appState.libraryCategory] || 'DETAIL').toUpperCase())}</div><h2>${esc(TYPE_NAMES[appState.libraryCategory] || 'Компоненты')}</h2><p>${savedItems.length ? `${savedItems.length} сохранённых компонентов в этой категории` : 'Добавляй компоненты, сохраняй параметры и используй их в сборках.'}</p></div><button type="button" class="builder-add-from-detail" onclick="document.getElementById('fab').click()">＋ Добавить деталь</button></header>
          ${renderCompareToolbar(comparedItemIds, compareSelectionMode)}
          ${savedItems.length ? libraryFilterMarkup(savedItems, false) : ''}
          <div id="libraryListContainer" class="builder-part-grid">
            ${savedItems.length ? html : `<div class="builder-empty-library glass-surface"><span>＋</span><h3>Пока нет компонентов</h3><p>Добавь первую деталь в эту категорию. Она останется в библиотеке и будет доступна для следующих сборок.</p><button type="button" class="builder-config-button" onclick="document.getElementById('fab').click()">Добавить компонент ↗</button></div>`}
          </div>
        </div>`

        if (librarySearchQuery) window.filterLibraryItems(librarySearchQuery)

        loadPhotoThumbnails(main, { getBlob: get, setImage: setBlobImage })
      }
    }

    function renderCompat() {
      // ОБЪЕДИНЯЕМ ОСНОВНУЮ БАЗУ И ВРЕМЕННЫЕ ДЕТАЛИ ИЗ СБОРКИ ЧЕРЕЗ MAP (БЕЗ ДУБЛЕЙ)
      const itemsMap = new Map();
      currentBuildItems.forEach(i => itemsMap.set(i.id, i));
      items.forEach(i => itemsMap.set(i.id, i));
      const allItems = Array.from(itemsMap.values());

      const getItems = type => allItems.filter(i => i.type === type && (i.isSaved || i.inWorkspace))
      const getWheels = (type, pos) => allItems.filter(i => i.type === type && i.position === pos && (i.isSaved || i.inWorkspace))

      const frames = getItems('frame'), forks = getItems('fork'), cranks = getItems('crankset'), bbs = getItems('bottomBracket'), cassettes = getItems('cassette'), rders = getItems('rearDerailleur'), shifters = getItems('shifter'), chains = getItems('chain'), fBrakes = getItems('frontBrake'), rBrakes = getItems('rearBrake'), fHubs = getWheels('hub', 'Переднее'), rHubs = getWheels('hub', 'Заднее'), fRotors = getWheels('rotor', 'Переднее'), rRotors = getWheels('rotor', 'Заднее'), handlebars = getItems('handlebar'), stems = getItems('stem'), grips = getItems('grips'), headsets = getItems('headset'), rearShocks = getItems('rearShock'), fRims = getWheels('rim', 'Переднее'), rRims = getWheels('rim', 'Заднее'), fTires = getWheels('tire', 'Переднее'), rTires = getWheels('tire', 'Заднее')

      if (!frames.length) {
        main.innerHTML = `
          <div class="empty-state" style="margin-top: 20px;">
            <div class="empty-icon">🔧</div>
            <div class="empty-title">Нечего проверять</div>
            <div class="empty-desc">Сначала добавь раму в каталог, затем выбери её в конфигураторе. После этого станут доступны проверки остальных узлов.</div>
            <button class="btn-primary" onclick="window.openLibraryCategory('frame')">🚲 Открыть каталог рам</button>
            <button class="btn-edit" style="margin-top:8px;" onclick="window.openBuilderSection('library')">Все категории деталей</button>
          </div>
        `
        return
      }

      const RU_NAMES = { Frame: 'Рама', Fork: 'Вилка', RearShock: 'Аморт', Crank: 'Система', BB: 'Каретка', Cassette: 'Кассета', RDer: 'Переключатель', Shifter: 'Манетка', Chain: 'Цепь', FBrake: 'Тормоз перед', RBrake: 'Тормоз зад', FRotor: 'Ротор перед', RRotor: 'Ротор зад', FHub: 'Втулка перед', RHub: 'Втулка зад', FRim: 'Обод перед', RRim: 'Обод зад', FTire: 'Покрышка перед', RTire: 'Покрышка зад', Handlebar: 'Руль', Stem: 'Вынос', Grips: 'Грипсы', Headset: 'Рулевая' }

      const opt = (arr, name, extra = '') => {
        if (!arr.length) return ''
        const saved = currentBuild[name] || ''
        let optionsHtml = `<option value="">Не указано · ${RU_NAMES[name] || name}</option>`
        arr.forEach(f => {
          const selected = f.id === saved ? 'selected' : ''
          const extraStr = extra ? '('+f[extra]+')' : ''
          optionsHtml += `<option value="${f.id}" ${selected}>${esc(f.brand)} ${esc(f.model)} ${extraStr}</option>`
        })
        return `<select id="sel${name}">${optionsHtml}</select>`
      }

      main.innerHTML = `
        <div class="compat">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px;">
            <div><h2 style="margin:0;">Конфигуратор</h2><p class="meta" style="margin:4px 0 0;">${activeBuildId ? 'Редактирование сохранённого проекта' : 'Новая конфигурация'}</p></div>
            <select id="customGsSelect" class="preset-select" style="margin:0; width:auto; font-size:12px;">
              <option value="">Не указано · Мой групсет</option>
              ${groupsets.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}
            </select>
          </div>

          <div class="compat-group">
            <div class="compat-group-title">🚲 Основное</div>
            <div class="check-selects">${opt(frames, 'Frame')} ${opt(forks, 'Fork')} ${opt(rearShocks, 'RearShock')}</div>
          </div>
          <div class="compat-group">
            <div class="compat-group-title">⚙️ Трансмиссия</div>
            <div class="check-selects">${opt(cranks, 'Crank')} ${opt(bbs, 'BB')} ${opt(cassettes, 'Cassette')} ${opt(rders, 'RDer')} ${opt(shifters, 'Shifter')} ${opt(chains, 'Chain')}</div>
          </div>
          <div class="compat-group">
            <div class="compat-group-title">🛑 Тормоза</div>
            <div class="check-selects">${opt(fBrakes, 'FBrake', 'pistons')} ${opt(rBrakes, 'RBrake', 'pistons')} ${opt(fRotors, 'FRotor', 'diameter')} ${opt(rRotors, 'RRotor', 'diameter')}</div>
          </div>
          <div class="compat-group">
            <div class="compat-group-title">🛞 Колёса</div>
            <div class="check-selects">${opt(fHubs, 'FHub')} ${opt(rHubs, 'RHub')} ${opt(fRims, 'FRim')} ${opt(rRims, 'RRim')} ${opt(fTires, 'FTire')} ${opt(rTires, 'RTire')}</div>
            <div class="wheel-setup-grid" style="display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:12px; margin-top:12px;">
              ${['front','rear'].map((side) => {
                const label = side === 'front' ? 'Переднее колесо' : 'Заднее колесо'
                const setup = normalizeWheelSetup(currentBuild.wheelSetup)[side]
                return `<div style="border:1px solid var(--border); border-radius:10px; padding:12px;">
                  <strong style="display:block; margin-bottom:8px;">${label}</strong>
                  <label style="display:block; font-size:12px; color:var(--muted); margin-bottom:8px;">Система
                    <select id="wheel-${side}-system" style="width:100%; margin-top:4px;">
                      <option value="Не указано" ${setup.system === 'Не указано' ? 'selected' : ''}>Не указано</option>
                      <option value="Tubeless" ${setup.system === 'Tubeless' ? 'selected' : ''}>Tubeless</option>
                      <option value="Камера" ${setup.system === 'Камера' ? 'selected' : ''}>Камера</option>
                    </select>
                  </label>
                  <label id="wheel-${side}-tube-wrap" style="display:${setup.system === 'Камера' ? 'block' : 'none'}; font-size:12px; color:var(--muted); margin-bottom:8px;">Тип камеры
                    <select id="wheel-${side}-tube" style="width:100%; margin-top:4px;">
                      <option value="Не указано" ${setup.tubeType === 'Не указано' ? 'selected' : ''}>Не указано</option>
                      <option value="Бутиловая" ${setup.tubeType === 'Бутиловая' ? 'selected' : ''}>Бутиловая</option>
                      <option value="TPU" ${setup.tubeType === 'TPU' ? 'selected' : ''}>TPU</option>
                    </select>
                  </label>
                  <label style="display:block; font-size:12px; color:var(--muted);">Вставка
                    <select id="wheel-${side}-insert" style="width:100%; margin-top:4px;">
                      <option value="Не указано" ${setup.insert === 'Не указано' ? 'selected' : ''}>Не указано</option>
                      <option value="Нет" ${setup.insert === 'Нет' ? 'selected' : ''}>Нет</option>
                      <option value="Tire Insert" ${setup.insert === 'Tire Insert' ? 'selected' : ''}>Tire Insert</option>
                    </select>
                  </label>
                </div>`
              }).join('')}
            </div>
          </div>
          <div class="compat-group">
            <div class="compat-group-title">🎛 Рулевое</div>
            <div class="check-selects">${opt(handlebars, 'Handlebar')} ${opt(stems, 'Stem')} ${opt(grips, 'Grips')} ${opt(headsets, 'Headset')}</div>
          </div>

          <div id="compatDependencies"></div>
          <div id="compatSummary"></div>
          <div id="compatResult"></div>
          <div id="compatRelations"></div>

          <div class="weight-box" style="background: var(--bg); padding: 16px; border-radius: 8px; border: 1px solid var(--border); margin-top: 16px;">
            <h3 style="font-size: 14px; margin-top: 0; color: var(--accent);">⚖️ Итоги сборки</h3>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 15px;">
              <span>Общий вес:</span> <strong id="autoWeight" style="color: var(--text);">0 г</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 15px;">
              <span>Общая цена:</span> <strong id="autoPrice" style="color: var(--ok);">0 руб</strong>
            </div>
            <div id="missingWeight" style="font-size: 12px; color: var(--warn); margin-top: 8px; display: none;"></div>
          </div>
          <div style="margin-top:16px; padding-top:16px; border-top:1px solid var(--border);"><button class="btn-primary" onclick="window.openSaveBuildDialog()">💾 Сохранить сборку</button></div>
        </div>`

document.getElementById('customGsSelect').onchange = (e) => {
        const gs = groupsets.find(g => g.id === e.target.value)
        if (!gs) return
        const map = { crankset: 'selCrank', bottomBracket: 'selBB', cassette: 'selCassette', rearDerailleur: 'selRDer', shifter: 'selShifter', chain: 'selChain', frontBrake: 'selFBrake', rearBrake: 'selRBrake' }
        Object.entries(map).forEach(([type, selId]) => {
          const part = allItems.find(i => i.id === gs.partIds.find(pid => allItems.find(x => x.id === pid)?.type === type))
          if (part && document.getElementById(selId)) {
            document.getElementById(selId).value = part.id
            document.getElementById(selId).dispatchEvent(new Event('change', { bubbles: true }))
            currentBuild[selId.replace('sel','')] = part.id
          }
        })
        set('mbtb_current_build', currentBuild)
        update()
      }

      currentBuild.wheelSetup = normalizeWheelSetup(currentBuild.wheelSetup)
      ;['front','rear'].forEach(side => {
        const systemEl = document.getElementById(`wheel-${side}-system`)
        const tubeEl = document.getElementById(`wheel-${side}-tube`)
        const insertEl = document.getElementById(`wheel-${side}-insert`)
        const tubeWrap = document.getElementById(`wheel-${side}-tube-wrap`)
        const saveWheelSetup = () => {
          currentBuild.wheelSetup[side] = {
            system: systemEl.value,
            tubeType: tubeEl.value,
            insert: insertEl.value
          }
          tubeWrap.style.display = systemEl.value === 'Камера' ? 'block' : 'none'
          set('mbtb_current_build', currentBuild)
          if (typeof update === 'function') update()
        }
        systemEl.onchange = saveWheelSetup
        tubeEl.onchange = saveWheelSetup
        insertEl.onchange = saveWheelSetup
      })

      const getSel = id => { const el = document.getElementById(id); return el ? allItems.find(x => x.id === el.value) : null }

      const update = () => {
        const allIds = ['selFrame','selFork','selCrank','selBB','selCassette','selRDer','selShifter','selChain','selFBrake','selRBrake','selFHub','selRHub','selFRotor','selRRotor','selHandlebar','selStem','selGrips','selHeadset','selRearShock','selFRim','selRRim','selFTire','selRTire']

        renderChecks(getSel('selFrame'), getSel('selFork'), getSel('selCrank'), getSel('selBB'), getSel('selCassette'), getSel('selRDer'), getSel('selShifter'), getSel('selChain'), getSel('selFBrake'), getSel('selRBrake'), getSel('selFHub'), getSel('selRHub'), getSel('selFRotor'), getSel('selRRotor'), getSel('selHandlebar'), getSel('selStem'), getSel('selGrips'), getSel('selHeadset'), getSel('selRearShock'), getSel('selFRim'), getSel('selRRim'), getSel('selFTire'), getSel('selRTire'), normalizeWheelSetup(currentBuild.wheelSetup))

        let totalWeight = 0, totalPrice = 0
        let missingWeightNames = []

        allIds.forEach(id => {
          const item = getSel(id)
          if (item) {
            if (item.weight && !isNaN(Number(item.weight))) {
              totalWeight += Number(item.weight)
            } else {
              const ruNames = { selFrame: 'Рама', selFork: 'Вилка', selCrank: 'Система', selBB: 'Каретка', selCassette: 'Кассета', selRDer: 'Переключатель', selShifter: 'Манетка', selChain: 'Цепь', selFBrake: 'Тормоз перед', selRBrake: 'Тормоз зад', selFHub: 'Втулка перед', selRHub: 'Втулка зад', selFRotor: 'Ротор перед', selRRotor: 'Ротор зад', selHandlebar: 'Руль', selStem: 'Вынос', selGrips: 'Грипсы', selHeadset: 'Рулевая', selRearShock: 'Аморт', selFRim: 'Обод перед', selRRim: 'Обод зад', selFTire: 'Покрышка перед', selRTire: 'Покрышка зад' }
              missingWeightNames.push(ruNames[id] || id)
            }
            if (item.price && !isNaN(Number(item.price))) totalPrice += Number(item.price)
          }
        })

        const wEl = document.getElementById('autoWeight')
        const pEl = document.getElementById('autoPrice')
        const missEl = document.getElementById('missingWeight')

        if (wEl) wEl.textContent = `${totalWeight.toLocaleString('ru-RU')} г`
        if (pEl) pEl.textContent = `${totalPrice.toLocaleString('ru-RU')} руб`

        if (missEl) {
          if (missingWeightNames.length > 0) {
            missEl.style.display = 'block'
            missEl.textContent = `⚠️ Вес не указан у: ${missingWeightNames.join(', ')}`
          } else {
            missEl.style.display = 'none'
          }
        }
      }

      ;['selFrame','selFork','selCrank','selBB','selCassette','selRDer','selShifter','selChain','selFBrake','selRBrake','selFHub','selRHub','selFRotor','selRRotor','selHandlebar','selStem','selGrips','selHeadset','selRearShock','selFRim','selRRim','selFTire','selRTire'].forEach(id => {
        const el = document.getElementById(id)
        if (el) el.onchange = () => {
          currentBuild[id.replace('sel', '')] = el.value
          set('mbtb_current_build', currentBuild)
          update()
        }
      })

      update()
    }

    function renderChecks(frame, fork, crank, bb, cassette, rder, shifter, chain, fBrake, rBrake, fHub, rHub, fRotor, rRotor, handlebar, stem, grips, headset, rearShock, fRim, rRim, fTire, rTire, wheelSetup = normalizeWheelSetup()) {
      return renderCompatibilityView({
        documentRef: document,
        parts: { frame, fork, crank, bb, cassette, rder, shifter, chain, fBrake, rBrake, fHub, rHub, fRotor, rRotor, handlebar, stem, grips, headset, rearShock, fRim, rRim, fTire, rTire, wheelSetup },
        getEffectiveEcosystem,
        escapeHtml: esc
      })
    }

    const navigation = createNavigationController({
      state: appState,
      documentRef: document,
      render,
      renderBuilds,
      renderPhotoGallery
    })
    // Backward-compatible navigation bridge for existing in-app actions.
    window.openAppSection = (section) => {
      appState.libraryCategory = null
      appState.currentTab = section
      if (section === 'builder') appState.builderSection = 'overview'
      render()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.openBuilderSection = (section) => {
      appState.currentTab = 'builder'
      appState.builderSection = section
      appState.workspaceCategoryType = null
      if (section === 'overview' || section === 'compatibility' || section === 'builds' || section === 'workspace') appState.libraryCategory = null
      if (section === 'library') appState.libraryCategory = 'root'
      render()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.openBuilderGroupsets = () => {
      appState.currentTab = 'builder'
      appState.builderSection = 'library'
      appState.libraryCategory = 'groupsets'
      render()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.openMenuSection = (section) => {
      if (section === 'torque') {
        if (appState.currentTab !== 'tools') window.openAppSection('tools')
        document.getElementById('torqueDialog').showModal()
      } else if (section === 'export') {
        document.getElementById('exportDialog').showModal()
      } else if (section === 'builder') {
        window.openAppSection('builder')
      } else if (section === 'compat') {
        window.openBuilderSection('compatibility')
      } else if (section === 'builds') {
        window.openBuilderSection('builds')
      } else if (section === 'library') {
        window.openBuilderSection('library')
      } else if (section === 'groupsets') {
        window.openBuilderGroupsets()
      } else if (section === 'components') {
        window.openBuilderSection('workspace')
      } else if (section === 'photos') {
        window.openAppSection('photos')
      } else if (section === 'tools') {
        window.openAppSection('tools')
      } else if (section === 'settings' || section === 'help' || section === 'dashboard') {
        window.openAppSection(section)
      }
    }

    const photoGalleryController = createPhotoGalleryController({
      documentRef: document,
      windowRef: window,
      main,
      getKeys: keys,
      getBlob: get,
      getItems: () => items,
      getCurrentTab: () => appState.currentTab,
      typeNames: TYPE_NAMES,
      groupsetParts: GROUPSET_PARTS,
      updatePageChrome,
      escapeHtml: esc,
      onDeletePhoto: photoId => window.deletePhotoFromGallery(photoId),
      onAnimationPending: () => pendingScreenAnimation,
      runPendingAnimation: () => { animateMainScreen(); pendingScreenAnimation = false }
    })

    function releasePhotoGalleryUrls() { photoGalleryController.release() }
    async function renderPhotoGallery(options = {}) { return photoGalleryController.render(options) }

    window.deletePhotoFromGallery = async (photoId) => {
      const item = items.find(i => i && i.photoId === photoId)
      if (!item) return
      const name = `${item.brand || ''} ${item.model || ''}`.trim() || 'этой детали'
      if (!confirm(`Удалить фотографию детали «${name}»? Сама деталь останется в библиотеке.`)) return
      await removePhotoEverywhere(photoId)
      await renderPhotoGallery()
    }

    window.setPhotoFilter = (type) => photoGalleryController.setFilter(type)

    window.backToMain = async () => { appState.libraryCategory = null; appState.currentTab = 'dashboard'; render() }

    window.backToLibraryRoot = () => { appState.currentTab = 'builder'; appState.builderSection = 'library'; appState.libraryCategory = 'root'; render() }
    window.openLibraryCategory = (cat) => { appState.currentTab = 'builder'; appState.builderSection = 'library'; appState.libraryCategory = cat; render() }

    window.addToWorkspaceFromLibrary = async (id) => { const item = items.find(i => i.id === id); if (item) { item.inWorkspace = true; await saveItem(item); render(); alert('Деталь добавлена на стол!'); } }
    window.deleteFromLibrary = async (id) => {
      if(!confirm('Удалить деталь навсегда?')) return;
      const item = items.find(i => i.id === id);
      if (item) {
        // Сначала фиксируем актуальную версию во всех сборках, затем удаляем из библиотеки.
        await preserveLatestItemInBuildSnapshots(item)
        await cleanupOrphanPhotos(item.photoId, id);
      }
      await deleteItemFromDb(id);
      items = items.filter(i => i.id !== id);
      render();
    }
    window.saveToLibrary = async (id) => { const item = items.find(i => i.id === id); if (item) { item.isSaved = true; await saveItem(item); render(); } }

    window.saveCurrentGroupset = async () => {
      const merged = new Map(items.map(i => [i.id, i])); currentBuildItems.forEach(i => merged.set(i.id, i))
      const currentParts = [...merged.values()].filter(i => i.inWorkspace && GROUPSET_PARTS.includes(i.type))
      if (!currentParts.length) return alert('На рабочем столе нет деталей групсета!')
      const name = prompt('Название для вашего набора (например: "Мой CUES 11s"):')
      if (!name) return
      for (const p of currentParts) {
        const existing = items.find(i => i.id === p.id)
        if (existing) { existing.isSaved = true; await saveItem(existing) }
        else { const copy = { ...p, isSaved: true, inWorkspace: false }; items.push(copy); await saveItem(copy) }
      }
      groupsets.push({ id: crypto.randomUUID(), name, partIds: currentParts.map(p => p.id) })
      await saveGroupsets(); render(); alert('Групсет сохранен!')
    }
    window.loadGroupsetToWorkspace = async (id) => {
      const gs = groupsets.find(g => g.id === id); if (!gs) return
      for (const pid of gs.partIds) { const item = items.find(i => i.id === pid); if (item) { item.inWorkspace = true; await saveItem(item) } }
      alert('Набор добавлен на стол!'); window.openBuilderSection('compatibility')
    }
    window.deleteGroupset = async (id) => { if(!confirm('Удалить набор?')) return; groupsets = groupsets.filter(g => g.id !== id); await saveGroupsets(); render(); }

    const buildCoverController = createBuildCoverController({
      getBuilds: () => builds, saveBuilds, get, set, del, compressImage,
      openBuildDetails: id => window.openBuildDetails(id)
    })
    window.saveBuildCover = buildCoverController.save
    window.removeBuildCover = buildCoverController.remove

    function renderBuilds() {
      main.innerHTML = renderBuildsView(builds, summarizeBuild, getEffectiveEcosystem)
      hydrateBuildCoverImages(main, get, setBlobImage).catch(error => console.warn('[MTB Library] Не удалось загрузить обложки проектов', error))
    }

    window.compareSavedBuilds = () => {
      const first = builds.find(build => build.id === document.getElementById('compareBuildA')?.value)
      const second = builds.find(build => build.id === document.getElementById('compareBuildB')?.value)
      const target = document.getElementById('buildCompareResult')
      if (!target || !first || !second) return
      target.innerHTML = first.id === second.id
        ? '<p class="build-compare-error">Выбери две разные сборки.</p>'
        : renderBuildComparison(first, second, summarizeBuild, compareBuilds, getEffectiveEcosystem)
    }

    window.openBuildDetails = (buildId) => {
      const build = builds.find(b => b.id === buildId)
      if (!build) return
      // Build details are part of the Builder workspace even when opened from Home.
      appState.currentTab = 'builder'
      appState.builderSection = 'builds'
      appState.libraryCategory = null

      const photos = []
      Object.values(build.data).forEach(item => {
        if (item.photoId) photos.push(item.photoId)
      })

      const groups = {
        '🚲 Основное': ['selFrame', 'selFork', 'selRearShock'],
        '⚙️ Трансмиссия': ['selCrank', 'selBB', 'selCassette', 'selRDer', 'selShifter', 'selChain'],
        '🛑 Тормоза': ['selFBrake', 'selRBrake', 'selFRotor', 'selRRotor'],
        '🛞 Колёса': ['selFHub', 'selRHub', 'selFRim', 'selRRim', 'selFTire', 'selRTire'],
        '🎛 Рулевое': ['selHandlebar', 'selStem', 'selGrips', 'selHeadset']
      }

      let html = `
        <button class="btn-back" onclick="window.renderBuildsTab()" style="margin-bottom:12px;">← Ко всем сборкам</button>

        <div class="build-header-box build-header-cover">
          <div class="build-cover-preview" id="buildCoverPreview">${build.coverPhotoId ? '' : '<span class="build-cover-placeholder" aria-hidden="true"><strong>MTB</strong><small>BUILD COVER</small></span>'}</div>
          <div class="build-header-copy"><div class="build-title">📁 ${esc(build.name)}</div>
          <div class="build-notes">${build.notes ? esc(build.notes) : 'Заметок нет.'}</div>
          <div class="build-cover-actions"><button type="button" class="btn-primary" onclick="document.getElementById('buildCoverInput').click()">Выбрать обложку</button>${build.coverPhotoId ? '<button type="button" class="btn-danger" onclick="window.removeBuildCover(\'' + build.id + '\')">Убрать фото</button>' : ''}</div>
          <input id="buildCoverInput" type="file" accept="image/jpeg,image/png,image/webp" hidden onchange="window.saveBuildCover('${build.id}', this.files && this.files[0]).finally(() => { this.value = '' })"></div>
        </div>

        <div class="build-photo-scroll" id="buildPhotos"></div>
      `
      html += renderBuildInsights(summarizeBuild(build, getEffectiveEcosystem))
      html += renderBuildHistory(build, summarizeBuild, getEffectiveEcosystem)

      for (const [groupName, keys] of Object.entries(groups)) {
        const groupItems = keys.map(k => build.data[k]).filter(Boolean)
        if (!groupItems.length) continue

        html += `<div class="compat-group"><div class="compat-group-title">${groupName}</div><div class="specs" style="grid-template-columns:1fr;">`
        groupItems.forEach(snapshot => {
          // В карточке сборки показываем актуальную деталь, если она ещё есть в библиотеке.
          // Если деталь удалена, оставляем её сохранённый снимок.
          const state = getBuildItemState(snapshot)
          const displayedItem = state.live || snapshot
          const displayedName = [displayedItem.brand, displayedItem.model].filter(Boolean).join(' ')
          const stateNote = state.status === 'deleted'
            ? 'Деталь удалена — показан сохранённый снимок'
            : getBuildItemStateLabel(snapshot)
          html += `<div style="padding:4px 0; border-bottom:1px solid var(--border);">
            <strong>${esc(displayedName || 'Без названия')}</strong>
            <span style="color:var(--muted); font-size:12px; margin-left:8px;">${TYPE_NAMES[displayedItem.type] || ''}</span>
            <div style="font-size:11px; margin-top:4px;">${stateNote}</div>
          </div>`
        })
        html += `</div></div>`
      }

      html += `
        <div class="actions" style="margin-top:20px; justify-content:center;">
          <button class="btn-primary" onclick="window.loadBuildToCompat('${build.id}')">⚙️ Открыть в конфигураторе</button>
          <button class="btn-danger" onclick="window.deleteBuild('${build.id}')">Удалить сборку</button>
        </div>
      `

      main.innerHTML = html
      attachBuilderNavigation()
      updatePageChrome()
      syncMobileNavigation()

      const coverPreview = document.getElementById('buildCoverPreview')
      if (coverPreview && build.coverPhotoId) {
        get(`photo_${build.coverPhotoId}`).then(coverBlob => {
          if (coverBlob && coverPreview.isConnected) { const coverImg = document.createElement('img'); coverImg.alt = `Обложка сборки ${build.name}`; setBlobImage(coverImg, coverBlob); coverPreview.replaceChildren(coverImg) }
        }).catch(error => console.warn('[MTB Library] Не удалось загрузить обложку сборки', error))
      }
      hydrateBuildCoverImages(main, get, setBlobImage).catch(error => console.warn('[MTB Library] Не удалось загрузить обложки проектов', error))
      const photoContainer = document.getElementById('buildPhotos')
      if (photos.length) {
        photos.forEach(async (pid) => {
          const blob = await get(`photo_${pid}`)
          if (blob) {
            const img = document.createElement('img')
            setBlobImage(img, blob)
            photoContainer.appendChild(img)
          }
        })
      }
    }

    const buildHistoryActions = createBuildHistoryActions({
      getBuilds: () => builds, saveBuilds, documentRef: document, confirmRef: message => confirm(message),
      summarizeBuild, getEffectiveEcosystem, setActiveBuildId: id => { activeBuildId = id },
      openBuildDetails: id => window.openBuildDetails(id)
    })
    window.compareBuildHistoryVersions = buildHistoryActions.compare
    window.restoreBuildHistoryVersion = buildHistoryActions.restore

    window.renderBuildsTab = () => { appState.currentTab = 'builder'; appState.builderSection = 'builds'; appState.libraryCategory = null; render() }

    window.startNewBuild = async () => {
      activeBuildId = null
      currentBuild = { wheelSetup: normalizeWheelSetup() }
      currentBuildItems = []
      await set('mbtb_current_build', currentBuild)
      await set('mbtb_current_build_items', currentBuildItems)
      window.openBuilderSection('compatibility')
    }

    window.openSaveBuildDialog = () => {
      const dialog = document.getElementById('buildSaveDialog')
      const existing = activeBuildId ? builds.find(build => build.id === activeBuildId) : null
      document.getElementById('buildName').value = existing?.name || ''
      document.getElementById('buildNotes').value = existing?.notes || ''
      dialog.querySelector('h2').textContent = existing ? 'Обновить проект' : 'Сохранить сборку'
      dialog.querySelector('button[type="submit"]').textContent = existing ? 'Обновить проект' : 'Сохранить сборку'
      dialog.showModal()
    }

    document.getElementById('buildSaveForm').onsubmit = async (e) => {
      e.preventDefault()
      const name = document.getElementById('buildName').value.trim(), notes = document.getElementById('buildNotes').value.trim()
      const selectedIds = ['selFrame','selFork','selCrank','selBB','selCassette','selRDer','selShifter','selChain','selFBrake','selRBrake','selFHub','selRHub','selFRotor','selRRotor','selHandlebar','selStem','selGrips','selHeadset','selRearShock','selFRim','selRRim','selFTire','selRTire']
      const hasComponents = selectedIds.some(id => { const el = document.getElementById(id); return el && el.value })
      if (!name) { alert('Укажи название проекта.'); document.getElementById('buildName').focus(); return }
      if (!hasComponents) { alert('Нельзя сохранить пустую сборку. Сначала добавь хотя бы один компонент.'); return }
      const saveDetails = document.getElementById('buildSaveDetails').checked

      const buildData = {}
      const ids = selectedIds

      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.value) {
          const item = currentBuildItems.find(i => i.id === el.value) || items.find(i => i.id === el.value)
          if (item) {
            buildData[id] = { ...item }
            if (saveDetails) {
              let existing = items.find(i => i.id === item.id)
              if (existing) { existing.isSaved = true; await saveItem(existing) }
              else { const libraryCopy = { ...item, isSaved: true, inWorkspace: false }; items.push(libraryCopy); await saveItem(libraryCopy) }
            }
          }
        }
      }

      const existingIndex = activeBuildId ? builds.findIndex(build => build.id === activeBuildId) : -1
      const now = Date.now()
      const existingBuild = existingIndex >= 0 ? builds[existingIndex] : null
      const projectData = { name, notes, date: existingBuild ? existingBuild.date : now, updatedAt: now, data: buildData, wheelSetup: normalizeWheelSetup(currentBuild.wheelSetup) }
      const historyResult = appendBuildHistory(existingBuild, projectData, now, existingBuild ? 'Обновление сборки' : 'Создание сборки')
      projectData.history = historyResult.history
      if (existingIndex >= 0) {
        builds[existingIndex] = { ...existingBuild, ...projectData }
      } else {
        activeBuildId = crypto.randomUUID()
        builds.push({ id: activeBuildId, ...projectData })
      }
      await saveBuilds()
      document.getElementById('buildSaveDialog').close()
      window.renderBuildsTab()
    }

    window.loadBuildToCompat = async (id) => {
      const build = builds.find(b => b.id === id); if (!build) return
      activeBuildId = build.id

      currentBuild = { wheelSetup: normalizeWheelSetup(build.wheelSetup) }
      currentBuildItems = [] // Очищаем временное хранилище

      for (const [selId, snap] of Object.entries(build.data)) {
        // Используем актуальную деталь из библиотеки, если она существует.
        // Если её удалили — сборка продолжает использовать сохранённый снимок.
        const liveItem = items.find(item => item.id === snap.id)
        const sourceItem = liveItem || snap
        const tempItem = { ...sourceItem, isSaved: true, inWorkspace: true }

        currentBuildItems.push(tempItem)
        currentBuild[selId.replace('sel', '')] = tempItem.id
      }

      await set('mbtb_current_build', currentBuild)
      await set('mbtb_current_build_items', currentBuildItems)
      appState.currentTab = 'builder'; appState.builderSection = 'compatibility'; appState.libraryCategory = null; render()
    }

    window.deleteBuild = async (id) => {
      if (!confirm('Удалить эту сборку?')) return
      const removed = builds.find(build => build.id === id)
      const removedPhotoIds = collectBuildPhotoIds(removed)
      const previousBuilds = builds
      const previousActiveBuildId = activeBuildId
      builds = builds.filter(b => b.id !== id)
      if (activeBuildId === id) activeBuildId = null
      try {
        await saveBuilds()
      } catch (error) {
        builds = previousBuilds
        activeBuildId = previousActiveBuildId
        console.warn('[MTB Library] Не удалось удалить сборку', error)
        alert('Не удалось удалить сборку. Данные не изменены.')
        return
      }
      for (const photoId of removedPhotoIds) await cleanupOrphanPhotos(photoId)
      window.renderBuildsTab()
    }

    // Read-only проверка целостности пользовательской базы и ссылок на фотографии.
    window.runBackupAudit = async () => {
      const button = document.getElementById('runBackupAudit')
      const output = document.getElementById('backupAuditResult')
      if (!button || !output) return
      button.disabled = true
      button.textContent = 'Проверяем базу…'
      output.hidden = false
      output.textContent = 'Чтение записей и фотографий. Данные не изменяются.'
      try {
        const report = await auditLibrary({ adapter: repository, items, builds, groupsets })
        const lines = [
          `${report.ok ? 'Проблем не найдено' : `Найдено проблем: ${report.issues.length}`}`,
          `Детали: ${report.counts.items} · Сборки: ${report.counts.builds} · Групсеты: ${report.counts.groupsets} · Фото: ${report.counts.photos}`,
          `Объём фотографий: ${(report.storage.photoBytes / 1024 / 1024).toFixed(2)} МБ`,
          `Записей в хранилище: ${report.storage.totalKeys}`,
          ...report.issues.map(issue => `ОШИБКА: ${issue}`),
          ...report.warnings.map(warning => `ПРЕДУПРЕЖДЕНИЕ: ${warning}`),
          `Проверено: ${new Date(report.checkedAt).toLocaleString()}`
        ]
        output.textContent = lines.join('\n')
        output.dataset.status = report.ok ? 'ok' : 'warning'
      } catch (error) {
        output.textContent = `Проверка не завершена: ${error.message || 'неизвестная ошибка'}`
        output.dataset.status = 'error'
      } finally {
        button.disabled = false
        button.textContent = '🔎 Проверить целостность базы'
      }
    }

    // JSON-экспорт без фотографий (фото доступны в ZIP-резервной копии).
    window.exportData = () => {
      const data = backupService.createPayload(items, builds, groupsets)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a'); a.href = url
      a.download = `mbtb_data_${new Date().toISOString().slice(0,10)}.json`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }

    // --- ЭКСПОРТ В ZIP ---
    window.exportZip = async () => {
      try {
        if (!window.JSZip) throw new Error('Библиотека JSZip не загружена. Обновите страницу и повторите попытку.')
        const zip = new JSZip()
        const data = backupService.createPayload(items, builds, groupsets)
        const photos = await backupService.collectPhotos()
        zip.file('database.json', JSON.stringify(data, null, 2))
        const photoFolder = zip.folder('photos')
        for (const photo of photos) photoFolder.file(getPhotoArchiveName(photo.key, photo.blob), photo.blob)
        zip.file('backup-manifest.json', JSON.stringify({
          format: 'MTB Library full backup',
          formatVersion: 1,
          createdAt: new Date().toISOString(),
          schemaVersion: SCHEMA_VERSION,
          counts: { items: data.items.length, builds: data.builds.length, groupsets: data.groupsets.length, photos: photos.length }
        }, null, 2))

        const content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } })
        if (!content || content.size === 0) throw new Error('Создан пустой ZIP-архив')
        const url = URL.createObjectURL(content)
        const a = document.createElement('a')
        a.href = url
        a.download = `mtb_library_backup_${new Date().toISOString().slice(0,10)}.zip`
        document.body.appendChild(a); a.click(); a.remove()
        try { localStorage.setItem('mtb_last_full_backup_at', String(Date.now())) } catch (storageError) { console.warn('[MTB Library] Не удалось сохранить дату резервной копии', storageError) }
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch (error) {
        console.error('[MTB Library] Ошибка создания резервной копии', error)
        alert(`Не удалось создать ZIP-архив: ${error.message || 'ошибка упаковки'}`)
      }
    }

// --- ПРЕДПРОСМОТР И ВОССТАНОВЛЕНИЕ ZIP ---
    let pendingZipRestore = null
    const restorePreviewDialog = document.getElementById('restorePreviewDialog')
    const restorePreviewContent = document.getElementById('restorePreviewContent')
    const restoreConfirmButton = document.getElementById('confirmZipRestore')

    function formatCountDelta(value) {
      if (value > 0) return `+${value}`
      return String(value)
    }

    function renderRestorePreview(preview, fileName, hasManifest) {
      const rows = [
        `Архив: ${fileName}`,
        `Формат: ${preview.legacyArchive ? 'старый формат' : `схема данных v${preview.schemaVersion}`}`,
        `Проверка манифеста: ${hasManifest ? 'пройдена' : 'манифест отсутствует (старый ZIP)'}`,
        '',
        'СОДЕРЖИМОЕ АРХИВА  →  ТЕКУЩАЯ БАЗА',
        `Детали: ${preview.incoming.items}  (изменение ${formatCountDelta(preview.delta.items)})`,
        `Сборки: ${preview.incoming.builds}  (изменение ${formatCountDelta(preview.delta.builds)})`,
        `Групсеты: ${preview.incoming.groupsets}  (изменение ${formatCountDelta(preview.delta.groupsets)})`,
        `Фотографии: ${preview.incoming.photos}  (изменение ${formatCountDelta(preview.delta.photos)})`,
        `Объём фотографий: ${(preview.totalPhotoBytes / 1024 / 1024).toFixed(2)} МБ`,
        '',
        'ВАЖНО: восстановление полностью заменит текущие детали, сборки, групсеты и фотографии.'
      ]
      if (preview.missingPhotoRefs.length) {
        rows.push('', `ПРЕДУПРЕЖДЕНИЕ: ${preview.missingPhotoRefs.length} ссылок на фотографии не имеют файлов.`)
        rows.push(...preview.missingPhotoRefs.slice(0, 8).map(value => `• ${value}`))
        if (preview.missingPhotoRefs.length > 8) rows.push(`…и ещё ${preview.missingPhotoRefs.length - 8}`)
      } else rows.push('', 'Ссылки на фотографии в архиве проверены: пропущенных файлов не найдено.')
      restorePreviewContent.textContent = rows.join('\n')
      restoreConfirmButton.disabled = false
    }

    async function applyZipRestore(pending) {
      const { data: d, photos, preview } = pending
      let lostPhotos = preview.missingPhotoRefs.length
      for (const it of d.items) {
        if (it.photoId && !photos.some(photo => photo.key === `photo_${it.photoId}`)) { it.photoId = null }
      }
      for (const build of d.builds) {
        if (!Array.isArray(build.history) || !build.history.length) build.history = initializeBuildHistory(build)
        const snapshots = [build.data || {}, ...build.history.map(version => version.data || {})]
        for (const data of snapshots) for (const snap of Object.values(data)) {
          if (snap?.photoId && !photos.some(photo => photo.key === `photo_${snap.photoId}`)) snap.photoId = null
        }
      }

      await restoreService.replace({
        matches: key => typeof key === 'string' &&
          (key.startsWith('item_') || key.startsWith('photo_') ||
           ['mbtb_builds', 'mbtb_groupsets', 'mbtb_current_build', 'mbtb_current_build_items', 'mbtb_schema_version'].includes(key)),
        apply: async () => {
          builds = d.builds
          groupsets = d.groupsets
          for (const it of d.items) {
            if (it && (it.ecosystem === 'SRAM Eagle' || it.ecosystem === 'SRAM Eagle (классика / AXS)')) it.ecosystem = 'SRAM Eagle (общая платформа)'
            await saveItem(it)
          }
          for (const photo of photos) await set(photo.key, photo.blob)
          await saveBuilds()
          await saveGroupsets()
          await set('mbtb_current_build', {})
          await set('mbtb_current_build_items', [])
          await set('mbtb_schema_version', SCHEMA_VERSION)
        },
        verify: async ({ get: read, keys: readKeys }) => {
          const storedKeys = await readKeys()
          const itemKeys = storedKeys.filter(key => typeof key === 'string' && key.startsWith('item_'))
          const photoKeys = storedKeys.filter(key => typeof key === 'string' && key.startsWith('photo_'))
          if (itemKeys.length !== d.items.length) throw new Error(`Проверка базы не пройдена: записано деталей ${itemKeys.length} из ${d.items.length}`)
          if (photoKeys.length !== photos.length) throw new Error(`Проверка фотографий не пройдена: записано файлов ${photoKeys.length} из ${photos.length}`)
          for (const item of d.items) if (!(await read(`item_${item.id}`))) throw new Error(`Не удалось проверить деталь: ${item.brand || ''} ${item.model || ''}`)
          for (const photo of photos) {
            const saved = await read(photo.key)
            if (!(saved instanceof Blob) || saved.size !== photo.blob.size || saved.type !== photo.blob.type) throw new Error(`Не удалось проверить фотографию: ${photo.key}`)
          }
          const savedBuilds = await read('mbtb_builds')
          const savedGroupsets = await read('mbtb_groupsets')
          if (!Array.isArray(savedBuilds) || savedBuilds.length !== d.builds.length) throw new Error('Проверка сохранённых сборок не пройдена')
          if (!Array.isArray(savedGroupsets) || savedGroupsets.length !== d.groupsets.length) throw new Error('Проверка групсетов не пройдена')
        }
      })

      items = d.items
      items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      builds = d.builds
      groupsets = d.groupsets
      currentBuild = {}
      currentBuildItems = []
      appState.currentTab = 'dashboard'
      appState.builderSection = 'compatibility'
      appState.currentSubTab = 'crankset'
      appState.libraryCategory = null
      librarySearchQuery = ''
      if (restorePreviewDialog.open) restorePreviewDialog.close()
      const exportDialog = document.getElementById('exportDialog')
      if (exportDialog.open) exportDialog.close()
      try { render() } catch (renderError) {
        console.error('[MTB Library] Данные восстановлены, но интерфейс не удалось обновить.', renderError)
        showFatal()
        alert('Данные успешно восстановлены и проверены, но интерфейс не смог обновиться. Перезагрузи страницу.')
        return
      }
      alert(`Импорт проверен: ${items.length} деталей, ${photos.length} фотографий, ${builds.length} сборок и ${groupsets.length} групсетов загружено.` +
        (lostPhotos ? ` Ссылок без файла: ${lostPhotos}.` : ''))
    }

    document.getElementById('importZipFile').onchange = async (e) => {
      const file = e.target.files[0]
      if (!file) return
      pendingZipRestore = null
      try {
        if (!window.JSZip) throw new Error('Библиотека JSZip не загружена')
        const zip = await JSZip.loadAsync(file, { checkCRC32: true })
        const jsonFile = zip.file('database.json')
        if (!jsonFile) throw new Error('В архиве нет database.json')
        const parsed = JSON.parse(await jsonFile.async('string'))
        const data = backupService.validateBackupData(parsed)

        const photoEntries = []
        const photoFolder = zip.folder('photos')
        if (photoFolder) photoFolder.forEach((relativePath, entry) => { if (!entry.dir) photoEntries.push({ relativePath, entry }) })
        const photos = await Promise.all(photoEntries.map(async ({ relativePath, entry }) => {
          const photo = parsePhotoArchiveEntry(relativePath, await entry.async('blob'))
          if (!photo) throw new Error(`Некорректный файл фотографии в архиве: ${relativePath}`)
          return photo
        }))
        const uniquePhotos = new Set()
        for (const photo of photos) {
          if (uniquePhotos.has(photo.key)) throw new Error(`В архиве повторяется фотография: ${photo.key}`)
          uniquePhotos.add(photo.key)
        }
        const manifestFile = zip.file('backup-manifest.json')
        let hasManifest = false
        if (manifestFile) {
          const manifest = JSON.parse(await manifestFile.async('string'))
          validateBackupManifest(manifest, data, photos)
          hasManifest = true
        }
        const storedKeys = await keys()
        const preview = createBackupPreview({
          data, photos, sourceData: parsed,
          current: {
            items: storedKeys.filter(key => typeof key === 'string' && key.startsWith('item_')).length,
            photos: storedKeys.filter(key => typeof key === 'string' && key.startsWith('photo_')).length,
            builds: builds.length,
            groupsets: groupsets.length
          }
        })
        pendingZipRestore = { data, photos, preview }
        renderRestorePreview(preview, file.name, hasManifest)
        restorePreviewDialog.showModal()
      } catch (error) {
        pendingZipRestore = null
        alert(`Не удалось проверить ZIP-архив: ${error.message || 'ошибка чтения архива'}. Текущая база не изменена.`)
      } finally {
        e.target.value = ''
      }
    }

    restoreConfirmButton.addEventListener('click', async () => {
      if (!pendingZipRestore || restoreConfirmButton.disabled) return
      const confirmed = confirm('Последнее подтверждение: текущая база будет полностью заменена данными из выбранного архива. Перед заменой сервис сохранит текущие записи для автоматического отката. Продолжить?')
      if (!confirmed) return
      restoreConfirmButton.disabled = true
      restoreConfirmButton.textContent = 'Восстанавливаем…'
      const previousState = {
        items, builds, groupsets, currentBuild, currentBuildItems,
        currentTab: appState.currentTab, currentSubTab: appState.currentSubTab,
        libraryCategory: appState.libraryCategory, librarySearchQuery
      }
      try {
        await applyZipRestore(pendingZipRestore)
        pendingZipRestore = null
      } catch (error) {
        items = previousState.items
        builds = previousState.builds
        groupsets = previousState.groupsets
        currentBuild = previousState.currentBuild
        currentBuildItems = previousState.currentBuildItems
        appState.currentTab = previousState.currentTab
        appState.currentSubTab = previousState.currentSubTab
        appState.libraryCategory = previousState.libraryCategory
        librarySearchQuery = previousState.librarySearchQuery
        try { render() } catch (renderError) { console.error('[MTB Library] Не удалось восстановить интерфейс после ошибки импорта.', renderError); showFatal() }
        const rollbackMessage = error.rollbackError
          ? '\nАвтоматический откат тоже завершился ошибкой. Не закрывай страницу и сохрани доступную копию данных.'
          : '\nЕсли ошибка произошла во время замены, сервис автоматически вернул прежние записи.'
        alert(`Не удалось импортировать ZIP: ${error.message || 'ошибка чтения архива'}.${rollbackMessage}`)
      } finally {
        restoreConfirmButton.disabled = false
        restoreConfirmButton.textContent = 'Заменить текущую базу'
      }
    })
    document.getElementById('cancelZipRestore').addEventListener('click', () => {
      pendingZipRestore = null
      restorePreviewDialog.close()
    })
    restorePreviewDialog.addEventListener('close', () => { pendingZipRestore = null })

    window.filterLibraryItems = (query) => {
      if (typeof query === 'string') librarySearchQuery = query.toLowerCase().trim()
      libraryBrandFilter = document.getElementById('libraryBrandFilter')?.value || ''
      libraryWorkspaceFilter = document.getElementById('libraryWorkspaceFilter')?.value || 'all'
      libraryTypeFilter = document.getElementById('libraryTypeFilter')?.value || 'all'
      const container = document.getElementById('libraryListContainer')
      if (!container) return
      const cards = container.querySelectorAll('.card, .builder-part-card')
      cards.forEach(card => {
        const matches = matchesLibraryFilters({ searchText: card.dataset.searchtext || '', brand: card.dataset.brand || '', inWorkspace: card.dataset.workspace === 'true', type: card.dataset.type || '' }, { query: librarySearchQuery, brand: libraryBrandFilter, workspace: libraryWorkspaceFilter, type: libraryTypeFilter })
        card.style.display = matches ? '' : 'none'
      })
    }

    document.getElementById('importFile').onchange = (e) => {
      const file = e.target.files[0]; if (!file) return
      const reader = new FileReader()
      reader.onload = async (ev) => {
        const previousBuilds = builds, previousGroupsets = groupsets
        try {
          const d = backupService.validateBackupData(JSON.parse(ev.target.result))
          if (!confirm('Заменить все текущие данные данными из JSON? Фотографии будут удалены; для переноса фото используйте ZIP.')) return

          await restoreService.replace({
            matches: key => typeof key === 'string' &&
              (key.startsWith('item_') || key.startsWith('photo_') ||
               ['mbtb_builds', 'mbtb_groupsets', 'mbtb_current_build', 'mbtb_current_build_items', 'mbtb_schema_version'].includes(key)),
            apply: async () => {
            for (const it of d.items) await saveItem({ ...it, photoId: null })
            builds = d.builds.map(b => {
              const history = initializeBuildHistory(b).map(version => ({ ...version, data: Object.fromEntries(Object.entries(version.data || {}).map(([slot, snap]) => [slot, { ...snap, photoId: null }])) }))
              return { ...b, data: Object.fromEntries(Object.entries(b.data || {}).map(([slot, snap]) => [slot, { ...snap, photoId: null }])), history }
            })
            groupsets = d.groupsets
            await saveBuilds()
            await saveGroupsets()
            await set('mbtb_current_build', {})
            await set('mbtb_current_build_items', [])
            await set('mbtb_schema_version', SCHEMA_VERSION)

            // Проверяем фактическую запись перед тем, как сообщить об успехе.
            const keysAfterImport = await keys()
            const importedItemKeys = keysAfterImport.filter(k => typeof k === 'string' && k.startsWith('item_'))
            if (importedItemKeys.length !== d.items.length) {
              throw new Error(`Проверка базы не пройдена: записано деталей ${importedItemKeys.length} из ${d.items.length}`)
            }
            for (const it of d.items) {
              if (!(await get(`item_${it.id}`))) throw new Error(`Не удалось проверить деталь: ${it.brand || ''} ${it.model || ''}`)
            }
            }
          })
          alert('Данные загружены и проверены!')
          location.reload()
        } catch (err) {
          builds = previousBuilds
          groupsets = previousGroupsets
          const rollbackMessage = err.rollbackError
            ? '\nАвтоматический откат тоже завершился ошибкой. Не закрывай страницу и сохрани доступную копию данных.'
            : '\nЕсли ошибка произошла во время замены, сервис автоматически вернул прежние записи.'
          alert(`Ошибка импорта JSON: ${err.message || 'неверный файл'}.${rollbackMessage}`)
        } finally { e.target.value = '' }
      }
      reader.onerror = () => { alert('Не удалось прочитать файл'); e.target.value = '' }
      reader.readAsText(file)
    }

    const dialog = document.getElementById('addDialog'), form = document.getElementById('addForm'), formFields = document.getElementById('formFields'), formType = document.getElementById('formType')

dialog.addEventListener('close', () => {
  saveNewComponentToLibrary = false
  // A cancelled form must never leak its selected photo into the next component.
  photoSelectionToken += 1
  photoProcessingPromise = null
  tempPhotoBlob = null
  removeExistingPhoto = false
  const preview = document.getElementById('currentPhotoPreview')
  if (preview && preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl)
    delete preview.dataset.objectUrl
  }
})

document.getElementById('cancelBtn').onclick = () => {
  saveNewComponentToLibrary = false
  dialog.close()
  editingId = null
}
    function buildFormFields(type, item = null) {
      tempPhotoBlob = null;
      removeExistingPhoto = false;
      formFields.innerHTML = FIELDS[type].map(f => {
        const currentVal = item && item[f.key] !== undefined ? item[f.key] : ''
        const style = f.showIf ? 'display:none;' : '', hiddenAttr = f.showIf ? `data-show-if-key="${f.showIf.key}" data-show-if-val="${f.showIf.value}" style="${style}"` : ''

        const hintKey = HINTS[`${type}.${f.key}`] ? `${type}.${f.key}` : f.key
        const hintIcon = HINTS[hintKey] ? `<span class="hint-icon" onclick="event.preventDefault(); event.stopPropagation(); window.showHint('${hintKey}')">?</span>` : ''

        if (f.type === 'select') {
          let optsHtml = ''
          if (f.key !== 'position') optsHtml += `<option value="" ${!currentVal ? 'selected' : ''}>Не указано</option>`
          optsHtml += f.options.map(o => `<option value="${esc(o)}" ${currentVal === o ? 'selected' : ''}>${esc(o)}</option>`).join('')
          if (currentVal && !f.options.includes(currentVal) && currentVal !== '') optsHtml = `<option value="${esc(currentVal)}" selected>${esc(currentVal)}</option>` + optsHtml
          return `<label ${hiddenAttr}>${f.label} ${hintIcon}<select name="${f.key}">${optsHtml}</select></label>`
        } else if (f.type === 'checkbox') {
          const checked = currentVal === true || currentVal === 'true' ? 'checked' : ''
          return `<label class="checkbox-row" ${hiddenAttr}><input type="checkbox" name="${f.key}" ${checked}> ${f.label} ${hintIcon}</label>`
        }
        return `<label ${hiddenAttr}>${f.label} ${hintIcon}<input type="${f.type}" name="${f.key}" value="${esc(String(currentVal))}" ${f.type === 'number' ? 'step="any"' : ''}></label>`
      }).join('')

      const toggleConditionals = () => {
        formFields.querySelectorAll('[data-show-if-key]').forEach(condLabel => {
          const sourceEl = form.querySelector(`[name="${condLabel.dataset.showIfKey}"]`)
          if (sourceEl) { const isMatch = sourceEl.type === 'checkbox' ? String(sourceEl.checked) === condLabel.dataset.showIfVal : String(sourceEl.value) === condLabel.dataset.showIfVal; condLabel.style.display = isMatch ? 'block' : 'none' }
        })
      }
      form.querySelectorAll('input, select').forEach(el => el.addEventListener('change', toggleConditionals))
      toggleConditionals()

      const ecoSelect = formFields.querySelector('select[name="ecosystem"]')
      if (ecoSelect) {
        if (item && item.customEcosystem) {
          const label = document.createElement('label')
          label.innerHTML = `Своё семейство <input type="text" name="customEcosystem" value="${esc(item.customEcosystem)}" required>`
          formFields.appendChild(label)
        }
        ecoSelect.addEventListener('change', (e) => {
          const isCustom = e.target.value === 'Другое / Своё'
          let customInput = formFields.querySelector('input[name="customEcosystem"]')
          if (isCustom && !customInput) {
            const label = document.createElement('label')
            label.innerHTML = `Своё семейство <input type="text" name="customEcosystem" required>`
            formFields.appendChild(label)
          } else if (!isCustom && customInput) {
            customInput.parentElement.remove()
          }
        })
      }

      const photoHtml = `
        <div class="photo-upload-area">
          ${item && item.photoId ? `<img src="" id="currentPhotoPreview" class="photo-preview" data-photoid="${item.photoId}">` : ''}
          <div>
            <label style="margin:0; cursor:pointer; color:var(--accent); font-weight:bold;">
              📷 Добавить/Изменить фото
              <input type="file" id="photoInput" accept="image/*" style="display:none;">
            </label>
            <div style="font-size:11px; color:var(--muted); margin-top:4px;">Фото сожмется автоматически</div>
            ${item && item.photoId ? '<button type="button" id="removeCurrentPhotoBtn" class="btn-danger" style="margin-top:8px; padding:6px 10px; font-size:12px;">Удалить фото</button>' : ''}
          </div>
        </div>
      `
      formFields.insertAdjacentHTML('beforeend', photoHtml)

      const currentPreview = document.getElementById('currentPhotoPreview')
      if (currentPreview) {
        get(`photo_${item.photoId}`).then(blob => {
          if (blob) setBlobImage(currentPreview, blob)
        })
      }

      const removePhotoBtn = document.getElementById('removeCurrentPhotoBtn')
      if (removePhotoBtn) removePhotoBtn.onclick = () => {
        removeExistingPhoto = true
        const preview = document.getElementById('currentPhotoPreview')
        if (preview) preview.remove()
        removePhotoBtn.remove()
        const note = document.createElement('div')
        note.style.cssText = 'font-size:11px; color:var(--muted); margin-top:6px;'
        note.textContent = 'Фото будет удалено после сохранения изменений.'
        formFields.querySelector('.photo-upload-area > div').appendChild(note)
      }

      document.getElementById('photoInput').onchange = (e) => {
        const file = e.target.files[0]
        if (!file) return
        const selectionToken = ++photoSelectionToken
        tempPhotoBlob = null
        removeExistingPhoto = false
        let previewEl = document.getElementById('currentPhotoPreview')
        if (!previewEl) {
          formFields.querySelector('.photo-upload-area').insertAdjacentHTML('afterbegin', '<img id="currentPhotoPreview" class="photo-preview">')
          previewEl = document.getElementById('currentPhotoPreview')
        }
        if (previewEl.dataset.objectUrl) URL.revokeObjectURL(previewEl.dataset.objectUrl)
        previewEl.dataset.objectUrl = URL.createObjectURL(file); previewEl.src = previewEl.dataset.objectUrl
        photoProcessingPromise = compressImage(file)
          .then(blob => { if (selectionToken === photoSelectionToken) tempPhotoBlob = blob })
          .catch(err => { if (selectionToken === photoSelectionToken) { tempPhotoBlob = null; alert(err.message || 'Ошибка обработки фото') } })
          .finally(() => { if (selectionToken === photoSelectionToken) photoProcessingPromise = null })
      }
    }

    window.showHint = (key) => {
      const text = HINTS[key] || HINTS[String(key).split('.')[1]] || String(key)
      const hintText = document.getElementById('hintText')
      hintText.textContent = text
      hintText.style.whiteSpace = 'pre-line'
      document.getElementById('hintDialog').showModal()
    }

    function openComponentFormForType(type, saveToLibrary = false) {
      if (!FIELDS[type]) return window.quickAddComponent()
      editingId = null
      saveNewComponentToLibrary = !!saveToLibrary
      form.reset(); formType.value = type
      document.getElementById('dialogTitle').textContent = 'Добавить: ' + (TYPE_NAMES[type] || type)
      buildFormFields(type); enhanceGlassSelects(document); dialog.showModal()
    }

    window.openGroupsetAddChooser = () => document.getElementById('groupsetAddDialog').showModal()
    window.openGroupsetPartPicker = () => {
      document.getElementById('groupsetAddDialog').close()
      const select = document.getElementById('groupsetPartType')
      select.innerHTML = '<option value="">Выбери деталь</option>' + GROUPSET_PARTS.map(type => `<option value="${type}">${esc(TYPE_NAMES[type] || type)}</option>`).join('')
      enhanceGlassSelects(document)
      document.getElementById('groupsetPartDialog').showModal()
    }
    document.getElementById('groupsetPartForm').onsubmit = (event) => {
      event.preventDefault()
      const type = document.getElementById('groupsetPartType').value
      if (!GROUPSET_PARTS.includes(type)) return
      document.getElementById('groupsetPartDialog').close()
      openComponentFormForType(type, true)
    }
    window.startGroupsetCreation = () => {
      document.getElementById('groupsetAddDialog').close()
      appState.currentTab = 'groupset'
      appState.currentSubTab = 'crankset'
      appState.libraryCategory = null
      appState.builderSection = null
      render()
      window.scrollTo({ top: 0, behavior: 'instant' })
    }

    // Context-aware add action for every category in the component library.
    // A concrete category opens its own form; only the library root uses the generic picker.
    window.addFromCurrentLibraryCategory = () => {
      const category = appState.libraryCategory
      if (!category || category === 'root') return window.quickAddComponent()
      if (category === 'groupset') return window.openGroupsetAddChooser()
      if (category === 'groupsets') return window.startGroupsetCreation()
      if (FIELDS[category]) return openComponentFormForType(category, true)
      return window.quickAddComponent()
    }

    document.getElementById('fab').onclick = () => {
      // Within a concrete library category, add that exact type directly.
      if (appState.currentTab === 'builder' && appState.builderSection === 'library' && appState.libraryCategory) {
        return window.addFromCurrentLibraryCategory()
      }
      // In the actual groupset workspace, add the currently selected groupset part.
      const groupsetType = appState.currentTab === 'groupset' ? appState.currentSubTab : null
      if (groupsetType && GROUPSET_PARTS.includes(groupsetType)) {
        openComponentFormForType(groupsetType, false)
        return
      }
      if (['dashboard','builder','photos','tools','settings','help','builds'].includes(appState.currentTab)) return window.quickAddComponent()
      const type = (['groupset', 'wheels', 'cockpit'].includes(appState.currentTab)) ? appState.currentSubTab : appState.currentTab
      if (!FIELDS[type]) return window.quickAddComponent()
      openComponentFormForType(type, false)
    }

    window.editItem = (id) => { const item = items.find(i => i.id === id); if (!item) return; editingId = id; formType.value = item.type; document.getElementById('dialogTitle').textContent = 'Редактировать: ' + TYPE_NAMES[item.type]; buildFormFields(item.type, item); enhanceGlassSelects(document); dialog.showModal() }

    form.onsubmit = async (e) => {
      e.preventDefault()
      // Wait for image compression; otherwise a fast Save click can silently omit the photo.
      if (photoProcessingPromise) await photoProcessingPromise
      const fd = new FormData(form)
      const processData = () => {
        const obj = { type: formType.value }
        for (const [k, v] of fd.entries()) { if (k !== 'type' && v.trim() !== '') obj[k] = v.trim() }
        form.querySelectorAll('input[type="checkbox"]').forEach(cb => { obj[cb.name] = cb.checked ? 'true' : 'false' })
        return obj
      }

      const removedPhotoId = editingId ? items.find(i => i.id === editingId)?.photoId : null;
      let newPhotoId = removedPhotoId;
      if (removeExistingPhoto) newPhotoId = null;

      if (tempPhotoBlob) {
        newPhotoId = crypto.randomUUID();
        await set(`photo_${newPhotoId}`, tempPhotoBlob);
      }

      if (editingId) {
        const idx = items.findIndex(i => i.id === editingId)
        if (idx !== -1) {
          const oldItem = items[idx]
          if (oldItem.photoId && oldItem.photoId !== newPhotoId) {
            await cleanupOrphanPhotos(oldItem.photoId, editingId)
          }
          items[idx] = { ...processData(), id: editingId, isSaved: oldItem.isSaved, photoId: newPhotoId, createdAt: oldItem.createdAt || Date.now(), inWorkspace: !!oldItem.inWorkspace }
        }
      } else {
        items.push({ id: crypto.randomUUID(), ...processData(), isSaved: saveNewComponentToLibrary, photoId: newPhotoId, inWorkspace: true, createdAt: Date.now() })
      }

      tempPhotoBlob = null;

      const finalItem = editingId ? items.find(i => i.id === editingId) : items[items.length - 1]
      if (finalItem) await saveItem(finalItem)
      if (removeExistingPhoto && removedPhotoId) await removePhotoEverywhere(removedPhotoId)
      removeExistingPhoto = false
      form.reset(); saveNewComponentToLibrary = false; dialog.close(); editingId = null; render()
    }

    window.deleteItem = async (id) => {
      const item = items.find(i => i.id === id)
      if (!item) return
      if (item.isSaved) {
        if (confirm('Убрать с рабочего стола? (Деталь останется в библиотеке)')) {
          item.inWorkspace = false
          await saveItem(item)
          render()
        }
      } else {
        if (confirm('Удалить этот черновик навсегда?')) {
          await preserveLatestItemInBuildSnapshots(item)
          await cleanupOrphanPhotos(item.photoId, id);
          await deleteItemFromDb(id)
          items = items.filter(i => i.id !== id)
          render()
        }
      }
    }

    const presetDialog = document.getElementById('presetDialog')
    function openPresetDialog(key) {
      currentPresetKey = key; const preset = GROUP_PRESETS[key]; document.getElementById('presetTitle').textContent = preset.label
      document.getElementById('presetCheckboxes').innerHTML = preset.parts.map((p, i) => `<label class="preset-checkbox-row"><input type="checkbox" name="part" value="${i}" checked><span>${TYPE_NAMES[p.type]} — ${esc(p.brand)} ${esc(p.model)}</span></label>`).join('')
      presetDialog.showModal()
    }
    document.getElementById('presetForm').onsubmit = async (e) => {
      e.preventDefault(); const preset = GROUP_PRESETS[currentPresetKey]
      const checked = [...document.querySelectorAll('#presetCheckboxes input[name="part"]:checked')].map(cb => Number(cb.value))
      for (const idx of checked) {
        const newItem = { id: crypto.randomUUID(), ...preset.parts[idx], isSaved: true, inWorkspace: true, createdAt: Date.now() }
        items.push(newItem)
        await saveItem(newItem)
      }
      presetDialog.close(); render()
    }

    function refreshLibraryComparison() {
      if (appState.currentTab === 'builder' && appState.builderSection === 'library' && appState.libraryCategory && !['root','groupsets'].includes(appState.libraryCategory)) render()
    }

    function openDetailsComparison() {
      const available = items.filter(item => item && item.isSaved)
      const result = getComparablePair(comparedItemIds, available)
      if (!result.ok) { alert(result.reason); return }
      const dialog = document.getElementById('detailsComparisonDialog')
      const content = document.getElementById('detailsComparisonContent')
      if (!dialog || !content) return
      content.innerHTML = renderDetailsComparison(result.pair, FIELDS, TYPE_NAMES)
      dialog.showModal()
    }

    bindAppEvents({ documentRef: document, navigation, actions: {
      'start-new-build': () => window.startNewBuild(),
      'open-build': element => window.openBuildDetails(element.dataset.id),
      'compare-builds': () => window.compareSavedBuilds(),
      'open-export': () => window.openMenuSection('export'),
      'filter-library': () => window.filterLibraryItems(document.getElementById('librarySearchInput')?.value),
      'toggle-compare-mode': () => { compareSelectionMode = !compareSelectionMode; if (!compareSelectionMode) comparedItemIds = []; render() },
      'toggle-compare-item': element => { const candidate = items.find(item => item && item.id === element.dataset.id && item.isSaved); if (!candidate) return; if (comparedItemIds.length && !comparedItemIds.includes(candidate.id)) { const first = items.find(item => item && item.id === comparedItemIds[0]); if (first && first.type !== candidate.type) { alert('Выбирай детали одного типа.'); return } } comparedItemIds = toggleComparedIds(comparedItemIds, candidate.id); render() },
      'clear-compare-selection': () => { comparedItemIds = []; render() },
      'open-details-comparison': () => openDetailsComparison(),
      'close-details-comparison': () => document.getElementById('detailsComparisonDialog')?.close(),
      'back-library-root': () => window.backToLibraryRoot(),
      'load-groupset': element => window.loadGroupsetToWorkspace(element.dataset.id),
      'delete-groupset': element => window.deleteGroupset(element.dataset.id),
      'add-to-workspace': element => window.addToWorkspaceFromLibrary(element.dataset.id),
      'edit-item': element => window.editItem(element.dataset.id),
      'delete-from-library': element => window.deleteFromLibrary(element.dataset.id),
      'photo-filter': element => window.setPhotoFilter(element.dataset.filter)
    } })

    window.closeWelcome = () => { document.getElementById('welcomeDialog').close(); localStorage.setItem('mbtb_onboarded', 'true'); }

    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})

    load().then(() => {
      if (!localStorage.getItem('mbtb_onboarded')) {
        document.getElementById('welcomeDialog').showModal();
      }
    }).catch(err => {
      console.error('MTB Library load error:', err)
      alert(`Не удалось безопасно загрузить базу данных: ${err.message || 'неизвестная ошибка'}. Не удаляй данные приложения.`)
    })
