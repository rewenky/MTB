import test from 'node:test'
import assert from 'node:assert/strict'
import { explainCompatibilityCheck } from './explain.js'

test('failure explanation states incompatibility and gives a relevant drivetrain action', () => {
  const result = explainCompatibilityCheck({ status: 'fail', label: 'Кассета ↔ Барабан', detail: 'XD против HG' })
  assert.equal(result.title, 'Несовместимо')
  assert.match(result.reason, /XD против HG/)
  assert.match(result.nextStep, /барабана/)
  assert.equal(result.isActionable, true)
})

test('unknown result asks for missing data rather than guessing', () => {
  const result = explainCompatibilityCheck({ status: 'unknown', label: 'Размер колёс ↔ Рама', detail: 'Не указан размер' })
  assert.equal(result.title, 'Недостаточно данных')
  assert.match(result.nextStep, /диаметр/)
})

test('informational results are explicitly not compatibility confirmation', () => {
  const result = explainCompatibilityCheck({ status: 'info', label: 'Wheel', detail: 'Reference note' })
  assert.equal(result.isActionable, false)
  assert.match(result.nextStep, /не подтверждение/)
})
