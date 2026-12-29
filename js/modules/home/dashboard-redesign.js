import { RELEASE_MARKER } from '../../core/version.js'
// Visual-only home architecture. Actions are supplied by the integration layer;
// future modules are rendered as disabled placeholders and have no handlers.
function pluralizeRu(count, forms) {
  const mod100 = Math.abs(count) % 100
  const mod10 = mod100 % 10
  if (mod100 > 10 && mod100 < 20) return forms[2]
  if (mod10 > 1 && mod10 < 5) return forms[1]
  if (mod10 === 1) return forms[0]
  return forms[2]
}

export function renderDashboardDesign({ items, builds, savedCount, latestBuild, recentItems, recentHtml, shortcutsHtml, quickHtml, backupReminder, esc }) {
  const sectionGroups = [
    { id: 'garage', number: '01', title: 'Гараж', subtitle: 'Велосипед, сборки и конфигурации', cards: [
      { id: 'builder', title: 'Сборщик велосипеда', description: 'Основная рабочая сборка', icon: '⚙' },
      { id: 'compatibility', title: 'Совместимость', description: 'Проверка выбранных компонентов', icon: '◈' },
      { id: 'builds', title: 'Мои сборки', description: 'Сохранённые проекты и конфигурации', icon: '▣' }
    ]},
    { id: 'components', number: '02', title: 'Компоненты', subtitle: 'Каталог и собственная коллекция деталей', cards: [
      { id: 'library', title: 'Каталог деталей', description: 'Характеристики и карточки компонентов', icon: '▤' },
      { id: 'workspace', title: 'Рабочий стол', description: 'Детали текущей сборки', icon: '▦' },
      { id: 'groupsets', title: 'Групсеты', description: 'Трансмиссии и готовые наборы', icon: '⛓' },
      { id: 'photos', title: 'Фотоархив', description: 'Снимки и фотографии компонентов', icon: '▧' }
    ]},
    { id: 'workshop', number: '03', title: 'Мастерская', subtitle: 'Расчёты, технические данные и помощь', cards: [
      { id: 'service', title: 'Сервис', description: 'Обслуживание, интервалы и журнал работ', icon: '🛠' },
      { id: 'geometry', title: 'Geometry Lab', description: 'Геометрия, посадка и сравнение настроек', icon: '📐' },
      { id: 'tools', title: 'Инструменты и расчёты', description: 'Техническая база и калькуляторы', icon: '⌁' },
      { id: 'torque', title: 'Моменты затяжки', description: 'Справочные значения крепежа', icon: '🔧' },
      { id: 'help', title: 'Руководство', description: 'Навигация и подсказки', icon: 'ⓘ' }
    ]},
    { id: 'data', number: '04', title: 'Данные и настройки', subtitle: 'Управление приложением и резервными копиями', cards: [
      { id: 'backup', title: 'Резервная копия', description: 'Экспорт, импорт и восстановление', icon: '⇅' },
      { id: 'settings', title: 'Настройки', description: 'Внешний вид и параметры приложения', icon: '⚙' }
    ]}
  ]
  const plannedGroups = [
    { title: 'Upgrade Planner', description: 'План апгрейдов, бюджет и очередность замен', icon: '↗', tag: 'В ПЛАНАХ' },
    { title: 'Профили велосипедов', description: 'Несколько байков и отдельные гаражи', icon: '🚲', tag: 'В ПЛАНАХ' },
    { title: 'Diagnostics Lab', description: 'Расширенная диагностика стандартов и узлов', icon: '◈', tag: 'В ПЛАНАХ' }
  ]
  const groupHtml = sectionGroups.map(group => `
    <section class="dash-module-group" aria-labelledby="dash-group-${group.id}">
      <div class="dash-module-group-head"><span class="dash-group-number">${group.number}</span><div><h3 id="dash-group-${group.id}">${group.title}</h3><p>${group.subtitle}</p></div></div>
      <div class="dash-module-list">${group.cards.map(item => `<button class="dash-module-button" type="button" data-dashboard-action="${item.id}"><span class="dash-module-icon">${item.icon}</span><span class="dash-module-copy"><strong>${item.title}</strong><small>${item.description}</small></span><span class="dash-module-arrow" aria-hidden="true">↗</span></button>`).join('')}</div>
    </section>`).join('')
  const plannedHtml = plannedGroups.map(item => `
    <button class="dash-planned-button" type="button" disabled aria-disabled="true">
      <span class="dash-planned-icon">${item.icon}</span><span class="dash-planned-copy"><strong>${item.title}</strong><small>${item.description}</small></span><span class="dash-planned-tag">${item.tag}</span>
    </button>`).join('')

  return `
    <div class="dashboard dashboard-redesign">
      <div class="dash-build-marker">${RELEASE_MARKER}</div>
      <section class="dash-command-stage" aria-label="Главная панель MTB Library">
        <button class="dash-hero-tile" type="button" data-dashboard-action="builder">
          <span class="dash-hero-topline"><span>MTB LIBRARY</span><span>01 / GARAGE</span></span>
          <span class="dash-hero-orbit" aria-hidden="true"><img src="assets/enduro-bike.webp" alt=""></span>
          <span class="dash-hero-copy"><small>ТВОЁ ПРОСТРАНСТВО</small><strong>Велосипед.<br>Детали. Сборки.</strong><em>ОТКРЫТЬ ГАРАЖ <b>↗</b></em></span>
          <span class="dash-hero-glint" aria-hidden="true"></span>
        </button>
        <div class="dash-shortcut-column">
          <div class="dash-shortcut-heading"><span>БЫСТРЫЙ ДОСТУП</span><span>НАВИГАЦИЯ</span></div>
          <button class="dash-add-orb" type="button" data-dashboard-action="addComponent" aria-label="Добавить компонент"><span>＋</span><small>ДОБАВИТЬ ДЕТАЛЬ</small></button>
          <div class="dash-glass-shortcuts">${shortcutsHtml}</div>
        </div>
      </section>
      <section class="dash-custom-actions"><div class="dash-custom-actions-head"><span>БЫСТРЫЕ ДЕЙСТВИЯ</span><small>Настраивается в параметрах главного экрана</small></div><div class="dash-quick-custom">${quickHtml}</div></section>
      ${backupReminder}
      <section class="dash-directory" aria-labelledby="dash-directory-title">
        <div class="dash-directory-heading"><div><span class="dash-section-kicker">WORKSPACE MAP</span><h2 id="dash-directory-title">Разделы приложения</h2><p>Каждая зона отвечает за свою часть работы с велосипедом.</p></div><span class="dash-directory-count">04 ЗОНЫ · 14 РАЗДЕЛОВ</span></div>
        <div class="dash-module-grid">${groupHtml}</div>
      </section>
      <section class="dash-roadmap" aria-labelledby="dash-roadmap-title">
        <div class="dash-directory-heading"><div><span class="dash-section-kicker">ROADMAP / RESERVED SPACE</span><h2 id="dash-roadmap-title">Новые разделы</h2><p>Места уже предусмотрены в навигации. Пока это только дизайн-заготовки.</p></div><span class="dash-roadmap-status">ПЛАНИРУЕТСЯ</span></div>
        <div class="dash-planned-grid">${plannedHtml}</div>
      </section>
      <section class="dash-overview-bottom" aria-label="Состояние библиотеки">
        <div class="dash-overview-panel dash-latest-build-panel">
          <div class="dash-panel-head"><div><div class="dash-panel-title">Последний проект</div><div class="dash-panel-sub">Быстрое продолжение работы</div></div><button class="dash-project-link" data-dashboard-action="builds" type="button">Все проекты ↗</button></div>
          ${latestBuild ? `<article class="dash-project"><div class="dash-project-visual" data-dashboard-build-cover="${esc(latestBuild.id)}">${latestBuild.coverPhotoId ? `<img alt="Обложка сборки" data-cover-photo="${esc(latestBuild.coverPhotoId)}">` : '<span class="build-cover-placeholder" aria-hidden="true"><strong>MTB</strong><small>BUILD COVER</small></span>'}</div><div class="dash-project-info"><div><strong>${esc(latestBuild.name)}</strong><small>Сохранённая сборка · ${new Date(latestBuild.date || Date.now()).toLocaleDateString('ru-RU')}</small></div><button class="dash-project-link" data-safe-action="openBuildDetails" data-arg="${esc(latestBuild.id)}" type="button">Открыть →</button></div></article>` : `<div class="dash-empty">Сохранённых сборок пока нет. Создай конфигурацию в Сборщике.</div>`}
          <div class="dash-stats"><div class="dash-stat"><b>${items.length}</b><span>Компоненты</span></div><div class="dash-stat"><b>${builds.length}</b><span>Сборки</span></div><div class="dash-stat"><b>${savedCount}</b><span>В библиотеке</span></div></div>
        </div>
        <div class="dash-overview-panel dash-recent-panel"><div class="dash-panel-head"><div><div class="dash-panel-title">Недавние компоненты</div><div class="dash-panel-sub">Последние добавленные детали</div></div><span class="dash-pill">${recentItems.length} ${pluralizeRu(recentItems.length, ['запись', 'записи', 'записей'])}</span></div><div class="dash-recent">${recentHtml}</div><button class="dash-recent-open" type="button" data-dashboard-action="library">Открыть каталог деталей <span>↗</span></button></div>
      </section>
      <footer class="dash-footer"><span>MTB LIBRARY · YOUR MTB WORKSPACE</span><span>Данные хранятся на этом устройстве</span></footer>
    </div>`
}
