import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateGeometry, calculateSag, estimateChainLinks, evenLinks, normalizeGeometry, GEO_DEFAULTS } from './calc.js'

test('расчёт геометрии даёт правдоподобные значения для эндуро-рамы', () => {
  const r = calculateGeometry(GEO_DEFAULTS)
  assert.ok(r.wheelbase > 1200 && r.wheelbase < 1330, `база ${r.wheelbase}`)
  assert.ok(r.trail > 110 && r.trail < 160, `trail ${r.trail}`)
  assert.ok(Math.abs(r.stackReach - 630 / 480) < 1e-9)
})

test('увеличение reach удлиняет базу на ту же величину', () => {
  const a = calculateGeometry(GEO_DEFAULTS), b = calculateGeometry({ ...GEO_DEFAULTS, reach: 500 })
  assert.ok(Math.abs(b.wheelbase - a.wheelbase - 20) < 1e-6)
})

test('более пологий угол руля увеличивает trail', () => {
  assert.ok(calculateGeometry({ ...GEO_DEFAULTS, hta: 63 }).trail > calculateGeometry({ ...GEO_DEFAULTS, hta: 66 }).trail)
})

test('передаточные числа и скорость считаются по диапазону кассеты', () => {
  const r = calculateGeometry({ ...GEO_DEFAULTS, ring: 32, cogs: '10-52', rpm: 80 })
  assert.ok(Math.abs(r.lowRatio - 32 / 52) < 1e-9)
  assert.ok(Math.abs(r.highRatio - 3.2) < 1e-9)
  assert.ok(r.highSpeed > r.lowSpeed * 5)
})

test('некорректный ввод заменяется допустимым', () => {
  const n = normalizeGeometry({ reach: 'abc', stack: 99999, hta: -5, wheel: 31, cogs: '60-10' })
  assert.equal(n.reach, GEO_DEFAULTS.reach)
  assert.equal(n.stack, 700)
  assert.equal(n.hta, 60)
  assert.equal(n.wheel, 29)
  assert.equal(n.cogs, GEO_DEFAULTS.cogs)
})

test('sag и длина цепи', () => {
  assert.equal(calculateSag(160, 44).band, 'ok')
  assert.equal(calculateSag(160, 20).band, 'low')
  assert.equal(calculateSag(0, 10), null)
  const links = estimateChainLinks(437, 32, 52)
  assert.ok(links > 100 && links < 130, `звеньев ${links}`)
  assert.equal(estimateChainLinks(0, 32, 52), null)
  assert.equal(evenLinks(links), 114)
})
