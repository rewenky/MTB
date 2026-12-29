import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyStore, normalizeStore, addEntry, addPlan, removeEntry, togglePlan, setKm, currentKm, nodeStatus, planStatus, attentionSummary, removeBuildData, SERVICE_NODES } from './logic.js'

const fork = SERVICE_NODES.find(n => n.id === 'fork')
const chain = SERVICE_NODES.find(n => n.id === 'chain')

test('некорректное хранилище превращается в пустое', () => {
  for (const bad of [null, undefined, 5, 'x', [], { entries: 'x', plans: 7, km: [] }]) assert.deepEqual(normalizeStore(bad), emptyStore())
})

test('нормализация отбрасывает битые записи и обрезает текст', () => {
  const s = normalizeStore({ km: { b1: 1200, '../x': 5, b2: -3 }, entries: [
    { id: 'e1', buildId: 'b1', date: '2026-12-01', kind: 'Замена', node: 'chain', km: 1000, note: 'x'.repeat(900) },
    { id: 'e1', buildId: 'b1', date: '2026-12-01' }, { id: 'e2', buildId: 'b1', date: '2026-13-45' }, { id: '../', buildId: 'b1', date: '2026-12-01' }
  ], plans: [{ id: 'p1', buildId: 'b1', title: '  Проверка  ', dueKm: '1500' }, { id: 'p2', buildId: 'b1', title: '' }] })
  assert.deepEqual(s.km, { b1: 1200 })
  assert.equal(s.entries.length, 1)
  assert.equal(s.entries[0].note.length, 500)
  assert.equal(s.plans.length, 1)
  assert.equal(s.plans[0].title, 'Проверка')
})

test('запись работы поднимает пробег и удаляется', () => {
  let s = addEntry(emptyStore(), { buildId: 'b1', date: '2026-12-02', kind: 'Замена', node: 'chain', km: 1790, note: 'Новая цепь' })
  assert.equal(currentKm(s, 'b1'), 1790)
  assert.equal(s.entries[0].node, 'chain')
  s = removeEntry(s, s.entries[0].id)
  assert.equal(s.entries.length, 0)
  assert.throws(() => addEntry(emptyStore(), { buildId: 'b1', date: 'вчера' }))
})

test('состояние узла по времени и пробегу', () => {
  let s = addEntry(emptyStore(), { buildId: 'b1', date: '2026-01-10', kind: 'Обслуживание', node: 'fork', km: 1000 })
  assert.equal(nodeStatus(s, 'b1', fork, '2026-02-10').state, 'ok')
  assert.equal(nodeStatus(s, 'b1', fork, '2026-06-01').state, 'soon')
  assert.equal(nodeStatus(s, 'b1', fork, '2026-08-01').state, 'due')
  assert.equal(nodeStatus(s, 'b1', chain, '2026-02-10').state, 'unknown')
  s = setKm(s, 'b1', 4500)
  assert.equal(nodeStatus(s, 'b1', fork, '2026-02-10').state, 'due')
})

test('осмотр не сбрасывает интервал обслуживания', () => {
  let s = addEntry(emptyStore(), { buildId: 'b1', date: '2026-01-10', kind: 'Обслуживание', node: 'fork' })
  s = addEntry(s, { buildId: 'b1', date: '2026-07-01', kind: 'Осмотр', node: 'fork' })
  assert.equal(nodeStatus(s, 'b1', fork, '2026-08-01').state, 'due')
})

test('плановые проверки: просрочка, скоро, выполнено', () => {
  let s = addPlan(emptyStore(), { buildId: 'b1', title: 'Прокачка', dueDate: '2026-12-01' })
  s = addPlan(s, { buildId: 'b1', title: 'Сервис', dueKm: 2000 })
  const [km, date] = s.plans
  assert.equal(planStatus(date, 0, '2026-12-20'), 'overdue')
  assert.equal(planStatus(km, 1950, '2026-12-20'), 'soon')
  assert.equal(planStatus(km, 100, '2026-12-20'), 'ok')
  assert.equal(planStatus(togglePlan(s, km.id).plans[0], 3000, '2026-12-20'), 'done')
  assert.throws(() => addPlan(emptyStore(), { buildId: 'b1', title: 'Без срока' }))
})

test('сводка для Гаража и удаление данных проекта', () => {
  let s = addPlan(emptyStore(), { buildId: 'b1', title: 'Прокачка', dueDate: '2026-11-01' })
  s = addEntry(s, { buildId: 'b1', date: '2025-01-01', kind: 'Обслуживание', node: 'fork' })
  assert.deepEqual(attentionSummary(s, ['b1'], '2026-12-20'), { overdue: 1, due: 1, total: 2 })
  assert.equal(removeBuildData(s, 'b1').entries.length, 0)
})
