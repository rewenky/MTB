import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateCompatibility } from './engine.js'

const ecosystem = item => {
  if (!item?.ecosystem || item.ecosystem === 'Не указано') return null
  if (item.ecosystem === 'SRAM Eagle (механика)' || item.ecosystem === 'SRAM Eagle AXS') return 'SRAM Eagle (общая платформа)'
  if (item.ecosystem === 'SRAM Eagle Transmission (T-Type, UDH)') return 'SRAM Eagle Transmission (T-Type, UDH)'
  if (item.ecosystem === 'Shimano HG') return 'Shimano HG (Deore / XT)'
  return item.ecosystem
}
const run = parts => evaluateCompatibility(parts, ecosystem)
const status = (checks, label) => checks.find(check => check.label === label)?.status

test('full suspension without a shock is explicitly incomplete', () => {
  const checks = run({ frame: { isSuspension: true } })
  assert.equal(status(checks, 'Амортизатор ↔ Рама'), 'unknown')
})

test('hardtail with a selected rear shock is rejected', () => {
  const checks = run({ frame: { isSuspension: false }, rearShock: { length: 210, stroke: 55, mount: 'Standard' } })
  assert.equal(status(checks, 'Амортизатор ↔ Рама'), 'fail')
})

test('unknown frame suspension type is not silently accepted with a shock', () => {
  const checks = run({ frame: {}, rearShock: { length: 210, stroke: 55, mount: 'Standard' } })
  assert.equal(status(checks, 'Амортизатор ↔ Рама'), 'unknown')
})

test('mixed mechanical and AXS Eagle controls are incompatible', () => {
  const checks = run({
    rder: { ecosystem: 'SRAM Eagle AXS' },
    shifter: { ecosystem: 'SRAM Eagle (механика)' }
  })
  assert.equal(status(checks, 'Манетка ↔ Переключатель (SRAM Eagle)'), 'fail')
})

test('invalid chainline values return unknown and never render NaN', () => {
  const checks = run({ frame: { chainline: 'bad' }, crank: { chainline: 52 } })
  const check = checks.find(item => item.label === 'Чейнлайн (Линия цепи)')
  assert.equal(check.status, 'unknown')
  assert.doesNotMatch(check.detail, /NaN/)
})

test('missing tire clearance data is unknown when both related parts are selected', () => {
  const checks = run({ frame: { maxTireWidth: '' }, rTire: { width: '2.4' } })
  assert.equal(status(checks, 'Задняя покрышка ↔ Рама (клиренс)'), 'unknown')
})

test('invalid rotor limit data is unknown instead of being skipped', () => {
  const checks = run({ fork: { maxRotor: 'not-a-number' }, fRotor: { diameter: '203' } })
  assert.equal(status(checks, 'Передний ротор ≤ макс. вилки'), 'unknown')
})

test('missing maximum chainring data is unknown when frame and crank are selected', () => {
  const checks = run({ frame: {}, crank: { chainringSize: 32 } })
  assert.equal(status(checks, 'Звезда ↔ Рама (макс.)'), 'unknown')
})

test('missing rim width and tire width data is unknown, not an implicit pass', () => {
  const checks = run({ fRim: { innerWidth: '' }, fTire: { width: '2.4' } })
  assert.equal(status(checks, 'Переднее колесо (Обод ↔ Покрышка)'), 'unknown')
})

test('valid rim and tire widths are informational rather than manufacturer certification', () => {
  const checks = run({ fRim: { innerWidth: '25' }, fTire: { width: '2.3' } })
  const check = checks.find(item => item.label === 'Переднее колесо (Обод ↔ Покрышка)')
  assert.equal(check.status, 'info')
  assert.match(check.detail, /не подтверждение совместимости/i)
})

test('cassette range is compared with derailleur maximum cog', () => {
  const checks = run({ cassette: { range: '10-51T' }, rder: { maxCassette: '42T' } })
  assert.equal(status(checks, 'Максимальная звезда кассеты ↔ Переключатель'), 'fail')
})

test('malformed cassette range returns unknown', () => {
  const checks = run({ cassette: { range: 'wide range' }, rder: { maxCassette: '51T' } })
  assert.equal(status(checks, 'Максимальная звезда кассеты ↔ Переключатель'), 'unknown')
})

test('rotor thickness above the brake specification is rejected', () => {
  const checks = run({
    fBrake: { maxRotorThickness: 2.0 },
    fRotor: { thickness: 2.3 }
  })
  assert.equal(status(checks, 'Толщина переднего ротора ↔ Тормоз'), 'fail')
})

test('missing rotor thickness specification is unknown, not silently skipped', () => {
  const checks = run({
    rBrake: { maxRotorThickness: 2.0 },
    rRotor: { diameter: '180' }
  })
  assert.equal(status(checks, 'Толщина заднего ротора ↔ Тормоз'), 'unknown')
})

test('brake and rotor catalog forms expose the fields used by thickness validation', async () => {
  const { FIELDS } = await import('../data/catalog.js')
  for (const type of ['frontBrake', 'rearBrake']) {
    assert.ok(FIELDS[type].some(field => field.key === 'maxRotorThickness'))
  }
  assert.ok(FIELDS.rotor.some(field => field.key === 'thickness'))
})

test('matching headset family is informational until upper and lower fit dimensions are known', () => {
  const checks = run({
    frame: { headset: 'ZS (Zero Stack)' },
    headset: { headsetType: 'ZS' }
  })
  const check = checks.find(item => item.label === 'Рулевая ↔ Рама')
  assert.equal(check.status, 'info')
  assert.match(check.detail, /точные диаметры/i)
})
