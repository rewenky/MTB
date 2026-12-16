import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderBackupReminder } from '../modules/home/backup-reminder.js'
import { renderLibraryFilters, matchesLibraryFilters } from '../modules/library/filters.js'
import { renderSavedGroupsets, renderGroupsetParts } from '../modules/library/groupsets-view.js'
import { renderBuildsView, renderBuildComparison, renderBuildInsights } from '../modules/builder/projects-view.js'
import { summarizeBuild, compareBuilds } from '../builder/build-insights.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = path => readFile(resolve(root, path), 'utf8')

test('backup reminder appears for never-exported and 30-day-old backups, but not recent backups', () => {
  assert.match(renderBackupReminder(0, 1000000000), /ещё не создавалась/)
  const now = 10000000000000
  assert.equal(renderBackupReminder(now - 29 * 86400000, now), '')
  assert.match(renderBackupReminder(now - 30 * 86400000, now), /30 дн\. назад/)
})

test('library filters expose brand, workspace and component type controls', () => {
  const html = renderLibraryFilters([
    { brand: 'Shimano', type: 'cassette' },
    { brand: 'SRAM', type: 'chain', inWorkspace: true }
  ], { typeNames: { cassette: 'Кассета', chain: 'Цепь' }, allowType: true, groupParts: ['cassette','chain'] })
  assert.match(html, /id="libraryBrandFilter"/)
  assert.match(html, /id="libraryWorkspaceFilter"/)
  assert.match(html, /id="libraryTypeFilter"/)
  assert.match(html, /Shimano/)
  assert.match(html, /SRAM/)
})

test('library filter predicate combines query, brand, workspace and type without false positives', () => {
  const card = { searchText: 'shimano deore cassette', brand: 'Shimano', inWorkspace: true, type: 'cassette' }
  assert.equal(matchesLibraryFilters(card, { query: 'deore', brand: 'Shimano', workspace: 'yes', type: 'cassette' }), true)
  assert.equal(matchesLibraryFilters(card, { brand: 'SRAM' }), false)
  assert.equal(matchesLibraryFilters(card, { workspace: 'no' }), false)
  assert.equal(matchesLibraryFilters(card, { type: 'chain' }), false)
})

test('build insight summary totals known values and counts missing values', () => {
  const summary = summarizeBuild({ data: {
    selFrame: { id: 'f', weight: 1200, price: 5000, type: 'frame' },
    selFork: { id: 'fork', weight: 1700, type: 'fork' }
  } })
  assert.equal(summary.componentCount, 2)
  assert.equal(summary.weightGrams, 2900)
  assert.equal(summary.priceRub, 5000)
  assert.equal(summary.priceMissing, 1)
  assert.match(renderBuildInsights(summary), /Сводка сборки/)
})

test('projects page renders compare selectors and component-level differences', () => {
  const first = { id: 'a', name: 'Bike A', data: { selFrame: { id: 'f', brand: 'Brand', model: 'Frame' } } }
  const second = { id: 'b', name: 'Bike B', data: { selFrame: { id: 'g', brand: 'Brand', model: 'Other frame' } } }
  const page = renderBuildsView([first, second], summarizeBuild, () => null)
  assert.match(page, /compareBuildA/)
  assert.match(page, /compareBuildB/)
  assert.match(renderBuildComparison(first, second, summarizeBuild, compareBuilds, () => null), /Other frame/)
})

test('all added feature modules are included in Service Worker precache', async () => {
  const sw = await read('sw.js')
  for (const path of [
    'js/builder/build-insights.js',
    'js/modules/builder/projects-view.js',
    'js/modules/library/filters.js',
    'js/modules/home/backup-reminder.js'
  ]) {
    assert.ok(sw.includes(`./${path}`), `${path} is precached`)
    assert.equal(existsSync(resolve(root, path)), true)
  }
})

test('groupset list and component archive screens render in their dedicated module', () => {
  assert.match(renderSavedGroupsets([{ id: 'g1', name: 'Shimano', partIds: ['a','b'] }]), /Мои группсеты/)
  const html = renderGroupsetParts([{ id: 'c1', type: 'cassette', brand: 'Shimano', model: 'Deore', isSaved: true }], { typeNames: { cassette: 'Кассета' }, fields: { cassette: [{ key: 'model', label: 'Модель' }] } })
  assert.match(html, /groupset-part-card/)
  assert.match(html, /Shimano Deore/)
})

test('Google Fonts requests are cached separately for repeat offline use and survive app cache updates', async () => {
  const sw = await read('sw.js')
  assert.match(sw, /const FONT_CACHE = 'mtb-library-fonts-v1'/)
  assert.match(sw, /fonts\.googleapis\.com/)
  assert.match(sw, /fonts\.gstatic\.com/)
  assert.match(sw, /response\.type === 'opaque'/)
  assert.match(await read('index.html'), /fonts\.googleapis\.com[\s\S]*?crossorigin="anonymous"/)
  assert.match(sw, /key !== FONT_CACHE/)
})

test('new UI actions use the delegated data-action registry', async () => {
  const app = await read('js/app.js')
  const events = await read('js/core/events.js')
  assert.match(events, /documentRef\.addEventListener\('click', dispatchAction\)/)
  for (const action of ['start-new-build','open-build','compare-builds','open-export','filter-library','back-library-root','load-groupset','delete-groupset','add-to-workspace','edit-item','delete-from-library','photo-filter']) {
    assert.ok(app.includes(`'${action}':`), `missing delegated action ${action}`)
  }
})

test('app keeps the existing IndexedDB schema and stays within the integration-file size budget', async () => {
  const app = await read('js/app.js')
  const schema = await read('js/database/schema.js')
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
  assert.match(app, /renderBuildsView/)
  assert.match(app, /renderLibraryFilters/)
  assert.ok(Buffer.byteLength(app) < 140000)
})
