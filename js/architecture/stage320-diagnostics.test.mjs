import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 3.2 keeps diagnostic logic outside the application entry point', () => {
  const app = read('js/app.js')
  const view = read('js/modules/builder/compatibility-view.js')
  assert.doesNotMatch(app, /explainCompatibilityCheck/)
  assert.match(view, /diagnostics\/explain\.js/)
})

test('Stage 3.2 diagnostics are precached and the release marker matches', () => {
  const sw = read('sw.js')
  const app = read('js/app.js')
  assert.match(sw, /mtb-library-/)
  assert.match(sw, /\.\/js\/diagnostics\/explain\.js/)
  assert.match(app, /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
})

test('Stage 3.2 leaves IndexedDB schema and identity untouched', () => {
  const schema = read('js/database/schema.js')
  const adapter = read('js/storage/idb-keyval.js')
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
  assert.match(adapter, /keyval-store/)
  assert.match(adapter, /keyval/)
})
