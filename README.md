## 4.0.9 — Вилка и переключатель

- Вилка в Geometry Lab: чёрные верхние трубы вместо золотых, цельная корона, штаны с пыльниками, аркой и лапкой под ось.
- Задний переключатель: петух, параллелограмм, длинная лапка, зубчатые ролики; цепь проходит через них.

## 4.0.8 — Реалистичный чертёж в Geometry Lab

- Чертёж хардтейла перерисован в миллиметрах: настоящие диаметры колёс, звёзд и роторов, толщины труб, вилка с параллельными ногами и точным offset, цепь огибает звёзды, тормоза на дальней стороне.
- Длина цепи: добавлен запас 2 звена, результат округляется вверх до чётного.
- Подпись про sag совпадает с расчётом (20–35 %).
- Обложка проекта показывается во всю ширину карточки; блок сравнения появляется при двух и более проектах.


## Stage 4.0.0 — Приглушённое стекло и новая структура

- Новая навигация из пяти групп: Гараж, Каталог, Студия, Сервис, Инструменты. Телефон — плавающая стеклянная панель со скользящим индикатором; десктоп (от 1080 px) — боковая панель. Внутри группы — «таблетки» подразделов.
- Приглушённая палитра, топографический фон, стеклянный хром (панели, диалоги), карточки без blur ради производительности.
- Возвращены анимации: пружина и свечение при нажатии кнопок, подъём при наведении, переходы экранов, открытие диалогов. Учтены prefers-reduced-motion и prefers-reduced-transparency.
- Новый раздел «Сервис»: пробег, состояние узлов, журнал работ, плановые проверки. Данные хранятся в IndexedDB (`mbtb_service`), входят в JSON/ZIP-резервные копии и восстанавливаются вместе с ними; при удалении проекта его записи удаляются.
- Новый раздел Geometry Lab: reach, stack, база, trail, передаточные числа, sag, длина цепи.
- Схема данных (IndexedDB v2) не менялась; старые резервные копии без сервиса открываются.
- Service Worker: кэш `stage4-0-0-glass`, новые файлы добавлены в список.

## Stage 3.5.0 — Build Studio Revolution

- Reframed the saved-builds screen as an MTB garage / Build Studio with a clearer heading and explanatory copy.
- Added live garage overview metrics: saved projects, aggregate component count, projects with covers, and most recent project update. Metrics derive from saved build records and do not invent missing component data.
- Improved responsive styling for the studio summary; four metrics on wide layouts and two columns on narrow mobile screens.
- Kept existing project open, compare, create-new-build, cover, and history flows intact.
- IndexedDB v2 and existing project/photo records remain unchanged.

# MTB Library

## Локальный запуск

Открывайте папку проекта в VS Code и запускайте `index.html` через Live Server. ES-модули и Service Worker не рассчитаны на запуск через `file://`.

## Структура

- `js/data/catalog.js` — поля, подсказки, названия типов и пресеты.
- `js/compatibility/engine.js` — чистая функция расчёта проверок совместимости.
- `js/compatibility/engine.test.mjs` — автоматические тесты движка совместимости.
- `js/database/schema.js` — версия схемы данных и нормализация семантических состояний.
- `js/database/schema.test.mjs` — автоматические тесты схемы и миграции записей.
- `js/storage/idb-keyval.js` — локальный минимальный адаптер IndexedDB с совместимым форматом хранилища `keyval-store/keyval`.

## Автоматические тесты

Из корневой папки проекта выполните:

```bash
node --test $(find js -name '*.test.mjs' -print)
```

## Stage 1 — Data schema v2

- `SCHEMA_VERSION = 2`.
- В записях поддерживаются семантические состояния `yes`, `no`, `unknown`, `not_applicable`.
- Локальная миграция v1 → v2 идемпотентна: версия схемы записывается после обработки компонентов, сохранённых сборок и текущей конфигурации.
- JSON и ZIP-экспорт записывают `backupVersion: 2` и `schemaVersion: 2`.
- Импорт принимает старые резервные копии без версии и копии v1, затем нормализует их к v2.
- Неуказанные параметры колёс не подменяются значением Tubeless.

## Сохранение снимков сборок

Перед окончательным удалением компонента его последняя версия копируется в сохранённые снимки сборок, которые на него ссылаются. После удаления сборка сохраняет актуальный снимок компонента.

## Reliability pass — декабрь 2026

- IndexedDB-адаптер переведён с внешнего ESM CDN на локальный модуль. Формат существующей базы `keyval-store/keyval` сохранён.
- Пустая новая база больше не показывает сообщение о переносе старых данных.
- Класс оформления главной страницы снимается при переходе на другие экраны; галерея определяется только на экране фотографий.
- Поле `position` экранируется при выводе в карточках.
- Добавлен корректный `.nojekyll` для GitHub Pages.
- Service Worker обновлён до `mtb-library-v16`; JSZip кэшируется после первого успешного получения с CDN и может использоваться офлайн при наличии сохранённой копии.
- JSON-импорт теперь сохраняет заменяемые записи до начала операции, проверяет фактическую запись и пытается восстановить прежнюю базу при ошибке.

## Ограничения проверки

Автоматические Node.js-тесты и синтаксические проверки не заменяют проверку в браузере. После обновления нужно отдельно проверить реальную IndexedDB, импорт/экспорт ZIP, запуск офлайн после первого онлайн-запуска и PWA на телефоне.

## Stage 1.3.1 — repository layer

