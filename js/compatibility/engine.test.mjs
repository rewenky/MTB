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
const status = (checks, label) => checks.find(c => c.label === label)?.status

test('BB and frame matching standards return ok', () => {
  const checks = run({ frame: { bb: 'BSA 68/73' }, bb: { standard: 'BSA 68/73' } })
  assert.equal(status(checks, 'Каретка ↔ Рама'), 'ok')
})

test('BB and frame mismatching standards return fail', () => {
  const checks = run({ frame: { bb: 'BSA 68/73' }, bb: { standard: 'PF92' } })
  assert.equal(status(checks, 'Каретка ↔ Рама'), 'fail')
})

test('Missing BB data returns unknown', () => {
  const checks = run({ frame: { bb: 'BSA 68/73' }, bb: {} })
  assert.equal(status(checks, 'Каретка ↔ Рама'), 'unknown')
})

test('Tubeless with non-TR rim returns fail', () => {
  const checks = run({ fRim: { tubelessReady: 'Нет' }, fTire: { airType: 'Бескамерка' }, wheelSetup: { front: { system: 'Tubeless', insert: 'Нет' }, rear: { system: 'Камера', tubeType: 'TPU', insert: 'Нет' } } })
  assert.equal(status(checks, 'Переднее колесо: обод Tubeless Ready'), 'fail')
})

test('TPU tube with insert is informational, not a failure', () => {
  const checks = run({ fRim: {}, fTire: {}, wheelSetup: { front: { system: 'Камера', tubeType: 'TPU', insert: 'Tire Insert' }, rear: { system: 'Камера', tubeType: 'Бутиловая', insert: 'Нет' } } })
  assert.equal(status(checks, 'Переднее колесо: конфигурация'), 'info')
  assert.equal(checks.some(c => c.status === 'fail'), false)
})

test('Transmission requires UDH', () => {
  const checks = run({ frame: { udh: 'Нет' }, cassette: { ecosystem: 'SRAM Eagle Transmission (T-Type, UDH)' } })
  assert.equal(status(checks, 'UDH (Петух) для Transmission'), 'fail')
})


test('Missing wheel setup is unknown, not silently treated as Tubeless', () => {
  const checks = run({ fRim: { tubelessReady: 'Да' }, fTire: { airType: 'Бескамерка' } })
  assert.equal(status(checks, 'Переднее колесо: система'), 'unknown')
  assert.equal(checks.some(c => c.label === 'Переднее колесо: обод Tubeless Ready' && c.status === 'ok'), false)
})

test('Camera system with missing tube type returns unknown', () => {
  const checks = run({ wheelSetup: { front: { system: 'Камера', insert: 'Нет' }, rear: { system: 'Не указано' } } })
  assert.equal(status(checks, 'Переднее колесо: тип камеры'), 'unknown')
})
