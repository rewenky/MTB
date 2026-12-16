import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')

test('Stage 3 starts with the core compatibility engine, not a cosmetic-only milestone', () => {
  const engine = read('js/compatibility/engine.js')
  const wheelChecks = read('js/compatibility/wheel-checks.js')
  const tests = read('js/compatibility/engine.test.mjs')
  assert.match(engine, /runWheelChecks/)
  assert.match(wheelChecks, /Размеры колёс проверяются независимо/)
  assert.match(read('js/compatibility/pair-checks.js'), /return null/)
  assert.match(tests, /rim diameters are checked against the frame even when no fork is selected/)
  assert.match(tests, /mullet frame checks 29 inch front and 27\.5 inch rear rims independently/)
})

test('Stage 3 advances the visible build marker and offline cache together', () => {
  assert.match(read('js/app.js'), /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
  assert.match(read('sw.js'), /mtb-library-/)
  assert.match(read('js/architecture/audit.test.mjs'), /mtb-library-/)
})

test('Stage 3 preserves the existing IndexedDB contract', () => {
  const schema = read('js/database/schema.js')
  const storage = read('js/storage/idb-keyval.js')
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
  assert.match(storage, /keyval-store/)
  assert.match(storage, /keyval/)
})
