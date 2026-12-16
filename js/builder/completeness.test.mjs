import test from 'node:test'
import assert from 'node:assert/strict'
import { getBuildCompleteness } from './completeness.js'

const completeHardtail = () => ({
  frame: { wheelSize: '27.5"', headset: 'ZS', bb: 'BSA 68/73', rearAxle: 'Boost 148x12', brakeMount: 'Post Mount', isSuspension: false, maxChainring: 34, maxTireWidth: '2.5', maxRotor: 203 },
  fork: { wheelSize: '27.5"', steerer: 'Конусный', travel: 130, axle: 'Boost 15x110', brakeMount: 'Post Mount', maxTireWidth: '2.5', maxRotor: 203 },
  crank: { speeds: '11', spindle: '24mm', chainringSize: 32 },
  bb: { standard: 'BSA 68/73', spindle: '24mm' },
  cassette: { speeds: '11', freehub: 'HG', range: '11-51T' },
  rder: { speeds: '11', maxCassette: '51T' }, shifter: { speeds: '11' }, chain: { speeds: '11' },
  fBrake: { mount: 'Post Mount', brakeType: 'Гидравлика (диск)', maxRotorThickness: 2.3 }, rBrake: { mount: 'Post Mount', brakeType: 'Гидравлика (диск)', maxRotorThickness: 2.3 },
  fRotor: { diameter: '180', mount: '6-bolt', thickness: 1.8 }, rRotor: { diameter: '180', mount: '6-bolt', thickness: 1.8 },
  fHub: { axle: 'Boost 15x110', rotorMount: '6-bolt' }, rHub: { axle: 'Boost 148x12', rotorMount: '6-bolt', freehub: 'HG' },
  fRim: { wheelSize: '27.5"', innerWidth: 25 }, rRim: { wheelSize: '27.5"', innerWidth: 25 },
  fTire: { width: '2.3' }, rTire: { width: '2.2' },
  handlebar: { clamp: '35' }, stem: { barClamp: '35' }, grips: {}, headset: { headsetType: 'ZS', steerer: 'Конусный' }
})

test('empty build shows 22 required hardtail positions and 0 percent', () => {
  const result = getBuildCompleteness({})
  assert.equal(result.total, 22)
  assert.equal(result.selected, 0)
  assert.equal(result.percent, 0)
  assert.equal(result.missing.length, 22)
  assert.equal(result.ready, false)
})

test('rear shock is excluded for an explicitly selected hardtail', () => {
  const result = getBuildCompleteness({ frame: { isSuspension: false } })
  assert.equal(result.total, 22)
  assert.equal(result.missing.some(slot => slot.key === 'rearShock'), false)
})

test('rear shock becomes mandatory for a full-suspension frame', () => {
  const result = getBuildCompleteness({ frame: { isSuspension: true } })
  assert.equal(result.total, 23)
  assert.ok(result.missing.some(slot => slot.key === 'rearShock'))
})

test('component completion and technical data completion are separate', () => {
  const parts = completeHardtail()
  const result = getBuildCompleteness(parts)
  assert.equal(result.selected, 22)
  assert.equal(result.percent, 100)
  assert.equal(result.componentComplete, true)
  assert.equal(result.dataComplete, true)
  assert.equal(result.ready, true)
})

test('missing critical fields are reported without changing component count', () => {
  const parts = completeHardtail()
  parts.fork.travel = ''
  const result = getBuildCompleteness(parts)
  assert.equal(result.percent, 100)
  assert.equal(result.componentComplete, true)
  assert.equal(result.dataComplete, false)
  assert.ok(result.dataGaps.some(gap => gap.key === 'fork' && gap.field === 'travel'))
  assert.equal(result.ready, false)
})

test('group breakdown accounts for all applicable positions', () => {
  const result = getBuildCompleteness({ frame: { isSuspension: false }, fork: {} })
  const sum = result.groups.reduce((n, group) => n + group.total, 0)
  assert.equal(sum, result.total)
  assert.ok(result.groups.find(group => group.id === 'Основа').selected === 2)
})


test('selected shock is included in the completeness view even before a frame is selected', () => {
  const result = getBuildCompleteness({ rearShock: { length: 210, stroke: 55, mount: 'Trunnion' } })
  assert.equal(result.total, 23)
  assert.equal(result.selected, 1)
  assert.equal(result.dataGaps.length, 0)
})

test('rotor thickness and brake maximum thickness become required when paired', () => {
  const parts = completeHardtail()
  parts.fRotor.thickness = ''
  parts.fBrake.maxRotorThickness = ''
  const result = getBuildCompleteness(parts)
  assert.ok(result.dataGaps.some(gap => gap.key === 'fRotor' && gap.field === 'thickness'))
  assert.ok(result.dataGaps.some(gap => gap.key === 'fBrake' && gap.field === 'maxRotorThickness'))
})
