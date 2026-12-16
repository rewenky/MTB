import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const read = path => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

test('index is a lightweight HTML shell with an external application entry point', async () => {
  const html = await read('index.html')
  assert.match(html, /<script type="module" src="\.\/js\/app\.js"><\/script>/)
  assert.doesNotMatch(html, /<script type="module">/)
  assert.ok(html.split('\n').length < 250)
})

test('application entry point keeps imports relative and is cached offline', async () => {
  const app = await read('js/app.js')
  const sw = await read('sw.js')
  assert.match(app, /from '\.\/database\/repository\.js'/)
  assert.match(app, /from '\.\/modules\/router\.js'/)
  assert.match(sw, /mtb-library-/)
  assert.match(sw, /'\.\/js\/app\.js'/)
})
