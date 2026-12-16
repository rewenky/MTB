import test from 'node:test'
import assert from 'node:assert/strict'
import { getBuildDependencyGraph, getBuildDependencyStatus } from './dependencies.js'

test('empty build does not display incomplete dependency groups or links', () => {
  assert.deepEqual(getBuildDependencyStatus({}), [])
  assert.deepEqual(getBuildDependencyGraph({}), { active: [], missing: [], resolved: [] })
})

test('selected drivetrain parts show missing related components as guidance', () => {
  const [group] = getBuildDependencyStatus({ crank: { id: 'crank-1' }, cassette: { id: 'cassette-1' } })
  assert.equal(group.id, 'drivetrain')
  assert.equal(group.selected, 2)
  assert.equal(group.total, 6)
  assert.deepEqual(group.missing, ['Каретка', 'Переключатель', 'Манетка', 'Цепь'])
  assert.equal(group.complete, false)
})

test('front and rear wheel completeness are calculated independently', () => {
  const groups = getBuildDependencyStatus({
    fHub: {}, fRim: {}, fTire: {},
    rHub: {}, rRim: {}
  })
  assert.equal(groups.find(group => group.id === 'frontWheel').complete, true)
  assert.deepEqual(groups.find(group => group.id === 'rearWheel').missing, ['Покрышка'])
})

test('dependency graph activates only relations touched by selected components', () => {
  const graph = getBuildDependencyGraph({ cassette: { id: 'cassette-1' } })
  assert.ok(graph.active.length >= 4)
  assert.ok(graph.missing.some(link => link.missingKey === 'rHub'))
  assert.ok(graph.missing.some(link => link.missingKey === 'rder'))
  assert.ok(graph.missing.some(link => link.missingKey === 'shifter'))
  assert.ok(graph.missing.some(link => link.missingKey === 'chain'))
  assert.equal(graph.resolved.length, 0)
})

test('selecting both components resolves their relation without declaring compatibility', () => {
  const graph = getBuildDependencyGraph({ crank: {}, bb: {} })
  const link = graph.active.find(item => item.a === 'crank' && item.b === 'bb')
  assert.equal(link.selected, true)
  assert.equal(graph.missing.some(item => item.a === 'crank' && item.b === 'bb'), false)
  assert.ok(graph.resolved.includes(link))
  assert.match(link.reason, /вала системы.*каретке/i)
})

test('a selected rim points to its matching tire, not the opposite wheel', () => {
  const graph = getBuildDependencyGraph({ fRim: {} })
  assert.ok(graph.missing.some(link => link.missingKey === 'fTire'))
  assert.equal(graph.missing.some(link => link.missingKey === 'rTire'), false)
})

test('dependency guidance never mutates the selected component records', () => {
  const frame = { id: 'frame-1', brand: 'Example' }
  const parts = { frame }
  getBuildDependencyStatus(parts)
  getBuildDependencyGraph(parts)
  assert.deepEqual(parts, { frame })
  assert.deepEqual(frame, { id: 'frame-1', brand: 'Example' })
})

test('full-suspension frame makes rear shock a required build component', () => {
  const groups = getBuildDependencyStatus({ frame: { isSuspension: true } })
  const suspension = groups.find(group => group.id === 'suspension')
  assert.ok(suspension)
  assert.deepEqual(suspension.missing, ['Амортизатор'])
  assert.equal(suspension.complete, false)
})

test('hardtail does not require a rear shock', () => {
  const groups = getBuildDependencyStatus({ frame: { isSuspension: false } })
  assert.equal(groups.some(group => group.id === 'suspension'), false)
})

test('frame and shock are represented as a dependency relation', () => {
  const graph = getBuildDependencyGraph({ frame: { isSuspension: true } })
  assert.ok(graph.missing.some(link => link.a === 'frame' && link.b === 'rearShock'))
})

test('dependency relation pairs are unique', async () => {
  const { RELATIONS } = await import('./dependency-rules.js')
  const pairs = RELATIONS.map(relation => [relation.a, relation.b].sort().join('|'))
  assert.equal(new Set(pairs).size, pairs.length)
})
