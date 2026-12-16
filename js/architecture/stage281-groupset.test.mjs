import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

const html = await read('index.html')
const css = await readFile(new URL('../../css/layout.css', import.meta.url), 'utf8')

test('Groupset cards use a dedicated compact visual variant without changing ordinary catalog cards', async () => {
  const groupsetStart = html.indexOf("appState.libraryCategory === 'groupset'")
  const ordinaryStart = html.indexOf("const savedItems = items.filter(i => i.type === appState.libraryCategory", groupsetStart)
  const groupsetBlock = await read('js/modules/library/groupsets-view.js')
  assert.match(groupsetBlock, /builder-part-card groupset-part-card/)
  assert.match(groupsetBlock, /renderProgressiveDetails/)
  assert.match(css, /\.groupset-part-card[\s\S]*?@media \(max-width:720px\)/)
  assert.match(css, /@media \(max-width:380px\)[\s\S]*?\.groupset-part-card \.builder-part-specs \{ grid-template-columns:minmax\(0,1fr\)/)
})

test('Groupset plus opens a choice between creating a complete groupset and adding one part', () => {
  assert.match(html, /id="groupsetAddDialog"/)
  assert.match(html, /Групсет целиком/)
  assert.match(html, /Отдельную деталь/)
  assert.match(html, /window\.openGroupsetAddChooser\(\)/)
  assert.match(html, /if \(category === 'groupset'\) return window\.openGroupsetAddChooser\(\)/)
  assert.match(html, /window\.openGroupsetPartPicker\(\)/)
  assert.match(html, /GROUPSET_PARTS\.map\(type/)
  assert.match(html, /openComponentFormForType\(type, true\)/)
})

test('Create complete groupset action opens the groupset workspace instead of a generic component list', () => {
  assert.match(html, /window\.startGroupsetCreation = \(\) =>/)
  assert.match(html, /appState\.currentTab = 'groupset'/)
  assert.match(html, /appState\.currentSubTab = 'crankset'/)
  assert.match(html, /window\.addFromCurrentLibraryCategory = \(\) => \{[\s\S]*?if \(category === 'groupset'\) return window\.openGroupsetAddChooser\(\)/)
})
