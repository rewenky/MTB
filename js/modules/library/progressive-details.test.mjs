import test from 'node:test'
import assert from 'node:assert/strict'
import { renderProgressiveDetails } from './progressive-details.js'

test('shows only the requested number of specifications before expansion', () => {
  const rows = ['<div>A</div>', '<div>B</div>', '<div>C</div>', '<div>D</div>']
  const html = renderProgressiveDetails(rows, { previewCount: 2 })
  assert.match(html, /builder-part-specs-preview/)
  assert.match(html, /Все характеристики · 4/)
  assert.equal((html.match(/<div>[A-D]<\/div>/g) || []).length, 4)
  assert.ok(html.indexOf('<div>A</div>') < html.indexOf('<details'))
  assert.ok(html.indexOf('<div>C</div>') > html.indexOf('<details'))
})

test('does not render an empty disclosure for short lists', () => {
  const html = renderProgressiveDetails(['<div>A</div>'])
  assert.match(html, /<div>A<\/div>/)
  assert.doesNotMatch(html, /<details/)
})

test('handles empty and malformed input safely', () => {
  assert.match(renderProgressiveDetails([]), /не заполнены/)
  assert.match(renderProgressiveDetails(null), /не заполнены/)
})
