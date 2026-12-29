import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

test('main screens animate only on route changes and mobile dock has a moving indicator', async () => {
  const html = await read('index.html')
  const css = await read('css/layout.css')
  assert.match(html, /shouldAnimateScreen/)
  assert.match(html, /main\.classList\.add\('screen-enter'\)/)
  assert.match(html, /mobile-nav-indicator/)
  assert.match(await read('js/modules/shell/nav.js'), /active\.offsetLeft/)
  assert.match(css, /@keyframes mtbScreenEnter/)
  assert.match(await read('css/ui2.css'), /transition: transform \.42s var\(--ease-spring\)/)
})

test('groupset is presented as one virtual category while preserving the original component types', async () => {
  const html = await read('index.html')
  assert.match(html, /types:\['groupset'\]/)
  assert.match(html, /GROUPSET_PARTS\.includes\(item\.type\).*item\.isSaved/)
  assert.match(html, /appState\.libraryCategory === 'groupset'[\s\S]*?GROUPSET_PARTS\.includes\(i\.type\)/)
  assert.match(html, /type !== 'groupset' && !FIELDS\[type\]/)
  const catalog = await read('js/data/catalog.js')
  assert.match(catalog, /GROUPSET_PARTS = \['crankset'/)
})

test('photo archive has grouped filters, responsive cards, viewer and keeps delete action', async () => {
  const html = await read('index.html')
  const css = await read('css/layout.css')
  const photoScreen = await read('js/modules/photos/screen.js')
  assert.match(photoScreen, /VISUAL ARCHIVE/)
  assert.match(photoScreen, /\['groupset','Групсет'\]/)
  assert.match(photoScreen, /photo-viewer/)
  assert.match(photoScreen, /onDeletePhoto\(photo\.id\)/)
  assert.match(photoScreen, /renderToken/)
  assert.match(css, /photo-gallery-grid/)
  assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/)
})

test('glass popup uses viewport collision space and disables dialog backdrop containing block while open', async () => {
  const js = await read('js/core/glass-controls.js')
  const css = await read('css/layout.css')
  assert.match(js, /spaceBelow = Math\.max\(0, viewportH - rect\.bottom - edge - gap\)/)
  assert.match(js, /spaceAbove = Math\.max\(0, rect\.top - edge - gap\)/)
  assert.match(js, /Math\.min\(desired, available\)/)
  assert.match(js, /popup\.setAttribute\('popover', 'manual'\)/)
  assert.match(js, /popup\.showPopover\(\)/)
  assert.match(js, /popupHost\.classList\.add\('glass-select-open'\)/)
  assert.match(js, /popupHost\.classList\.remove\('glass-select-open'\)/)
  assert.match(css, /dialog\.glass-select-open[\s\S]*?backdrop-filter:none!important/)
})


test('photo category changes preserve the page and horizontal filter scroll position', async () => {
  const html = await read('index.html')
  const photoScreen = await read('js/modules/photos/screen.js')
  assert.match(html, /photoGalleryController\.render\(options\)/)
  assert.match(photoScreen, /preservePosition: position/)
  assert.match(photoScreen, /filterStrip\.scrollLeft = preservePosition\.filterScrollLeft/)
  assert.match(photoScreen, /newFilterTop - preservePosition\.filterTop/)
  assert.match(photoScreen, /root\.style\.scrollBehavior = 'auto'/)
})
