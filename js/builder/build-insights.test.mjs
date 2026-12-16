import test from 'node:test'
import assert from 'node:assert/strict'
import { buildToCompatibilityParts, summarizeBuild, compareBuilds } from './build-insights.js'

test('build summary totals only valid non-negative numeric weight and price', () => {
  const result = summarizeBuild({ data: {
    selFrame: { id: 'f', weight: '1200', price: '1000', type: 'frame' },
    selFork: { id: 'x', weight: 1500, price: '', type: 'fork' },
    selCrank: { id: 'c', weight: -10, price: 'bad', type: 'crankset' }
  } })
  assert.equal(result.componentCount, 3)
  assert.equal(result.weightGrams, 2700)
  assert.equal(result.weightKnown, 2)
  assert.equal(result.weightMissing, 1)
  assert.equal(result.priceRub, 1000)
  assert.equal(result.priceMissing, 2)
})

test('compatibility parts map saved builder slots to engine keys', () => {
  const frame = { id: 'frame' }
  const parts = buildToCompatibilityParts({ selFrame: frame, selFHub: { id: 'hub' }, selRTire: { id: 'tire' } })
  assert.equal(parts.frame, frame)
  assert.equal(parts.fHub.id, 'hub')
  assert.equal(parts.rTire.id, 'tire')
})

test('comparison distinguishes same, different and missing components', () => {
  const rows = compareBuilds(
    { data: { selFrame: { id: 'f1', brand: 'A', model: 'Frame' }, selFork: { id: 'fork1', model: 'Fork A' } } },
    { data: { selFrame: { id: 'f1', brand: 'A', model: 'Frame' }, selFork: { id: 'fork2', model: 'Fork B' } } }
  )
  assert.equal(rows.length, 2)
  assert.equal(rows[0].same, true)
  assert.equal(rows[1].same, false)
})