- Added `js/database/repository.js` as the single application-facing gateway to the existing IndexedDB adapter.
- Preserved database `keyval-store`, object store `keyval`, and all existing key names (`item_*`, `photo_*`, `mbtb_builds`, `mbtb_groupsets`, etc.).
- Added domain operations for items, builds, groupsets, and photos. Item saves normalize records to Schema v2 and verify the saved record.
- The current UI now imports item save/delete operations through the repository. Existing generic storage operations are temporarily exposed through the repository for a gradual, low-risk migration.
- Added isolated repository tests using an in-memory adapter; no browser database is touched by those tests.

This is the first incremental data-layer step. Existing migration and backup flows remain in the UI for now and will be moved in later substeps after their behavior is separately tested.

## Stage 1.3.2 — migration service

- Extracted legacy `mbtb_items` migration and Schema v1 → v2 migration into `js/database/migrations.js`.
- The service uses the existing repository adapter and preserves the existing database name, object store, and key names.
- Legacy migration completion is marked only after all old records have been copied successfully.
- Schema version is updated only after all supported records and builder snapshots have been migrated.
- Databases with a schema version newer than the running app are rejected without overwriting their data.
- Added isolated migration tests; the browser database is not accessed by Node.js tests.

## Stage 1.3.3 — backup preparation service

- Added `js/database/backup.js` for backup payload creation, backup validation, and photo collection.
- JSON and ZIP export now use the backup service for the shared versioned payload; ZIP export obtains photo blobs through the same service.
- JSON and ZIP import use the same centralized validator before any database replacement begins.
- Existing JSON/ZIP file dialogs and transactional import/rollback behavior remain in the UI for this incremental step; moving the restore transaction is reserved for the next substep.
- Added isolated tests for payload versioning, v1 normalization, malformed backup rejection, and photo collection.


## Stage 1.3.4 — restore transaction and rollback

- Added `js/database/restore.js` to centralize safe replacement of selected IndexedDB records.
- JSON and ZIP import now use the same restore service: existing values are snapshotted before mutation; partial imported records are removed and the snapshot is restored if writing or verification fails.
- ZIP import validates saved item and photo counts and verifies each imported item/photo before the restore transaction is considered complete. Legacy SRAM ecosystem labels are normalized inside the protected import operation.
- The existing database name, object store, schema version, key names, photo blobs, build snapshots, JSON/ZIP payload formats, and PWA behavior are preserved.
- Service Worker cache version updated to `mtb-library-v20` and includes the restore module.
- Added isolated restore tests for successful replacement, verification-failure rollback, and snapshot-read failure.


## Stage 1.4.1 — UI state and navigation extraction

Primary screen state is centralized in `js/core/state.js`; navigation actions are in `js/core/navigation.js`; primary menu and tab event binding is in `js/core/events.js`. Existing database services and persisted key names remain unchanged.

Проверка этапа 1.4.1: `node --test js/database/*.test.mjs js/compatibility/*.test.mjs js/core/*.test.mjs` (35 тестов). Для проверки в браузере открой `index.html` через локальный сервер или Acode; запуск через `file://` может блокировать ES-модули.


## Stage 1.4.2 — menu event extraction

- Service Worker cache version advanced to `mtb-library-v21` so updated navigation assets are refreshed.


- Menu section activation is now registered in `js/core/events.js`; inline `onclick` calls were removed from the primary menu entries.
- Menu entries support keyboard activation with Enter and Space.
- The menu close control is handled through a declarative `data-close-dialog` attribute.
- Main tab navigation remains connected to the existing navigation controller. No IndexedDB keys, schema, backup formats, or persisted records were changed.
- Added isolated event-binding tests in `js/core/events.test.mjs`.

Проверка этапа 1.4.2: `node --experimental-default-type=module --test js/compatibility/*.test.mjs js/database/*.test.mjs js/core/*.test.mjs`. Автоматические тесты не заменяют проверку интерфейса в Acode/браузере.

## Stage 1.4.3 — screen rendering extraction

- Moved current-screen dispatch out of the main inline module into `js/modules/router.js`.
- Added focused screen modules for the dashboard/help/workspace overview, library, and builder/compatibility views.
- Existing screen renderers, data services, navigation state, IndexedDB keys, schema version, saved builds, and photo storage remain in place; this step changes where screen dispatch is coordinated, not the screen contents.
- Service Worker cache version advanced to `mtb-library-v22` and includes all new screen modules.
- Added isolated route tests for home, library, builder, and catalog fallback paths.

Проверка этапа 1.4.3: `node --experimental-default-type=module --test js/compatibility/*.test.mjs js/database/*.test.mjs js/core/*.test.mjs js/modules/*.test.mjs`. Автоматические тесты не заменяют проверку интерфейса в Acode/браузере.


## Stage 1.5.1 — CSS extraction and navigation scroll fix

- Extracted the existing styles into `css/themes.css`, `css/base.css`, `css/components.css`, and `css/layout.css`; style rules and their load order are preserved.
- Navigation to a new main tab or content section now resets the document scroll position to the top, preventing a shorter screen from appearing already scrolled to its bottom after the previous screen was long.
- Service Worker cache advanced to `mtb-library-v23` and now precaches all four stylesheets.
- IndexedDB schema, persisted keys, saved builds, photos, and backup formats were not changed.
- Added a navigation test verifying the scroll reset.


## Stage 1.5 — UI structure and styles (completed for current screens)

- Extracted shared visual rules into four ordered stylesheets: themes, base, components, and layout.
- Extracted screen dispatch and the existing Home, Library, and Builder screen renderers into focused modules.
- The current product does not yet have separate Tools and Settings screens; technical reference dialogs and settings-like controls remain within the existing application shell. They should only be extracted when their behavior can be isolated without changing the user workflow.

