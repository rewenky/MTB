import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8') + readFileSync(new URL('../../js/app.js', import.meta.url), 'utf8')
const css = readFileSync(new URL('../../css/consistency.css', import.meta.url), 'utf8')
const sw = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8')

test('Stage 2.9 exposes edit actions for saved component cards', () => {
  const groupsets = readFileSync(new URL('../../js/modules/library/groupsets-view.js', import.meta.url), 'utf8')
  assert.match(groupsets, /class="builder-edit-part-btn" data-action="edit-item"/)
  assert.match(html, /data-safe-action="editItem" data-arg="\$\{esc\(item\.id\)\}"/)
})

test('Stage 2.9 adds searchable groupset library and keeps the generic filter handler', () => {
  assert.match(readFileSync(new URL('../../js/modules/library/filters.js', import.meta.url), 'utf8'), /Поиск по бренду, модели или типу детали/)
  assert.match(readFileSync(new URL('../../js/modules/library/filters.js', import.meta.url), 'utf8'), /data-action="filter-library" data-action-event="input"/)
  assert.match(html, /id="libraryListContainer" class="builder-part-grid"/)
  assert.match(html, /window\.filterLibraryItems/)
})

test('Stage 2.9 includes mobile-friendly edit controls and a new offline cache version', () => {
  assert.match(css, /Stage 2\.9 — catalog editing controls/)
  assert.match(css, /@media \(max-width: 520px\)/)
  assert.match(sw, /mtb-library-/)
  assert.match(html, /MTB LIBRARY \d+\.\d+\.\d+ · STAGE \d+\.\d+/)
})

test('editing a library component preserves its saved and workspace states', () => {
  assert.match(html, /isSaved: oldItem\.isSaved[\s\S]*?inWorkspace: !!oldItem\.inWorkspace/)
})
