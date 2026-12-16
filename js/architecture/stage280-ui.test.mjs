import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 2.8.2 loads one shared interface layer after screen-specific styles', () => {
  const html = read('index.html')
  assert.match(html, /css\/layout\.css/)
  assert.match(html, /css\/consistency\.css/)
  assert.ok(html.indexOf('css/layout.css') < html.indexOf('css/consistency.css'))
})

test('Stage 2.8.2 applies shared hierarchy across Home, Builder, Photos, Tools and Settings', () => {
  const css = read('css/consistency.css')
  for (const selector of ['.dash-panel', '.settings-panel', '.calculator-shell', '.builder-system-card', '.photo-gallery-hero', '.builder-project-card']) {
    assert.ok(css.includes(selector), `missing shared rule for ${selector}`)
  }
  assert.match(css, /focus-visible/)
  assert.match(css, /prefers-reduced-motion/)
  assert.match(css, /max-width: 720px/)
  assert.match(css, /max-width: 380px/)
})

test('Stage 2.8.2 keeps the shared stylesheet and advances the release marker', () => {
  assert.match(read('js/app.js'), /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
  const sw = read('sw.js')
  assert.match(sw, /mtb-library-/)
  assert.match(sw, /\.\/css\/consistency\.css/)
})

test('Stage 2.8.2 preserves the IndexedDB database and schema contract', () => {
  const adapter = read('js/storage/idb-keyval.js')
  const schema = read('js/database/schema.js')
  assert.match(adapter, /DB_NAME = 'keyval-store'/)
  assert.match(adapter, /STORE_NAME = 'keyval'/)
  assert.match(schema, /SCHEMA_VERSION = 2/)
})
