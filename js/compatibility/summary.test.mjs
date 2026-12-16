import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeCompatibility } from './summary.js'

test('compatibility summary prioritizes failures and counts each result state', () => {
  const summary = summarizeCompatibility([
    { status: 'ok', label: 'A', detail: 'pass' },
    { status: 'fail', label: 'B', detail: 'bad' },
    { status: 'warn', label: 'C', detail: 'check' },
    { status: 'unknown', label: 'D', detail: 'missing' },
    { status: 'info', label: 'E', detail: 'note' }
  ])
  assert.equal(summary.state, 'fail')
  assert.deepEqual(summary.counts, { fail: 1, warn: 1, unknown: 1, ok: 1, info: 1 })
  assert.equal(summary.visibleChecks[0].status, 'fail')
})

test('informational-only results do not masquerade as a completed compatibility check', () => {
  const summary = summarizeCompatibility([{ status: 'info', label: 'Note', detail: 'FYI' }])
  assert.equal(summary.state, 'empty')
  assert.match(summary.bannerText, /Выберите детали/)
  assert.equal(summary.visibleChecks.length, 1)
})

test('successful compatibility output stays compact while retaining the total count', () => {
  const checks = Array.from({ length: 12 }, (_, i) => ({ status: 'ok', label: `Check ${i}`, detail: 'pass' }))
  const summary = summarizeCompatibility(checks)
  assert.equal(summary.state, 'ok')
  assert.equal(summary.total, 12)
  assert.equal(summary.visibleChecks.length, 8)
})
