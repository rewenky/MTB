import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

const html = await read('index.html')
const css = await readFile(new URL('../../css/layout.css', import.meta.url), 'utf8')

test('groupset catalog uses the same component cards with photo thumbnails and saved specifications', async () => {
  const start = html.indexOf("appState.libraryCategory === 'groupset'")
  const end = html.indexOf("items.filter(i => i.type === appState.libraryCategory", start)
  const block = await read('js/modules/library/groupsets-view.js')
  assert.match(block, /fields\[item\.type\]/)
  assert.match(block, /builder-part-thumbnail/)
  assert.match(block, /renderProgressiveDetails/)
  assert.match(block, /String\(value\)\.trim\(\) === 'Не указано'/)
})

test('component thumbnails and specification grids adapt to phone and narrow screens', () => {
  assert.match(css, /\.builder-part-thumbnail[\s\S]*?object-fit:contain/)
  assert.match(css, /@media \(max-width:720px\)[\s\S]*?\.builder-part-card/)
  assert.match(css, /@media \(max-width:360px\)[\s\S]*?\.builder-part-specs \{ grid-template-columns:1fr/)
})

test('ordinary component catalog omits empty and unspecified specification values', () => {
  assert.match(html, /String\(value\)\.trim\(\) !== '' && String\(value\)\.trim\(\) !== 'Не указано'/)
})
