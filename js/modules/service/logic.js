// Центр обслуживания: журнал работ, плановые проверки, состояние узлов.
// Данные принадлежат проектам (сборкам) и лежат в одном ключе базы: mbtb_service.
export const SERVICE_KEY = 'mbtb_service'
export const SERVICE_NODES = Object.freeze([
  { id: 'fork', name: 'Вилка', months: 6, km: 3000 },
  { id: 'shock', name: 'Амортизатор', months: 6, km: 3000 },
  { id: 'chain', name: 'Цепь', months: 12, km: 1200 },
  { id: 'drivetrain', name: 'Кассета и система', months: 12, km: 5000 },
  { id: 'brakes', name: 'Тормоза', months: 6, km: null },
  { id: 'wheels', name: 'Колёса и шины', months: 6, km: null },
  { id: 'bearings', name: 'Подшипники и втулки', months: 12, km: 4000 },
  { id: 'cockpit', name: 'Рулевая и кокпит', months: 12, km: null }
])
export const SERVICE_KINDS = Object.freeze(['Обслуживание', 'Замена', 'Осмотр', 'Ремонт'])
const NODE_IDS = new Set(SERVICE_NODES.map(node => node.id))
const KINDS = new Set(SERVICE_KINDS)
const ID = /^[A-Za-z0-9_-]{1,64}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const text = (value, max) => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max)
const km = value => { const n = Number(value); return Number.isFinite(n) && n >= 0 && n <= 1000000 ? Math.round(n) : null }
const validDate = value => DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))

export const emptyStore = () => ({ version: 1, km: {}, entries: [], plans: [] })
export const newId = () => `s_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

/** Приводит любые данные к безопасной структуре. Некорректные записи отбрасываются. */
export function normalizeStore(raw) {
  const out = emptyStore()
  if (!raw || typeof raw !== 'object') return out
  if (raw.km && typeof raw.km === 'object' && !Array.isArray(raw.km)) {
    for (const [id, value] of Object.entries(raw.km)) { const n = km(value); if (ID.test(id) && n !== null) out.km[id] = n }
  }
  const seen = new Set()
  for (const entry of Array.isArray(raw.entries) ? raw.entries : []) {
    if (!entry || !ID.test(entry.id) || seen.has(entry.id) || !ID.test(entry.buildId) || !validDate(entry.date)) continue
    seen.add(entry.id)
    out.entries.push({ id: entry.id, buildId: entry.buildId, date: entry.date, kind: KINDS.has(entry.kind) ? entry.kind : 'Обслуживание', node: NODE_IDS.has(entry.node) ? entry.node : 'other', km: km(entry.km), note: text(entry.note, 500) })
  }
  for (const plan of Array.isArray(raw.plans) ? raw.plans : []) {
    if (!plan || !ID.test(plan.id) || seen.has(plan.id) || !ID.test(plan.buildId)) continue
    const title = text(plan.title, 120)
    if (!title) continue
    seen.add(plan.id)
    out.plans.push({ id: plan.id, buildId: plan.buildId, title, dueDate: validDate(plan.dueDate) ? plan.dueDate : null, dueKm: km(plan.dueKm), done: plan.done === true })
  }
  return out
}

export function addEntry(store, input) {
  if (!ID.test(input?.buildId) || !validDate(input?.date)) throw new Error('Укажите велосипед и дату работы')
  const entry = { id: newId(), buildId: input.buildId, date: input.date, kind: KINDS.has(input.kind) ? input.kind : 'Обслуживание', node: NODE_IDS.has(input.node) ? input.node : 'other', km: km(input.km), note: text(input.note, 500) }
  return { ...store, entries: [entry, ...store.entries], km: entry.km !== null && entry.km > (store.km[entry.buildId] || 0) ? { ...store.km, [entry.buildId]: entry.km } : store.km }
}
export const removeEntry = (store, id) => ({ ...store, entries: store.entries.filter(entry => entry.id !== id) })
export function addPlan(store, input) {
  const title = text(input?.title, 120)
  if (!ID.test(input?.buildId) || !title) throw new Error('Опишите, что нужно проверить')
  const dueDate = validDate(input.dueDate) ? input.dueDate : null, dueKm = km(input.dueKm)
  if (!dueDate && dueKm === null) throw new Error('Укажите дату или пробег для напоминания')
  return { ...store, plans: [{ id: newId(), buildId: input.buildId, title, dueDate, dueKm, done: false }, ...store.plans] }
}
export const togglePlan = (store, id) => ({ ...store, plans: store.plans.map(plan => plan.id === id ? { ...plan, done: !plan.done } : plan) })
export const removePlan = (store, id) => ({ ...store, plans: store.plans.filter(plan => plan.id !== id) })
export const setKm = (store, buildId, value) => { const n = km(value); return n === null || !ID.test(buildId) ? store : { ...store, km: { ...store.km, [buildId]: n } } }
export const removeBuildData = (store, buildId) => ({ ...store, km: Object.fromEntries(Object.entries(store.km).filter(([id]) => id !== buildId)), entries: store.entries.filter(e => e.buildId !== buildId), plans: store.plans.filter(p => p.buildId !== buildId) })

export function currentKm(store, buildId) {
  let max = store.km[buildId] || 0
  for (const entry of store.entries) if (entry.buildId === buildId && entry.km !== null && entry.km > max) max = entry.km
  return max
}

const DAY = 86400000
const monthsBetween = (from, to) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (DAY * 30.44)
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** Состояние узла: unknown, ok, soon, due; progress от 0 до 100. */
export function nodeStatus(store, buildId, node, today = todayISO()) {
  const last = store.entries.filter(entry => entry.buildId === buildId && entry.node === node.id && entry.kind !== 'Осмотр').sort((a, b) => b.date.localeCompare(a.date))[0]
  if (!last) return { state: 'unknown', progress: 0, last: null }
  const ratios = []
  if (node.months) ratios.push(Math.max(0, monthsBetween(last.date, today)) / node.months)
  const now = currentKm(store, buildId)
  if (node.km && last.km !== null && now >= last.km) ratios.push((now - last.km) / node.km)
  const ratio = Math.max(...ratios)
  return { state: ratio >= 1 ? 'due' : ratio >= 0.7 ? 'soon' : 'ok', progress: Math.min(100, Math.round(ratio * 100)), last }
}

/** Состояние плановой проверки: done, overdue, soon, ok. */
export function planStatus(plan, kmNow, today = todayISO()) {
  if (plan.done) return 'done'
  const days = plan.dueDate ? (Date.parse(`${plan.dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY : null
  const left = plan.dueKm !== null ? plan.dueKm - kmNow : null
  if ((days !== null && days < 0) || (left !== null && left <= 0)) return 'overdue'
  if ((days !== null && days <= 14) || (left !== null && left <= 100)) return 'soon'
  return 'ok'
}

/** Сводка для Гаража: сколько просроченных проверок и узлов, требующих внимания. */
export function attentionSummary(store, buildIds, today = todayISO()) {
  let overdue = 0, due = 0
  for (const id of buildIds) {
    const kmNow = currentKm(store, id)
    overdue += store.plans.filter(plan => plan.buildId === id && planStatus(plan, kmNow, today) === 'overdue').length
    due += SERVICE_NODES.filter(node => nodeStatus(store, id, node, today).state === 'due').length
  }
  return { overdue, due, total: overdue + due }
}