## Stage 1.6.1 — architecture verification and torque dialog focus fix

- Fixed the torque-reference dialog so it opens with focus on its heading using `preventScroll`, and resets the document scroll before and after opening. The help-page shortcut now uses the same navigation path.
- Service Worker cache advanced to `mtb-library-v24`.
- Added architecture tests for extracted module/style presence, Service Worker precache coverage, IndexedDB identity/schema stability, and torque-dialog focus behavior.
- Audit result: the data layer is separated (repository, migrations, backup, restore); navigation/state/events and three screen renderers are separated; styles are split. The remaining large inline application module still coordinates form workflows, rendering helpers, and many legacy UI actions. Splitting that module further is the next architectural task, but should be done by feature with regression tests rather than a risky all-at-once rewrite.
- No IndexedDB keys, schema version, saved build format, photo storage, or backup format were changed.

Проверка этапа 1.6.1: `node --experimental-default-type=module --test js/compatibility/*.test.mjs js/database/*.test.mjs js/core/*.test.mjs js/modules/*.test.mjs js/architecture/*.test.mjs`.


## Stage 2.2 · Liquid Glass & Builder Integration

This stage starts the new graphite / cold-silver design system and navigation architecture.

- Removed the duplicate hamburger menu and introduced separate Help and Settings actions in the header.
- Added a four-destination mobile bottom dock (Home, Builder, Photos, Tools) with actual backdrop blur, translucent graphite material, silver edge lighting and safe-area spacing.
- Consolidated compatibility, saved component library, workspace categories and saved builds under the Builder workspace. Existing IndexedDB records, keys, schema version 2, snapshots and photo blobs are preserved.
- Added a Tools landing page with basic assembly guidance, fatigue-aware workflow tips, SAG / gearing / pressure / dimension converters, and a categorized technical knowledge directory.
- Added initial Settings controls for glass blur/glow, three home quick actions, mobile home cards, and data backup.
- Added a custom visual treatment for panels, dialogs, selects and forms. Select fields retain their native values but use custom glass listboxes, including keyboard navigation and support inside modal dialogs.
- The Help page remains a separate header destination. The grouped standards reference dialog (frame, suspension, drivetrain, wheels, brakes, cockpit, etc.) is intentionally reserved for a later content pass.
- The Tools knowledge categories establish the content structure; the deep technical articles, standards tables and sourced component guides are not yet filled in. They will be developed as a separate content pass.

No IndexedDB schema migration is performed by this stage.


### Stage 2.2.1 — исправление навигации главной
- Исправлены обработчики карточек и быстрых действий главной страницы: вместо конфликтующих inline `onclick` применены data-атрибуты и отдельные обработчики событий.
- Добавлены регрессионные тесты на открытие всех основных действий.
- Обновлён кэш Service Worker до `mtb-library-stage2-2-1`.


### Stage 2.3.0 — Build Studio visual redesign
- Rebuilt the Builder overview as a dedicated MTB Build Studio: large graphite / cold-silver hero with a custom MTB line-art illustration, clear current-build call-to-action, live counters, a progress indicator, five component-system panels, recent parts and a garage/projects shortcut.
- Replaced the old equal-weight labels with a contextual Builder navigation: Overview, My Build, Component Catalog and Projects. Compatibility remains the working engine behind the configurator view rather than a detached top-level page.
- Rebuilt the library root as five grouped component systems with per-component counts, in-build counts and a dedicated groupset tile. The old plain vertical category/count list is removed.
- Reworked saved component cards into compact photo / information cards with concise spec chips, current-build state and separate add/remove controls. `Не указано` values continue to be omitted.
- Reworked saved builds and groupsets into a more visual project gallery. Removed Library and Builds as separate Home cards; they are accessed through Builder.
- Preserved IndexedDB name/store, schema version 2, existing data keys, photo blobs, project snapshots and backup formats. No storage migration was introduced.
- Updated Service Worker cache to `mtb-library-stage2-3-0`.

### Stage 2.3.2 — reliability fixes after code audit
- Closing the component form now invalidates any pending photo-compression task and clears its temporary image state, preventing a cancelled photo from being attached to the next component.
- Saving waits for an active photo-compression task, preventing a fast submit from silently saving without the selected image.
- Glass select popups are closed when their containing native dialog closes, avoiding stale active controls after cancelling/reopening forms.
- ZIP generation now catches packaging errors and shows a useful message instead of leaving an unhandled promise rejection.
- Updated the visible build marker and Service Worker cache to Stage 2.3.2.
- No IndexedDB database identity, schema, keys, records, photo blobs, or backup payload format changed.
- JSZip 3.10.1 is now bundled locally under `vendor/` and precached by the Service Worker, so ZIP import/export no longer depends on a live CDN request after installation. Its MIT license is included alongside the library.


### Stage 2.3.3 — navigation, gallery and select positioning
- Added a short screen-entry transition for Home, Builder, Tools and Photos; reduced-motion preferences disable the animation.
- Replaced the mobile dock's abruptly toggled active background with a single animated glass indicator that slides between the four destinations.
- Reworked the Photo archive into a responsive gallery with grouped filters (including one combined Groupset filter), image viewer, photo counts and retained delete action.
- Consolidated drivetrain / groupset component records into one virtual `Групсет` category in the Builder catalog and workspace. Existing component type IDs and IndexedDB records remain unchanged.
- Glass select popups now use the browser top layer via the Popover API when available, remain inside their modal dialog for modal interaction, and calculate available space above/below the trigger to stay within the viewport. A dialog fallback remains for browsers without Popover API support.
- Service Worker cache updated to `mtb-library-stage2-3-4`. No IndexedDB schema, database name, keys, or backup formats changed.
- Validation: 78 automated tests pass; app inline module and all JS modules pass syntax checks; dropdown positioning and selection were exercised in Chromium at a 390×720 mobile viewport.

