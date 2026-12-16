import test from 'node:test'
import assert from 'node:assert/strict'
import { toggleComparedIds, getComparablePair, renderCompareButton, renderCompareToolbar, renderDetailsComparison } from './compare.js'

test('comparison selection toggles ids and never exceeds two', () => {
  assert.deepEqual(toggleComparedIds([], 'a'), ['a'])
  assert.deepEqual(toggleComparedIds(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(toggleComparedIds(['a', 'b'], 'c'), ['a', 'b'])
  assert.deepEqual(toggleComparedIds(['a', 'b'], 'a'), ['b'])
})

test('comparison requires exactly two existing items of same type', () => {
  const items = [{id:'a',type:'fork'}, {id:'b',type:'fork'}, {id:'c',type:'frame'}]
  assert.equal(getComparablePair(['a'], items).ok, false)
  assert.equal(getComparablePair(['a','missing'], items).ok, false)
  assert.equal(getComparablePair(['a','c'], items).ok, false)
  assert.equal(getComparablePair(['a','b'], items).ok, true)
})

test('comparison controls expose selection state and disable invalid actions', () => {
  assert.match(renderCompareButton({id:'a'}, []), /⇄ Сравнить/)
  assert.match(renderCompareButton({id:'a'}, ['a']), /aria-pressed="true"/)
  assert.match(renderCompareToolbar([], false), /Сравнить/)
  assert.match(renderCompareToolbar(['a'], true), /disabled/)
  assert.match(renderCompareToolbar(['a','b'], true), /Сравнить \(2\/2\)/)
})

test('comparison table highlights differences and labels missing values', () => {
  const html = renderDetailsComparison([{id:'a',type:'fork',brand:'Fox',model:'34',travel:'130',weight:1900},{id:'b',type:'fork',brand:'RS',model:'Pike',travel:'140'}], {fork:[{key:'travel',label:'Ход'},{key:'weight',label:'Вес'}]}, {fork:'Вилка'})
  assert.match(html, /is-different/)
  assert.match(html, /Нет данных/)
  assert.match(html, /Сравнение: Вилка/)
})

test('catalog integration wires comparison controls, dialog and offline module cache', async () => {
  const { readFile } = await import('node:fs/promises')
  const [app, html, sw, groupsetView] = await Promise.all([
    readFile(new URL('../../app.js', import.meta.url), 'utf8'),
    readFile(new URL('../../../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../../../sw.js', import.meta.url), 'utf8'),
    readFile(new URL('./groupsets-view.js', import.meta.url), 'utf8')
  ])
  assert.match(app, /toggle-compare-mode/)
  assert.match(app, /open-details-comparison/)
  assert.match(app, /renderDetailsComparison\(result\.pair/)
  assert.match(html, /id="detailsComparisonDialog"/)
  assert.match(sw, /\.\/js\/modules\/library\/compare\.js/)
  assert.match(groupsetView, /compareButton\(item, compareIds\)/)
})
