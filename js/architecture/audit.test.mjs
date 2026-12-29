import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const read = async (path) => { const content = await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'); return path === 'index.html' ? content + '\n' + await readFile(new URL('../../js/app.js', import.meta.url), 'utf8') : content }

test('all extracted screen and CSS modules are present', () => {
  for (const path of [
    'css/themes.css', 'css/base.css', 'css/components.css', 'css/layout.css', 'css/consistency.css',
    'js/core/state.js', 'js/core/navigation.js', 'js/core/events.js', 'js/core/glass-controls.js',
    'js/modules/router.js', 'js/modules/home/screen.js', 'js/modules/home/actions.js',
    'js/modules/library/screen.js', 'js/modules/builder/screen.js', 'js/modules/tools/screen.js', 'js/modules/settings/screen.js', 'js/modules/help/screen.js'
  ]) assert.equal(existsSync(new URL(`../../${path}`, import.meta.url)), true, `${path} exists`)
})

test('service worker cache includes current app modules and styles', async () => {
  const sw = await read('sw.js')
  assert.match(sw, /mtb-library-/)
  for (const path of ['css/themes.css', 'css/base.css', 'css/components.css', 'css/layout.css', 'css/consistency.css', 'js/modules/router.js', 'js/modules/home/screen.js', 'js/modules/home/actions.js', 'js/modules/library/screen.js', 'js/modules/builder/screen.js', 'js/modules/tools/screen.js', 'js/modules/settings/screen.js', 'js/modules/help/screen.js', 'js/core/glass-controls.js']) {
    assert.ok(sw.includes(`./${path}`), `precache includes ${path}`)
  }
})

test('existing IndexedDB identity and schema version remain stable', async () => {
  const adapter = await read('js/storage/idb-keyval.js')
  const schema = await read('js/database/schema.js')
  assert.match(adapter, /keyval-store/)
  assert.match(adapter, /keyval/)
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
})

test('torque dialog is opened through navigation and focuses its heading without scrolling', async () => {
  const html = await read('index.html')
  const nav = await read('js/core/navigation.js')
  assert.match(html, /<h2 tabindex="-1" autofocus>🔧 Моменты затяжки<\/h2>/)
  assert.match(nav, /focus\?\.\(\{ preventScroll: true \}\)/)
  assert.match(nav, /if \(section === 'torque'\)/)
})


test('4.0 uses a five-group dock rendered by the shell module and has no old hamburger menu', async () => {
  const html = await read('index.html')
  const nav = await read('js/modules/shell/nav.js')
  assert.match(html, /id="mobileBottomNav"/)
  assert.match(html, /id="appRail"/)
  assert.match(nav, /data-app-section/)
  assert.match(nav, /label: 'Сервис'/)
  assert.doesNotMatch(html, /id="openMenuBtn"/)
  assert.doesNotMatch(html, /id="menuDialog"/)
})

test('Builder integrates compatibility, component library and saved builds without changing storage schema', async () => {
  const html = await read('index.html')
  const schema = await read('js/database/schema.js')
  assert.match(html, /openBuilderSection\('compatibility'\)/)
  assert.match(html, /openBuilderSection\('library'\)/)
  assert.match(html, /openBuilderSection\('builds'\)/)
  assert.match(schema, /SCHEMA_VERSION\s*=\s*2/)
})


test('Builder compatibility uses the compatibility renderer while preserving the Builder tab state', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderBuilderView()')
  const end = html.indexOf('function renderSettingsPage()', start)
  const builder = html.slice(start, end)
  assert.match(builder, /if \(section === 'compatibility'\)[\s\S]*?appState\.currentTab = 'compat'/)
  assert.match(builder, /appState\.currentTab = outerTab/)
  assert.match(html, /window\.openBuilderSection = \(section\) =>[\s\S]*?if \(section === 'library'\) appState\.libraryCategory = 'root'/)
  assert.doesNotMatch(html, /document\.querySelector\([^)]*\.tab/)
})

test('component cards omit unspecified parameter rows and Help remains a separate future destination', async () => {
  const html = await read('index.html')
  assert.match(html, /rawValue === 'Не указано'\) continue/)
  assert.match(html, /window\.openAppSection\('help'\)/)
})