## Stage 2.4.0 — Builder workflow

- В навигации Build Studio раздел «Моя сборка» переименован в «Конфигуратор».
- В заголовке конфигуратора добавлен прямой переход в каталог деталей.
- Исправлен первый шаг пустого конфигуратора: если рама ещё не выбрана, кнопка открывает сохранённый каталог рам, а не рабочий стол, который показывает только уже добавленные компоненты.
- IndexedDB и формат сохранённых сборок не менялись; версия схемы остаётся 2.
- Service Worker cache: `mtb-library-stage2-4-0`.

## Stage 2.4.1 — Builder workflow safeguards
- Исправлен индикатор заполнения текущей сборки: он теперь читает те же нормализованные ключи (`Frame`, `Fork` и т. д.), которые использует конфигуратор, вместо несовпадающих DOM-ID (`selFrame`, `selFork`).
- Сохранение проекта теперь требует непустое название и хотя бы один выбранный компонент; пустые проекты больше не создаются.
- Обновлён видимый маркер сборки и Service Worker cache до `mtb-library-stage2-4-1`.
- IndexedDB identity, schema version 2, storage keys, project snapshots and backup formats remain unchanged.
- Validation: 82 automated tests pass; all JavaScript files pass `node --check`; ZIP integrity verified.


## Stage 2.4.2 — project editing workflow
- Loading a saved project now establishes an explicit edit context. Saving from the configurator updates that same project instead of silently creating a duplicate.
- Updating a project preserves its ID and original creation date, records `updatedAt`, and places recently edited projects first in the Projects gallery.
- The save dialog changes its title and primary action when editing an existing project.
- The Projects page's “New build” action starts a clean configuration and clears only the temporary current-build selections; saved library records and previous project snapshots remain untouched.
- Deleting the project currently being edited clears the edit context so a later save cannot accidentally recreate it under a stale ID.
- IndexedDB database identity, schema version 2, existing keys, component records, photos, and backup format are unchanged.
- Service Worker cache: `mtb-library-stage2-4-2`.
- Validation: 86 automated tests pass; JavaScript syntax and ZIP integrity verified.


## Stage 2.5.0 — Settings module extraction
- Extracted the Settings screen and its preference event handlers from the large inline application module into `js/modules/settings/screen.js`.
- Extracted the Help screen into `js/modules/help/screen.js`, keeping its content and anchor navigation intact.
- The application shell now supplies settings data and the export navigation callback; the Settings module owns its own rendering and control bindings.
- Existing localStorage preference keys and values are unchanged (`mtb_glass_blur`, `mtb_glass_glow`, `mtb_quick_actions`, `mtb_mobile_home_cards`).
- Added focused tests for settings rendering, export navigation, appearance persistence, validation of distinct quick actions, and Help content/safety guidance.
- Updated the visible application marker and Service Worker cache to `2.5.0`; added the new module to the offline precache.
- IndexedDB identity, schema version 2, records, project snapshots, photos, and backup formats remain unchanged.

## Stage 2.6.0 — адаптивность интерфейса

- Добавлен общий адаптивный слой для широких экранов, планшетов, компактных телефонов и короткой альбомной ориентации.
- Рабочая область на широких экранах использует большую доступную ширину; каталоги компонентов и фото перестраиваются в более плотные сетки.
- Для планшетов заданы отдельные правила компоновки Builder, главной страницы и галереи.
- На компактных телефонах уплотнены шапка и карточки, формы переходят в одноколоночный режим, диалоги ограничены размерами окна и сохраняют прокрутку.
- Для очень узких экранов предусмотрены отдельные правила карточек, характеристик и кнопок формы; для короткой альбомной ориентации уменьшена нижняя навигация.
- Добавлены общие ограничения против горизонтального переполнения, единая видимая клавиатурная подсветка фокуса и минимальная высота основных элементов управления.
- Сохранены существующие safe-area отступы, reduced-motion и reduced-transparency режимы.
- Видимый маркер и Service Worker cache обновлены до 2.6.0; CSS уже включён в precache.
- IndexedDB identity, schema version 2, storage keys, saved build snapshots, photos and backup formats remain unchanged.
- Validation: 90 automated tests pass; JavaScript syntax and ZIP integrity verified. Physical-device checks at phone/tablet/desktop sizes remain necessary before closing Stage 2.6.


## Stage 2.7.0 — единый калькулятор

- Четыре разрозненные карточки расчётов заменены одной компактной панелью.
- Выпадающий список переключает три режима: SAG, передаточное отношение и конвертер единиц.
- В режиме конвертера есть второй список: давление (bar/PSI) или длина (мм/дюймы).
- Добавлена цифровая клавиатура с цифрами, десятичным разделителем, сменой знака, Backspace и очисткой.
- Поле выбирается нажатием на него; значения сохраняются при переключении между режимами в рамках открытого экрана.
- Расчёт давления выполняет только перевод единиц и не предлагает давление для конкретного райдера или велосипеда.
- IndexedDB и формат резервных копий не изменялись.
- Видимый маркер и Service Worker cache обновлены до 2.7.0.


## Stage 2.7.1 — unified interface system

