import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 3.1 keeps app.js as a thin integration layer for compatibility rendering', () => {
  const app = read('js/app.js')
  assert.match(app, /renderCompatibilityView/)
  assert.doesNotMatch(app, /function evaluateCompatibility/)
  assert.doesNotMatch(app, /const statusPriority = \{/)
  assert.ok(statSync(new URL('../../js/app.js', import.meta.url)).size < 140000)
})

test('compatibility rules are split into focused small modules', () => {
  const modules = [
    'js/compatibility/engine.js',
    'js/compatibility/pair-checks.js',
    'js/compatibility/wheel-checks.js',
    'js/compatibility/limit-checks.js',
    'js/compatibility/drivetrain-checks.js',
    'js/compatibility/summary.js',
    'js/builder/dependencies.js',
    'js/modules/builder/compatibility-view.js', 'js/modules/builder/projects-view.js', 'js/modules/builder/build-covers.js',
    'js/modules/library/filters.js', 'js/modules/library/groupsets-view.js', 'js/modules/home/backup-reminder.js', 'js/modules/photos/screen.js', 'js/builder/build-insights.js'
  ]
  for (const path of modules) {
    assert.ok(statSync(new URL(`../../${path}`, import.meta.url)).size < 10000, `${path} stays under 10 KB`)
  }
})

test('Service Worker precaches every new core module and uses the new release cache', () => {
  const sw = read('sw.js')
  assert.match(sw, /mtb-library-/)
  for (const path of [
    'js/compatibility/pair-checks.js', 'js/compatibility/wheel-checks.js',
    'js/compatibility/limit-checks.js', 'js/compatibility/drivetrain-checks.js',
    'js/compatibility/summary.js', 'js/builder/dependencies.js',
    'js/modules/builder/compatibility-view.js', 'js/modules/builder/projects-view.js', 'js/modules/builder/build-covers.js',
    'js/modules/library/filters.js', 'js/modules/library/groupsets-view.js', 'js/modules/home/backup-reminder.js', 'js/modules/photos/screen.js', 'js/builder/build-insights.js'
  ]) assert.ok(sw.includes(`./${path}`), `${path} is precached`)
})

test('Stage 3.1 does not alter the IndexedDB schema or storage identity', () => {
  assert.match(read('js/database/schema.js'), /SCHEMA_VERSION\s*=\s*2/)
  assert.match(read('js/storage/idb-keyval.js'), /keyval-store/)
  assert.match(read('js/storage/idb-keyval.js'), /keyval/)
})
