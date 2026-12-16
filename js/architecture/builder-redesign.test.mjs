import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

test('Build Studio has a dedicated hero, live workspace counters and five MTB system groups', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderBuilderLanding()')
  const end = html.indexOf('function renderBuilderView()', start)
  const view = html.slice(start, end)
  for (const phrase of ['BUILD STUDIO', 'Твоя сборка', 'Системы велосипеда', 'Рама и подвеска', 'Групсет', 'Тормозная система', 'Колёса', 'Кокпит', 'Недавно добавлено']) {
    assert.ok(view.includes(phrase), `Build Studio includes ${phrase}`)
  }
  assert.match(view, /builder-studio-hero/)
  assert.match(view, /builder-stats-row/)
  assert.match(view, /builder-config-progress/)
})

test('component library root groups component types and displays per-category and in-build counts', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderLibraryList()')
  const end = html.indexOf('function renderCompat()', start)
  const library = html.slice(start, end)
  assert.match(library, /builder-library-groups/)
  assert.match(library, /builder-library-group/)
  assert.match(library, /builder-library-counts/)
  assert.match(library, /в сборке/)
  assert.match(library, /builder-groupset-tile/)
  assert.doesNotMatch(library, /class="category-list"/)
})

test('library component cards keep compact photos, omit unspecified specs and preserve add/delete actions', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderLibraryList()')
  const end = html.indexOf('function renderCompat()', start)
  const library = html.slice(start, end)
  assert.match(library, /builder-part-card/)
  assert.match(library, /builder-part-thumbnail/)
  assert.match(library, /String\(value\)\.trim\(\) !== 'Не указано'/)
  assert.match(library, /addToWorkspaceFromLibrary/)
  assert.match(library, /deleteFromLibrary/)
  assert.match(library, /loadPhotoThumbnails\(main/)
})

test('library and projects are nested under Builder, not standalone Home destinations', async () => {
  const html = await read('index.html')
  const start = html.indexOf('const HOME_CARDS = [')
  const end = html.indexOf('function getQuickActions()', start)
  const cards = html.slice(start, end)
  assert.doesNotMatch(cards, /id: 'library'/)
  assert.doesNotMatch(cards, /id: 'builds'/)
  assert.match(html, /openBuilderSection\('library'\)/)
  assert.match(html, /openBuilderSection\('builds'\)/)
})

test('Build Studio redesign does not modify IndexedDB schema version', async () => {
  const schema = await read('js/database/schema.js')
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
})


test('configurator first-use empty state sends users to the saved frame catalog, not the workspace', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderCompat()')
  const end = html.indexOf('const RU_NAMES', start)
  const emptyState = html.slice(start, end)
  assert.match(emptyState, /Сначала добавь раму в каталог/)
  assert.match(emptyState, /openLibraryCategory\('frame'\)/)
  assert.doesNotMatch(emptyState, /openWorkspaceCategory\('frame'\)/)
})

test('configurator heading provides a direct route back to the component catalog', async () => {
  const html = await read('index.html')
  assert.match(html, /Конфигуратор<\/h2>/)
  assert.match(html, /Каталог деталей <span>↗<\/span>/)
})


test('Builder progress reads the same normalized keys used by the configurator', async () => {
  const app = await read('js/app.js')
  assert.match(app, /landingParts = Object\.fromEntries/)
  assert.match(app, /getBuildCompleteness\(landingParts\)/)
  assert.match(app, /currentBuild\?\.\[key\]/)
})

test('saving a project requires a name and at least one selected component', async () => {
  const html = await read('index.html')
  const start = html.indexOf("document.getElementById('buildSaveForm').onsubmit")
  const end = html.indexOf('window.loadBuildToCompat', start)
  const saveHandler = html.slice(start, end)
  assert.match(saveHandler, /\.trim\(\)/)
  assert.match(saveHandler, /if \(!name\)/)
  assert.match(saveHandler, /if \(!hasComponents\)/)
  assert.match(saveHandler, /Нельзя сохранить пустую сборку/)
})

test('saved projects can be updated in place after loading, without changing their identity or creation date', async () => {
  const html = await read('index.html')
  assert.match(html, /let activeBuildId = null/)
  assert.match(html, /activeBuildId = build\.id/)
  assert.match(html, /const existingIndex = activeBuildId \? builds\.findIndex/)
  assert.match(html, /builds\[existingIndex\] = \{ \.\.\.existingBuild, \.\.\.projectData \}/)
  assert.match(html, /date: existingBuild \? existingBuild\.date : now/)
  assert.match(html, /updatedAt: now/)
})

test('starting a new project clears the active project context and current temporary selections only', async () => {
  const html = await read('index.html')
  const start = html.indexOf('window.startNewBuild = async')
  const end = html.indexOf('window.openSaveBuildDialog =', start)
  const handler = html.slice(start, end)
  assert.match(handler, /activeBuildId = null/)
  assert.match(handler, /currentBuildItems = \[\]/)
  assert.match(handler, /mbtb_current_build_items/)
  assert.match(html, /window\.startNewBuild = async/)
  assert.match(await read('js/modules/builder/projects-view.js'), /data-action="start-new-build"/)
})

test('projects are sorted by most recently updated and retain their original creation date', async () => {
  const html = await read('index.html')
  assert.match(await read('js/modules/builder/projects-view.js'), /\[\.\.\.builds\]\.sort\(\(a,b\) => \(b\.updatedAt \|\| b\.date \|\| 0\) - \(a\.updatedAt \|\| a\.date \|\| 0\)\)/)
})


test('deleting the currently edited project clears its edit context', async () => {
  const html = await read('index.html')
  assert.match(html, /builds = builds\.filter\(b => b\.id !== id\)[\s\S]*?if \(activeBuildId === id\) activeBuildId = null/)
})