- Added shared graphite / silver glass design tokens for surfaces, borders, typography, focus rings and radii.
- Unified common buttons, form controls, labels, dialog corners, empty states and action rows while preserving component-specific behavior.
- Kept the compact calculator and IndexedDB schema/data contracts unchanged.
- Updated the in-app build marker and Service Worker cache to 2.7.1.


## Stage 2.8.0 — целостность интерфейса

- Добавлен отдельный слой `css/consistency.css`, который подключается после базовых и экранных стилей.
- Сведены к общей визуальной системе поверхности и заголовки главной, сборщика, фотоархива, инструментов, настроек и справки.
- Унифицированы состояния фокуса клавиатуры, отключённых элементов, интерактивных строк и групп действий.
- Сохранены индивидуальные макеты разделов, логика калькулятора, навигация, IndexedDB и формат резервных копий.
- Новый CSS добавлен в precache; маркер приложения и кэш Service Worker обновлены до 2.8.0.


## Stage 2.8.1 — карточки группсета и контекстное добавление

- Карточки деталей в категории «Групсет» получили отдельный компактный вариант оформления для телефонов: уменьшенная зона фото, более плотные характеристики и аккуратная строка действий. Обычные карточки каталога не затронуты.
- Кнопка «+» в категории «Групсет» открывает форму только для выбранного типа детали (например, кассета или шатуны), без общего выбора категорий.
- Новая деталь, добавленная из библиотеки группсета, сразу сохраняется в каталоге и доступна в этой категории; из рабочего пространства сохраняется прежний сценарий черновика.
- IndexedDB, схема v2, существующие записи и формат резервных копий не изменялись.
- Обновлены маркер приложения и кэш Service Worker до 2.8.1.

## Stage 2.8.2 — Groupset add flow
- The Groupset library plus button now opens a choice between creating a complete groupset and adding an individual drivetrain/brake component.
- Individual component creation is limited to `GROUPSET_PARTS` and saves the new component to the library.
- Creating a complete groupset opens the dedicated groupset workspace, where parts can be assembled and saved as a named set.
- The generic plus behavior outside Groupset views is unchanged. IndexedDB schema and storage keys are unchanged.


## Stage 2.8.3 — контекстное добавление для всех категорий

- Кнопка «+» внутри конкретной категории каталога открывает форму именно этой категории, а не общий список выбора.
- Новые детали сохраняются в библиотеке (`isSaved: true`) и доступны для добавления в сборку.
- Корень каталога по-прежнему открывает общий выбор категории.
- Категория «Групсет» сохраняет выбор между созданием группсета целиком и добавлением отдельной детали.
- Страница «Мои группсеты» сразу открывает создание нового набора.
- Остальные разделы и схема IndexedDB не менялись.

## Stage 2.9 — каталог и конфигуратор

- В карточках компонентов библиотеки добавлено прямое редактирование сохранённой детали; изменение открывает существующую форму компонента и сохраняет запись под прежним ID.
- В категории «Групсет» появился поиск по бренду, модели и типу компонента, по той же логике, что и в остальных категориях каталога.
- Кнопки добавления, редактирования и удаления собраны в более удобную адаптивную строку для мобильных экранов.
- Сохранены снимки деталей в проектах, формат резервных копий, IndexedDB `keyval-store/keyval`, object store `keyval` и Schema v2.
- Обновлены маркер приложения и кэш Service Worker до 2.9.0.


## Stage 2.10.0 — интерфейсная архитектура

- Встроенный JavaScript-модуль вынесен из `index.html` в `js/app.js`; точка входа подключается отдельным module script.
- Импорты переведены на пути относительно `js/app.js`.
- Service Worker обновлён и предварительно кэширует новую точку входа.
- Существующие экраны, inline-обработчики совместимости, структура IndexedDB и формат резервных копий сохранены.
- Это безопасный первый архитектурный разрез: дальнейшее выделение доменных сервисов из `js/app.js` остаётся отдельной задачей, чтобы не ломать общий контекст приложения одним большим переносом.


## Stage 3.0.0 — ядро совместимости

Первый этап развития основного технического ядра сборщика. Проверки размеров колёс рамы и ободов теперь выполняются независимо от наличия выбранной вилки; для Mullet отдельно учитываются переднее колесо 29" и заднее 27.5". Нераспознанные описания штока рулевой больше не считаются автоматически прямым стандартом — движок возвращает статус `unknown`. Добавлены регрессионные тесты для этих сценариев.

Формат IndexedDB, существующие ключи, записи деталей, сохранённые сборки и резервные копии не менялись. Версия интерфейса и кэш Service Worker обновлены до 3.0.0.


## Stage 3.1.0 — модульное ядро сборщика

- Движок совместимости разделён на небольшие независимые блоки: парные стандарты, колёса, ограничения компонентов и трансмиссия. `engine.js` теперь только координирует эти проверки.
- Сводка результатов вынесена в отдельный чистый модуль; отображение совместимости — в адаптер Builder.
- Добавлена карта комплектности основных узлов: трансмиссии, колёс, тормозов, рулевого управления и базы велосипеда. Отсутствующие компоненты показываются как подсказки, не как ошибки совместимости.
- `app.js` больше не содержит большой функции отрисовки совместимости; её логика находится в отдельном модуле Builder.
- Сохранены текущие форматы IndexedDB, записи деталей, снимки проектов и резервные копии.
- Обновлены маркер сборки и кэш Service Worker до 3.1.0.


## Stage 3.2.0 — объяснимая совместимость

