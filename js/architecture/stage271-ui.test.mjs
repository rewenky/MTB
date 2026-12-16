import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 2.7.1 defines shared graphite-glass design tokens', () => {
  const css = read('css/themes.css')
  for (const token of ['--surface-1', '--line-soft', '--text-soft', '--radius-control', '--radius-card', '--focus-ring']) {
    assert.match(css, new RegExp(token.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')))
  }
})

test('Stage 2.7.1 unifies controls without targeting native checkbox, radio or range inputs', () => {
  const css = read('css/components.css')
  assert.match(css, /button:not\(\.menu-btn\):not\(\.fab\):not\(\.calculator-field\)/)
  assert.match(css, /input:not\(\[type="checkbox"\]\):not\(\[type="radio"\]\):not\(\[type="range"\]\)/)
  assert.match(css, /\.glass-select-native/)
  assert.match(css, /prefers-reduced-motion/)
})

test('Stage 2.7.1 updates release marker and Service Worker cache', () => {
  assert.match(read('js/app.js'), /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
  assert.match(read('sw.js'), /mtb-library-/)
})

test('Stage 2.7.1 leaves the IndexedDB schema version and store identity unchanged', () => {
  const adapter = read('js/storage/idb-keyval.js')
  const schema = read('js/database/schema.js')
  assert.match(adapter, /DB_NAME = 'keyval-store'/)
  assert.match(adapter, /STORE_NAME = 'keyval'/)
  assert.match(adapter, /indexedDB\.open\(DB_NAME, 1\)/)
  assert.match(schema, /SCHEMA_VERSION = 2/)
})
