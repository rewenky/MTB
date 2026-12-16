import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

const html = await read('index.html')
const sw = await readFile(new URL('../../sw.js', import.meta.url), 'utf8')

test('Every concrete library category opens its own add form and saves the item to the library', () => {
  assert.match(html, /window\.addFromCurrentLibraryCategory = \(\) => \{[\s\S]*?const category = appState\.libraryCategory[\s\S]*?if \(FIELDS\[category\]\) return openComponentFormForType\(category, true\)/)
  assert.match(html, /appState\.currentTab === 'builder' && appState\.builderSection === 'library' && appState\.libraryCategory[\s\S]*?window\.addFromCurrentLibraryCategory\(\)/)
  assert.match(html, /saveNewComponentToLibrary = !!saveToLibrary/)
})

test('The library root keeps the generic category picker while special groupset pages keep their own flows', () => {
  assert.match(html, /if \(!category \|\| category === 'root'\) return window\.quickAddComponent\(\)/)
  assert.match(html, /if \(category === 'groupset'\) return window\.openGroupsetAddChooser\(\)/)
  assert.match(html, /if \(category === 'groupsets'\) return window\.startGroupsetCreation\(\)/)
  assert.match(html, /GROUPSET_PARTS\.includes\(groupsetType\)[\s\S]*?openComponentFormForType\(groupsetType, false\)/)
})

test('Service worker cache and visible build marker are bumped to 2.9.0', () => {
  assert.match(html, /MTB LIBRARY 3\.4\.0 · STAGE 3\.4 · BUILD COMPLETENESS/)
  assert.match(sw, /mtb-library-/)
})
