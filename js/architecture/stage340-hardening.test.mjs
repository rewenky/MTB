import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const read = path => readFile(resolve(root, path), 'utf8')

test('all local JavaScript imports are included in the Service Worker precache', async () => {
  const sw = await read('sw.js')
  const assetBlock = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\]/)?.[1] || ''
  const assets = new Set([...assetBlock.matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]))
  const jsRoot = resolve(root, 'js')
  const walk = async dir => {
    const { readdir } = await import('node:fs/promises')
    const entries = await readdir(dir, { withFileTypes: true })
    const files = []
    for (const entry of entries) {
      const path = resolve(dir, entry.name)
      if (entry.isDirectory()) files.push(...await walk(path))
      else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.endsWith('.test.js')) files.push(path)
    }
    return files
  }
  const missing = []
  for (const file of await walk(jsRoot)) {
    const source = await readFile(file, 'utf8')
    for (const match of source.matchAll(/(?:from\s*|import\s*)['"](\.[^'"]+)['"]/g)) {
      const target = resolve(dirname(file), match[1])
      const asset = './' + relative(root, target).split(sep).join('/')
      if (!assets.has(asset)) missing.push(asset)
    }
  }
  assert.deepEqual(missing, [])
})

test('GitHub Pages marker exists in the project root', () => {
  assert.equal(existsSync(resolve(root, '.nojekyll')), true)
})

test('hints are rendered as text, not interpreted HTML', async () => {
  const app = await read('js/app.js')
  const start = app.indexOf('window.showHint =')
  const end = app.indexOf('\n    }', start)
  const implementation = app.slice(start, end)
  assert.match(implementation, /hintText\.textContent\s*=\s*text/)
  assert.doesNotMatch(implementation, /hintText\.innerHTML/)
})

test('recoverable settings parse errors are logged and render recovery failure is visible', async () => {
  const app = await read('js/app.js')
  assert.match(app, /console\.warn\('\[MTB Library\] Не удалось прочитать быстрые действия/)
  assert.match(app, /console\.warn\('\[MTB Library\] Не удалось прочитать настройки главной страницы/)
  assert.match(app, /console\.error\('\[MTB Library\] Не удалось восстановить интерфейс после ошибки импорта\.'/)
  assert.match(app, /function showFatal\(\)[\s\S]*?role="alert"[\s\S]*?Не удалось отобразить страницу/)
})


test('fatal import recovery is centralized in showFatal', async () => {
  const app = await read('js/app.js')
  assert.match(app, /function showFatal\(\)/)
  assert.match(app, /catch \(renderError\)[\s\S]*?showFatal\(\)/)
})

test('service worker cache name uses the stable mtb-library namespace', async () => {
  const sw = await read('sw.js')
  assert.match(sw, /const CACHE = ['\"]mtb-library-[^'\"]+['\"]/)
})


test('every Service Worker precache entry points to an existing project file', async () => {
  const sw = await read('sw.js')
  const assetBlock = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\]/)?.[1] || ''
  const assets = [...assetBlock.matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1])
  const missing = []
  for (const asset of assets) {
    if (/^(?:https?:)?\/\//i.test(asset) || /^(?:data:|blob:)/i.test(asset)) continue
    const localPath = asset === './' ? 'index.html' : asset.replace(/^\.\//, '')
    if (!existsSync(resolve(root, localPath))) missing.push(asset)
  }
  assert.deepEqual(missing, [], `Missing precache files: ${missing.join(', ')}`)
})

test('local HTML and CSS resources are included in the Service Worker precache', async () => {
  const sw = await read('sw.js')
  const assetBlock = sw.match(/const ASSETS\s*=\s*\[([\s\S]*?)\]/)?.[1] || ''
  const assets = new Set([...assetBlock.matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]))
  const missing = []
  const addIfLocalAndExisting = (rawUrl, sourcePath) => {
    const url = rawUrl.trim().replace(/^['"]|['"]$/g, '')
    if (!url || /^(?:[a-z]+:|\/\/|#)/i.test(url)) return
    const clean = url.split(/[?#]/, 1)[0]
    if (!clean) return
    const target = resolve(root, sourcePath ? sourcePath.replace(/\\/g, '/') : '', clean)
    if (!existsSync(target)) return
    const relativeAsset = './' + relative(root, target).split(sep).join('/')
    if (!assets.has(relativeAsset)) missing.push(relativeAsset)
  }

  const html = await read('index.html')
  for (const match of html.matchAll(/(?:src|href)\s*=\s*['"]([^'"]+)['"]/gi)) {
    addIfLocalAndExisting(match[1], '')
  }

  const cssRoot = resolve(root, 'css')
  const { readdir } = await import('node:fs/promises')
  for (const name of await readdir(cssRoot)) {
    if (!name.endsWith('.css')) continue
    const css = await read(`css/${name}`)
    for (const match of css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)) {
      addIfLocalAndExisting(match[2], 'css')
    }
    for (const match of css.matchAll(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]/gi)) {
      addIfLocalAndExisting(match[1], 'css')
    }
  }

  assert.deepEqual([...new Set(missing)], [], `Local HTML/CSS resources absent from precache: ${[...new Set(missing)].join(', ')}`)
})