- Добавлен отдельный модуль `js/diagnostics/explain.js`: единые названия статусов, причины и следующие шаги для диагностики.
- В конфигураторе результаты `fail`, `warn`, `unknown` и `info` получили компактное раскрывающееся пояснение.
- Для распространённых групп стандартов добавлены адресные следующие шаги; неизвестные данные не превращаются в предположение о совместимости.
- `app.js` не получил новой логики диагностики: она вынесена в отдельный модуль.
- IndexedDB и формат сохранённых сборок не менялись.


## Stage 3.2.1 — промежуточная оптимизация производительности

- Фотографии карточек компонентов загружаются лениво: чтение Blob из IndexedDB начинается при приближении карточки к экрану. Повторные запросы одной фотографии в рамках одновременной загрузки объединяются.
- Добавлены `loading="lazy"` и `decoding="async"` для миниатюр. Удалены отложенные таймеры, запускавшие загрузку всех фото после отрисовки каталога.
- Большая иллюстрация Build Studio переведена из PNG в WebP: сохранено визуальное содержимое, размер файла существенно уменьшен.
- Создан небольшой `js/storage/photo-thumbnails.js`; `app.js` только подключает его. IndexedDB, фотографии как Blob и формат резервных копий не менялись.


## Stage 3.3.0 — умные зависимости сборки

- Карта связей компонентов расширена отдельными отношениями: рама и вилка/рулевая/каретка/задняя втулка, трансмиссия, пары втулка–обод, обод–покрышка, тормоз–ротор и руль–вынос/грипсы.
- В конфигураторе появился отдельный блок «Связи выбранных компонентов»: он показывает, какие связанные позиции уже выбраны, а какие ещё стоит добавить или проверить.
- Для каждой связи добавлена конкретная причина проверки. Выбор обоих компонентов отмечается как наличие пары, но не подменяет результат движка совместимости.
- Связи активируются только при выборе хотя бы одного участника пары; пустая сборка не получает искусственных предупреждений.
- Логика обхода находится в `js/builder/dependencies.js`, а декларативная карта связей — отдельно в `js/builder/dependency-rules.js`; `app.js` не получил карту правил. IndexedDB, сохранённые проекты, фотографии и резервные копии не менялись.


### Уточнение интерфейса Stage 3.3.0

Блоки конфигуратора расположены в порядке: комплектность узлов → сводка и автоматические проверки совместимости → информационная карта связей компонентов. Связи визуально отделены от диагностических статусов и прямо обозначены как справочная информация, а не вердикт совместимости. Для обновлённого Service Worker используется отдельный cache key, чтобы исправленная разметка не оставалась в старом кэше.


## Stage 3.3.1 — исправления технической совместимости

- Двухподвесная рама теперь требует выбора заднего амортизатора; хардтейл с выбранным амортизатором получает явную ошибку. Неуказанный тип рамы не считается подтверждением совместимости.
- Связь «Рама ↔ Амортизатор» добавлена в карту зависимостей. Комплектность подвески появляется только для двухподвесной рамы или когда амортизатор уже выбран.
- Смешанная пара SRAM Eagle AXS и механической манетки/переключателя теперь получает статус `fail`, а не `warn`.
- Некорректный чейнлайн больше не может выводить `NaN`; отсутствующие или нечисловые данные дают `unknown`. Аналогично обрабатываются максимальная звезда кассеты и пределы компонентов.
- При выбранных связанных компонентах отсутствующие/некорректные данные клиренса, размера звезды, диаметра ротора и сочетания обод–покрышка больше не пропускаются молча.
- Эвристика ширины обода и покрышки теперь информационная (`info`) в обычном диапазоне и прямо указывает, что не заменяет таблицу совместимости производителя; выход за широкий ориентировочный диапазон даёт `warn`.
- В карточки тормозов и роторов добавлены необязательные поля максимальной/фактической толщины; при наличии обоих компонентов проверка толщины возвращает `ok`, `fail` или `unknown`, не делая предположений при пустых данных.
- Совпадение общего семейства рулевой EC/ZS/IS и типа штока теперь информационное, пока в карточках нет точных диаметров верхней/нижней посадки и опорного кольца; приложение не выдаёт такое совпадение за полную проверку посадочных размеров.
- Карта зависимостей содержит 29 уникальных связей; дублирующихся пар нет.
- Обновлён ключ кэша Service Worker до `mtb-library-stage3-3-1-compatfix`, чтобы клиент получил исправленные модули.
- IndexedDB Schema v2, имена базы и ключи хранения, формат проектов/фотографий/резервных копий не менялись. Мобильная разметка и стили не менялись.
- Полный запуск `node --test $(find js -name '*.test.mjs' -print)`: 173/173 тестов пройдено.


## Stage 3.4.0 — комплектность сборки

- Добавлена отдельная чистая функция `js/builder/completeness.js`: она считает заполненность 22 базовых позиций хардтейла и 23 позиций двухподвеса. Задний амортизатор не требуется для явно указанного хардтейла; для двухподвеса он обязателен.
- В конфигураторе появился общий процент комплектности, список отсутствующих компонентов и отдельный список незаполненных ключевых технических характеристик. Эти показатели не подменяют движок совместимости.
- Добавлена разбивка по узлам: основа велосипеда, подвеска, трансмиссия, тормоза, колёса и кокпит.
- Ключевые характеристики проверяются по типу компонента; часть полей становится обязательной только при наличии связанной детали (например, толщина ротора и допустимая толщина для выбранного тормоза).
- Главная Build Studio использует ту же функцию и динамический знаменатель, а не жёсткие `23` позиции.
- Обновлены Service Worker cache key и список precache-ресурсов. IndexedDB Schema v2, имена базы/ключей, структура сохранённых проектов, фото и резервных копий не менялись.
- Мобильные стили дополнены компактной адаптивной разметкой блока комплектности; существующие экраны и навигация не перестраивались.
- Полный запуск `node --test $(find js -name '*.test.mjs' -print)`: 181/181 тестов пройдено.

