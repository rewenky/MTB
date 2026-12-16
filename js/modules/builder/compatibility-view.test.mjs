import test from 'node:test'
import assert from 'node:assert/strict'
import { renderCompatibilityView } from './compatibility-view.js'

test('Builder compatibility view renders summary, dependency guidance and escaped labels', () => {
  const nodes = {
    compatSummary: { innerHTML: '' },
    compatDependencies: { innerHTML: '' },
    compatResult: { innerHTML: '' },
    compatRelations: { innerHTML: '' }
  }
  const result = renderCompatibilityView({
    documentRef: { getElementById: id => nodes[id] || null },
    parts: { frame: { wheelSize: '<script>' }, fork: { wheelSize: '29"' }, fRim: { wheelSize: '27.5"' }, fBrake: { mount: 'Post Mount' } },
    getEffectiveEcosystem: () => null,
    escapeHtml: value => String(value).replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  })
  assert.match(nodes.compatSummary.innerHTML, /summary-banner/)
  assert.match(nodes.compatDependencies.innerHTML, /Комплектность сборки/)
  assert.match(nodes.compatDependencies.innerHTML, /Не выбрано:/)
  assert.match(nodes.compatDependencies.innerHTML, /Состав по узлам/)
  assert.match(nodes.compatDependencies.innerHTML, /Основа велосипеда/)
  assert.match(nodes.compatRelations.innerHTML, /Рама ↔ Вилка/)
  assert.doesNotMatch(nodes.compatDependencies.innerHTML, /Связи выбранных компонентов/)
  assert.match(nodes.compatRelations.innerHTML, /Связи выбранных компонентов/)
  assert.match(nodes.compatRelations.innerHTML, /Передний тормоз ↔ Передний ротор/)
  assert.doesNotMatch(nodes.compatRelations.innerHTML, /status-icon|проверка пройдена/i)
  assert.match(nodes.compatRelations.innerHTML, /Информационная карта зависимостей — не результат проверки совместимости/)
  assert.ok(result.dependencyGraph.missing.some(link => link.missingKey === 'fRotor'))
  assert.match(nodes.compatResult.innerHTML, /&lt;script&gt;/)
  assert.match(nodes.compatResult.innerHTML, /Почему такой результат\?/)
  assert.match(nodes.compatResult.innerHTML, /Что делать:/)
  assert.ok(result.checks.some(check => check.label === 'Передний обод ↔ Рама' && check.status === 'fail'))
})

test('Builder compatibility view tolerates absent optional result containers', () => {
  const result = renderCompatibilityView({
    documentRef: { getElementById: () => null },
    parts: {},
    getEffectiveEcosystem: () => null,
    escapeHtml: value => String(value)
  })
  assert.equal(result.summary.state, 'empty')
  assert.deepEqual(result.dependencies, [])
  assert.equal(result.completeness.percent, 0)
  assert.equal(result.completeness.total, 22)
  assert.deepEqual(result.dependencyGraph, { active: [], missing: [], resolved: [] })
})
