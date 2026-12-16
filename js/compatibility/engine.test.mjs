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

test('rim diameters are checked against the frame even when no fork is selected', () => {
  const checks = run({
    frame: { wheelSize: '29"' },
    fRim: { wheelSize: '27.5"' },
    rRim: { wheelSize: '27.5"' }
  })
  assert.equal(status(checks, 'Передний обод ↔ Рама'), 'fail')
  assert.equal(status(checks, 'Задний обод ↔ Рама'), 'fail')
  assert.equal(checks.some(check => check.label === 'Переднее колесо (рама + вилка)'), false)
})

test('mullet frame checks 29 inch front and 27.5 inch rear rims independently', () => {
  const checks = run({
    frame: { wheelSize: 'Mullet' },
    fRim: { wheelSize: '29"' },
    rRim: { wheelSize: '27.5"' }
  })
  assert.equal(status(checks, 'Передний обод ↔ Рама'), 'ok')
  assert.equal(status(checks, 'Задний обод ↔ Рама'), 'ok')
})

test('unknown steerer descriptions remain unknown instead of being assumed straight', () => {
  const checks = run({
    headset: { steerer: 'Неизвестный стандарт' },
    fork: { steerer: 'Прямой 1-1/8"' }
  })
  assert.equal(status(checks, 'Рулевая ↔ Вилка'), 'unknown')
})

test('Missing pair data names the exact fields the user needs to fill in', () => {
  const checks = run({ frame: { bb: 'BSA 68/73' }, bb: {} })
  const result = checks.find(check => check.label === 'Каретка ↔ Рама')
  assert.equal(result.status, 'unknown')
  assert.match(result.detail, /у каретки: стандарт\./i)
  assert.doesNotMatch(result.detail, /первого компонента|второго компонента/)
})

test('Missing both pair fields names both exact fields', () => {
  const checks = run({ frame: {}, bb: {} })
  const result = checks.find(check => check.label === 'Каретка ↔ Рама')
  assert.equal(result.status, 'unknown')
  assert.match(result.detail, /у рамы: стандарт каретки/)
  assert.match(result.detail, /у каретки: стандарт/)
  assert.match(result.detail, /у рамы: стандарт каретки · у каретки: стандарт/)
})