## Ограничения Stage 3.4

Процент отражает только наличие обязательных компонентов, а не безопасность, качество или фактическую совместимость велосипеда. Отдельный список характеристик показывает пустые ключевые поля; корректность введённых значений и совместимость по-прежнему оцениваются диагностическим движком. Проверка реального отображения на Android после обновления остаётся отдельным smoke-тестом.


## Stage 3.4.0 — hardening patch

- Подсказки выводятся через `textContent`; переносы строк сохраняются CSS-свойством `white-space: pre-line`, поэтому содержимое не интерпретируется как HTML.
- `.nojekyll` добавлен в корень проекта и архива для GitHub Pages.
- Проверки парных стандартов теперь называют конкретные незаполненные поля, например ««у рамы: стандарт каретки» и «у каретки: стандарт».
- Ошибки чтения сохранённых настроек записываются в консоль и приводят к безопасным значениям по умолчанию. Если интерфейс не удаётся восстановить после ошибки импорта, вызывается единая функция `showFatal()`.
- Добавлен регрессионный тест, который сверяет локальные JS-импорты с precache Service Worker, а также проверки подсказок, обработки ошибок и `.nojekyll`.
- Ключ Service Worker обновлён до `mtb-library-stage3-4-0-hotfix2`, чтобы браузеры не продолжали использовать старый набор файлов.
- Схема IndexedDB v2, имена базы и ключей, формат сборок, фотографий и резервных копий не менялись.

При каждом релизе, меняющем файлы приложения, обновляйте значение `CACHE` в `sw.js`. Это заставляет браузер создать новый кеш и загрузить актуальные ресурсы.


## Stage 3.4.0 — Hotfix 2

- Формулировка недостающих данных для пары «Каретка ↔ Рама» сокращена до формата «у рамы: … · у каретки: …».
- Тесты Service Worker проверяют стабильный префикс `mtb-library-`, а не номер конкретного релиза.
- Аварийный экран после неудачного восстановления интерфейса вынесен в `showFatal()`.
- Ключ кеша обновлён до `mtb-library-stage3-4-0-hotfix2`.


### Дополнительная проверка офлайн-ресурсов (Hotfix 2 QA)

Архитектурные тесты теперь проверяют не только JavaScript-импорты: каждый путь из `ASSETS` должен существовать в проекте, а локальные ресурсы, подключённые через `index.html` и CSS (`url()` / `@import`), должны присутствовать в precache Service Worker. Это помогает поймать две отдельные ошибки: ссылку на удалённый файл в кеше и забытый локальный ресурс, который не загрузится офлайн. Изменения касаются тестов и документации; поведение приложения и версия runtime-кеша не менялись.

## 3.4.0 Hotfix 3 — проекты, фильтры и резервные копии

- В карточках сохранённых проектов показываются известный суммарный вес, известная стоимость и количество замечаний совместимости. Неуказанные значения не подменяются нулями: отдельно показывается число компонентов без данных.
- В деталях проекта появилась сводка по компонентам, весу, цене и результатам проверки совместимости. Это оценка по заполненным полям, а не гарантия фактической массы или полной совместимости.
- Добавлено сравнение двух сохранённых сборок по слотам компонентов, а также по суммарным известным весу и цене.
- В категориях библиотеки добавлены фильтры по бренду и наличию на рабочем столе; в общей категории группсета доступен также фильтр по типу детали.
- Главная страница напоминает о ZIP-резервной копии, если её ещё не создавали или последняя копия старше 30 дней. Дата обновляется после запуска ZIP-экспорта.
- Запросы Google Fonts и WOFF2 от Google Fonts кешируются Service Worker после первого успешного сетевого получения и сохраняются между обновлениями кеша приложения. Это обеспечивает повторную офлайн-загрузку шрифта после первого онлайн-открытия; файлы WOFF2 пока не включены непосредственно в репозиторий.
- Вынесены экраны фотоархива и группсетов, представление проектов, фильтры библиотеки, сводки сборки и напоминание о резервной копии в отдельные модули. Размер `js/app.js` уменьшен примерно на 11 КБ относительно Hotfix 2.
- Для новых экранов и элементов добавлены `data-action` и один делегированный обработчик кликов / ввода / выбора. Старые шаблоны приложения ещё содержат inline-обработчики и глобальные `window.*`; их полная миграция оставлена на отдельный этап, чтобы не менять все старые сценарии разом.
- IndexedDB schema остаётся v2; формат данных и ключи хранения не менялись.


## Hotfix 4 — сравнение деталей

- В каталоге деталей добавлена компактная кнопка «Сравнить». После включения режима можно выбрать максимум две сохранённые детали одного типа.
- Сравнение открывается в отдельном диалоге; отличающиеся характеристики подсвечиваются, отсутствующие данные явно помечаются.
- Выбор сохраняется при перерисовке списка и фильтрации, сбрасывается кнопкой «Сбросить» или при выходе из режима.
- Добавлен модуль `js/modules/library/compare.js` и тесты правил выбора/рендеринга.
- Service Worker cache: `mtb-library-stage3-4-0-hotfix4`.


## Hotfix 5 — надёжность резервных копий

