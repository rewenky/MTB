import test from 'node:test'
import assert from 'node:assert/strict'
import { renderHelpPage } from './screen.js'

test('help screen renders navigation and key safety guidance', () => {
  const main = { innerHTML: '' }
  renderHelpPage({ main })
  assert.match(main.innerHTML, /Как пользоваться приложением/)
  assert.match(main.innerHTML, /Почему совместимость показывает «Неизвестно»/)
  assert.match(main.innerHTML, /приоритет у документации производителя/)
})