test('glass select controls keep custom popups inside the visual control and support required fields', async () => {
  const source = await read('js/core/glass-controls.js')
  assert.match(source, /popupHost\.appendChild\(popup\)/)
  assert.match(source, /select\.addEventListener\('invalid'/)
  assert.match(source, /aria-haspopup', 'listbox'/)
})


test('mobile dock uses true backdrop blur and keeps the background translucently visible', async () => {
  const css = await read('css/layout.css')
  assert.match(css, /\.mobile-bottom-nav\s*\{[\s\S]*?background:linear-gradient\([^;]+\)/)
  assert.match(css, /backdrop-filter:blur\(var\(--glass-blur\)\)/)
  assert.match(css, /-webkit-backdrop-filter:blur\(var\(--glass-blur\)\)/)
})


test('major content surfaces use true Liquid Glass blur, not translucency alone', async () => {
  const css = await read('css/layout.css')
  assert.match(css, /\.card, \.compat, \.photo-card[\s\S]*?backdrop-filter: blur\(calc\(var\(--glass-blur\) \* \.68\)\)/)
  assert.match(css, /inset 0 0 22px rgba\(211,225,243,\.045\)/)
})


test('glass select scrolling does not close its own scrollable options list', async () => {
  const source = await read('js/core/glass-controls.js')
  assert.match(source, /popup\.contains\(event\.target\)/)
})


test('tablet portrait and compact touch landscape use the responsive mobile navigation profile locally', async () => {
  const html = await read('index.html')
  const css = await read('css/layout.css')
  assert.match(html, /max-width: 900px\) and \(orientation: portrait\) and \(pointer: coarse\)/)
  assert.match(css, /max-width: 900px\) and \(orientation: portrait\) and \(pointer: coarse\)/)
  assert.doesNotMatch(html, /navigator\.userAgent|deviceModel|sendDeviceProfile/)
})

test('Builder opens on its redesigned Build Studio hub and build details remain inside Projects', async () => {
  const html = await read('index.html')
  const start = html.indexOf('function renderBuilderLanding()')
  const end = html.indexOf('function renderBuilderView()', start)
  const landing = html.slice(start, end)
  assert.match(landing, /BUILD STUDIO/)
  assert.match(landing, /Твоя сборка/)
  assert.match(landing, /Системы велосипеда/)
  assert.match(landing, /Недавно добавлено/)
  assert.match(landing, /Проекты/)
  assert.match(html, /if \(section === 'builder'\) appState\.builderSection = 'overview'/)
  const detailsStart = html.indexOf('window.openBuildDetails =')
  const detailsEnd = html.indexOf('\n    window.renderBuildsTab =', detailsStart)
  const details = html.slice(detailsStart, detailsEnd)
  assert.match(details, /appState\.currentTab = 'builder'/)
  assert.match(details, /appState\.builderSection = 'builds'/)
  assert.match(details, /syncMobileNavigation\(\)/)
})


test('dashboard cards and quick actions use safe event bindings instead of broken quoted inline handlers', async () => {
  const html = await read('index.html')
  const homeActions = await read('js/modules/home/actions.js')
  const sw = await read('sw.js')
  assert.match(html, /data-dashboard-action=\"\$\{key\}\"/)
  assert.match(html, /data-dashboard-action=\"\$\{card\.id\}\"/)
  assert.match(html, /bindDashboardActions\(main, \{/)
  assert.doesNotMatch(html, /onclick='\$\{(?:item|card)\.action\}'/)
  assert.match(homeActions, /button\.addEventListener\('click', handler\)/)
  assert.match(sw, /mtb-library-/)
  assert.ok(sw.includes('./js/modules/home/actions.js'))
})

test('glass select popup is portaled into the native dialog top layer to avoid clipping', async () => {
  const source = await readFile(new URL('../core/glass-controls.js', import.meta.url), 'utf8')
  assert.match(source, /const dialogHost = select\.closest\('dialog'\)/)
  assert.match(source, /popup\.setAttribute\('popover', 'manual'\)/)
  assert.match(source, /popupHost\.appendChild\(popup\)/)
})

test('Builder hero uses a real enduro full-suspension MTB image asset', async () => {
  const html = await read('index.html')
  assert.match(html, /assets\/enduro-bike\.webp/)
  assert.match(html, /builder-enduro-bike/)
  assert.doesNotMatch(html, /<svg viewBox="0 0 620 300"/)
})


test('photo selection is isolated to the active form and waits for compression before save', async () => {
  const html = await read('index.html')
  assert.match(html, /photoSelectionToken \+= 1[\s\S]*?tempPhotoBlob = null/)
  assert.match(html, /if \(photoProcessingPromise\) await photoProcessingPromise/)
  assert.match(html, /selectionToken === photoSelectionToken\) tempPhotoBlob = blob/)
})

test('closing a dialog releases any active glass select popup inside it', async () => {
  const source = await read('js/core/glass-controls.js')
  assert.match(source, /dialog\.addEventListener\('close'/)
  assert.match(source, /dialog\.contains\(activeGlassControl\.popup\)\) closeActiveGlassControl\(\)/)
})

test('ZIP generation reports failures instead of leaving an unhandled promise rejection', async () => {
  const html = await read('index.html')
  assert.match(html, /const content = await zip\.generateAsync/)
  assert.match(html, /Не удалось создать ZIP-архив/)
})


test('JSZip is bundled locally and precached for offline backup operations', async () => {
  const html = await read('index.html')
  const sw = await read('sw.js')
  assert.match(html, /src="\.\/vendor\/jszip\.min\.js"/)
  assert.match(sw, /'\.\/vendor\/jszip\.min\.js'/)
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com\/ajax\/libs\/jszip/)
  assert.doesNotMatch(sw, /JSZIP_URL|cdnjs\.cloudflare\.com/)
})


test('Stage 2.7 uses one calculator panel with three modes and an on-screen keypad', async () => {
  const tools = await read('js/modules/tools/screen.js')
  const css = await read('css/layout.css')
  assert.match(tools, /id=\"calcMode\"/)
  assert.match(tools, /value=\"sag\"/)
  assert.match(tools, /value=\"gearing\"/)
  assert.match(tools, /value=\"units\"/)
  assert.match(tools, /data-key=\"9\"/)
  assert.match(tools, /data-key=\"back\"/)
  assert.match(tools, /calcUnitMode/)
  assert.match(css, /calculator-keypad/)
  assert.match(css, /calculator-shell/)
})