- ZIP-экспорт сохраняет исходный формат фотографий JPEG, PNG и WebP, а импорт восстанавливает соответствующий MIME-тип и исходный ключ IndexedDB.
- Для новых ZIP добавлен манифест с датой, версией схемы и количеством деталей, сборок, групсетов и фото. При импорте эти количества сверяются до изменения базы; старые ZIP без манифеста остаются совместимыми.
- Импорт ZIP включает проверку CRC32, проверяет имена и повторяющиеся файлы фотографий, а также не принимает неизвестные расширения и вложенные пути.
- Некорректные списки сборок и групсетов больше не превращаются молча в пустые массивы.
- Весь ZIP-экспорт, включая чтение фотографий, находится внутри обработки ошибок; приложение показывает понятное сообщение вместо необработанного отказа.
- Интерфейс резервирования предупреждает, что данные хранятся в браузере, и рекомендует хранить ZIP отдельно от устройства.
- IndexedDB schema v2, имена базы и ключей, структура деталей, сборок и групсетов не менялись. Импорт старых архивов без манифеста и JPEG-фотографий остаётся поддержан.
- Service Worker cache обновлён до `mtb-library-stage3-4-0-hotfix5`.


## Hotfix 7 — предпросмотр и безопасное восстановление ZIP

- ZIP сначала полностью читается и проходит CRC32, структурную проверку данных, проверку фотографий и манифеста; до завершения preflight IndexedDB не меняется.
- Перед восстановлением показываются количества деталей, сборок, групсетов и фотографий в архиве, сравнение с текущей базой, размер фотографий и отсутствующие фото-ссылки.
- Восстановление требует отдельного второго подтверждения. Отмена закрывает предпросмотр без изменения базы.
- Перед заменой `createRestoreService` делает снимок затрагиваемых ключей; после записи проверяются количества и фактическое чтение деталей, сборок, групсетов и фотографий. При сбое выполняется автоматический откат.
- Старые ZIP без манифеста сохраняют поддержку и помечаются в предпросмотре. Формат IndexedDB v2 не менялся.
- Добавлен модуль предпросмотра с отдельными тестами; Service Worker cache обновлён до `mtb-library-stage3-4-0-hotfix7`.
- Реальный Android/browser smoke-тест не выполнялся.

## Hotfix 8 — история версий сборок

- Для каждой сохранённой сборки ведётся история до 40 версий; старые версии хранят снимки компонентов, заметок и настроек колёс.
- При обновлении проекта новая версия создаётся только при фактическом изменении содержимого; служебные флаги рабочего пространства не создают ложных версий.
- Для существующих проектов без истории создаётся исходная версия при первом запуске Hotfix 8. Старые данные и формат IndexedDB v2 не меняются.
- В карточке проекта доступна хронология, сравнение выбранной версии с последней и восстановление старой версии.
- Восстановление не удаляет последующие версии: оно создаёт новую версию с причиной «Восстановление версии N».
- История сохраняется внутри записи сборки и переносится существующими JSON/ZIP экспортом и импортом.
- Добавлены тесты и Service Worker precache для новых модулей.

## Hotfix 9 — compact catalog cards

- Ordinary component and groupset cards now show only the first three populated specifications by default.
- Remaining specifications are preserved and can be expanded with the native “Все характеристики” disclosure; no saved component data is modified.
- Component photos use contained scaling with preserved aspect ratio instead of being cropped to fill the thumbnail.
- Mobile thumbnail widths and card spacing adapt for narrow screens.
- Added isolated tests for progressive specification rendering. IndexedDB schema v2 and all existing record keys remain unchanged.


## Hotfix 10 — обложки сборок

- В деталях проекта можно назначить отдельную фотографию-обложку; она отображается на главной странице и в списке проектов.
- Обложки хранятся в существующем фото-хранилище IndexedDB и входят в ZIP/JSON-совместимую структуру сборок через `coverPhotoId` и общий фотоархив.
- Старые проекты без обложек продолжают работать; схема IndexedDB v2 не менялась.

## 3.4.1 — стабилизация обложек и фотоистории

- Сохранение и удаление обложки теперь откатывают изменения модели в памяти, если запись сборки в IndexedDB завершается ошибкой.
- При неудачном сохранении временный файл обложки удаляется; предыдущая обложка очищается только после успешного сохранения новой ссылки.
- Ошибка очистки старого фото журналируется отдельно и не выдаётся за ошибку уже завершённого сохранения.
- Проверка целостности базы и предпросмотр восстановления ZIP учитывают `photoId` в снимках всех сохранённых версий сборки. Фотографии, нужные старой версии, больше не помечаются как бесхозные или пропущенные.
- Заглушка обложки заменена на нейтральную графическую плашку MTB без эмодзи.
- Service Worker cache обновлён до `mtb-library-stage3-4-1`; IndexedDB schema v2, имена ключей и формат резервных копий сохранены.
- Добавлены тесты реального поведения контроллера обложек при успехе и ошибках сохранения/очистки, а также тесты ссылок на фотографии в старых версиях.

## 3.5.0 Mono Design System

- Replaced the active visual override with a mobile-first monochrome design layer (`css/design-system.css`).
- The UI now uses matte black surfaces, clear white primary actions, restrained borders, consistent radii and accessible focus states.
- Liquid Glass is retained as a future visual direction label only; the current interface intentionally avoids applying blur/glass effects indiscriminately.
- Removed the required remote font dependency from the critical visual path? The Manrope web font remains optional and cached by the existing font-cache flow; system font fallbacks keep the app readable offline.
- Updated the Service Worker asset list and cache version for the new stylesheet.
- No IndexedDB schema, feature logic, import/export flow or application navigation behavior changed in this design pass.
