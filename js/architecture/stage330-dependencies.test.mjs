import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 3.3 keeps dependency rules in a small standalone module', () => {
  const dependencies = read('js/builder/dependencies.js')
  const rules = read('js/builder/dependency-rules.js')
  const app = read('js/app.js')
  const view = read('js/modules/builder/compatibility-view.js')
  assert.match(dependencies, /export function getBuildDependencyGraph/)
  assert.match(dependencies, /dependency-rules\.js/)
  assert.match(rules, /export const RELATIONS/)
  assert.ok(statSync(new URL('../../js/builder/dependencies.js', import.meta.url)).size < 5000)
  assert.ok(statSync(new URL('../../js/builder/dependency-rules.js', import.meta.url)).size < 7000)
  assert.doesNotMatch(app, /const RELATIONS = \[/)
  assert.match(view, /getBuildDependencyGraph/)
})

test('Stage 3.3 release marker and Service Worker cache are aligned', () => {
  assert.match(read('js/app.js'), /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
  assert.match(read('sw.js'), /mtb-library-/)
  assert.match(read('sw.js'), /\.\/js\/builder\/dependencies\.js/)
  assert.match(read('sw.js'), /\.\/js\/builder\/completeness\.js/)
  assert.match(read('sw.js'), /\.\/js\/builder\/dependency-rules\.js/)
})

test('Stage 3.3 preserves IndexedDB identity and schema', () => {
  assert.match(read('js/database/schema.js'), /SCHEMA_VERSION\s*=\s*2/)
  assert.match(read('js/storage/idb-keyval.js'), /keyval-store/)
  assert.match(read('js/storage/idb-keyval.js'), /keyval/)
})


test('Builder places completeness, compatibility checks, and dependency relations in clear order', () => {
  const app = read('js/app.js')
  const completeness = app.indexOf('id="compatDependencies"')
  const summary = app.indexOf('id="compatSummary"')
  const checks = app.indexOf('id="compatResult"')
  const relations = app.indexOf('id="compatRelations"')
  assert.ok(completeness >= 0 && completeness < summary && summary < checks && checks < relations)
  const view = read('js/modules/builder/compatibility-view.js')
  assert.match(view, /compat-relations-group/)
  assert.match(view, /не результат проверки совместимости/)
})
