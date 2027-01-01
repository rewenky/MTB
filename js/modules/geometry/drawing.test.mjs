import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateGeometry, GEO_DEFAULTS, GEO_LIMITS } from './calc.js'
import { bikeLayout, cogRadius, renderBike } from './drawing.js'

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('звёзды имеют настоящие диаметры', () => {
  assert.ok(Math.abs(cogRadius(32) - 64.8) < 0.2)
  assert.ok(Math.abs(cogRadius(52) - 105.2) < 0.2)
})

test('ноги вилки параллельны рулевой и смещены на offset', () => {
  const L = bikeLayout(calculateGeometry(GEO_DEFAULTS))
  const d = [L.front[0] - L.legTop[0], L.front[1] - L.legTop[1]]
  assert.ok(Math.abs(d[0] * L.u[1] - d[1] * L.u[0]) < 1e-6)
  const toFront = [L.front[0] - L.headTop[0], L.front[1] - L.headTop[1]]
  assert.ok(Math.abs(toFront[0] * L.n[0] + toFront[1] * L.n[1] - GEO_DEFAULTS.off) < 1e-6)
  assert.ok(Math.abs(dist([0, 0], L.rear) - GEO_DEFAULTS.cs) < 1e-6)
})

test('чертёж не ломается на крайних значениях', () => {
  for (const pick of [0, 1]) for (const wheel of [26, 27.5, 29]) {
    const input = { wheel }
    for (const [key, limits] of Object.entries(GEO_LIMITS)) input[key] = limits[pick]
    const svg = renderBike(calculateGeometry(input))
    assert.ok(svg.startsWith('<svg') && !/NaN|Infinity|undefined/.test(svg))
  }
})
