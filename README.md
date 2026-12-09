# MTB Library

## Локальный запуск

Открывайте папку проекта в VS Code и запускайте `index.html` через Live Server. ES-модули и Service Worker не рассчитаны на запуск через `file://`.

## Структура

- `js/data/catalog.js` — поля, подсказки, названия типов и пресеты.
- `js/compatibility/engine.js` — чистая функция расчёта проверок совместимости.
- `js/compatibility/engine.test.mjs` — базовые автоматические тесты движка (Node.js).

## Запуск тестов движка

Из корневой папки проекта выполните:

```bash
node --test js/compatibility/engine.test.mjs
```


## Stage 1 — Data schema v2

- Added `js/database/schema.js` with `SCHEMA_VERSION = 2` and semantic states for supported yes/no fields: `yes`, `no`, `unknown`, `not_applicable`.
- Added an idempotent local IndexedDB migration from schema v1 to v2. Original component values are preserved; semantic state metadata is added.
- JSON and ZIP exports now write `backupVersion: 2` and `schemaVersion: 2`.
- JSON/ZIP imports continue to accept legacy backups without a version and v1 backups, then normalize them to schema v2.
- Missing wheel setup values now remain `Не указано` instead of silently defaulting to Tubeless.
- Service Worker cache updated to `mtb-library-v10` and includes `js/database/schema.js`.

Automated checks:

```bash
node --test js/compatibility/engine.test.mjs js/database/schema.test.mjs
```


## Build snapshot deletion fix

Before a component is permanently deleted from the library, the app now copies its latest live data into every saved build snapshot that references the component ID. After deletion, saved builds therefore retain the latest version (for example, Polygon Siskiu) rather than the older original snapshot (for example, IT Capra). The Service Worker cache was bumped to v12.

## Dashboard visual update

- Added a graphite dashboard inspired by `mtb_library_dashboard_concept.html`.
- Moved quick actions to the top of the home screen.
- Added a dedicated component workspace/category view so existing component lists remain reachable.
- Kept the saved builds, component library, photo gallery, groupsets, compatibility builder, torque reference, import/export, and help flows.
- Missing component-card values are displayed as `Не указано` rather than an em dash.
- Service Worker cache updated to `mtb-library-v13`.

The first pass has passed inline JavaScript syntax checks and the 13 existing automated compatibility/schema tests. Browser interaction testing is still required.
