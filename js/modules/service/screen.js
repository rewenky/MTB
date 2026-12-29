import { SERVICE_NODES, SERVICE_KINDS, addEntry, addPlan, removeEntry, removePlan, togglePlan, setKm, currentKm, nodeStatus, planStatus, todayISO } from './logic.js'

const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]))
const nodeName = id => (SERVICE_NODES.find(node => node.id === id) || { name: 'Другое' }).name
const showDate = iso => iso ? iso.split('-').reverse().join('.') : ''
const STATE_LABEL = { unknown: ['Нет записей', 'is-muted'], ok: ['В норме', 'is-ok'], soon: ['Скоро', 'is-warn'], due: ['Пора', 'is-bad'] }
const PLAN_LABEL = { overdue: ['Просрочено', 'is-bad'], soon: ['Скоро', 'is-warn'], ok: ['По плану', 'is-ok'], done: ['Выполнено', 'is-muted'] }
let selected = null

export function renderServiceScreen({ main, builds, getStore, update }) {
  const list = (builds || []).filter(build => build && typeof build.id === 'string')
  if (!list.length) {
    main.innerHTML = `<section class="tool-screen svc-screen"><header class="screen-head"><div><h2>Сервис</h2><p>История обслуживания, состояние узлов и плановые проверки для каждого велосипеда.</p></div></header>
      <div class="svc-empty glass-surface"><h3>Сначала создайте проект</h3><p>Журнал привязан к велосипеду. Сохраните сборку в разделе «Проекты», и она появится здесь.</p><button type="button" class="btn-primary" onclick="window.openBuilderSection('builds')">Открыть проекты</button></div></section>`
    return
  }
  if (!list.some(build => build.id === selected)) selected = list[0].id
  const store = getStore(), id = selected, today = todayISO(), kmNow = currentKm(store, id)
  const nodes = SERVICE_NODES.map(node => ({ node, status: nodeStatus(store, id, node, today) }))
  const plans = store.plans.filter(plan => plan.buildId === id)
  const entries = store.entries.filter(entry => entry.buildId === id).sort((a, b) => b.date.localeCompare(a.date))
  const needs = nodes.filter(item => item.status.state === 'due').length + plans.filter(plan => planStatus(plan, kmNow, today) === 'overdue').length

  main.innerHTML = `<section class="tool-screen svc-screen">
    <header class="screen-head"><div><h2>Сервис</h2><p>История обслуживания, состояние узлов и плановые проверки.${needs ? ` Требует внимания: ${needs}.` : ''}</p></div>
      <button type="button" class="btn-primary" data-svc="add-entry">+ Записать работу</button></header>
    <div class="svc-bikes" role="group" aria-label="Велосипед">${list.map(build => `<button type="button" class="section-pill" data-svc-bike="${esc(build.id)}" ${build.id === id ? 'aria-current="page"' : ''}>${esc(build.name || 'Без названия')}</button>`).join('')}</div>
    <div class="svc-km glass-surface"><label for="svcKm">Текущий пробег, км</label><input id="svcKm" inputmode="numeric" value="${kmNow}"><button type="button" class="btn-edit" data-svc="save-km">Сохранить</button></div>
    <h3 class="svc-h">Состояние узлов</h3>
    <div class="svc-nodes">${nodes.map(({ node, status }) => { const [label, cls] = STATE_LABEL[status.state]; return `<button type="button" class="svc-node glass-surface" data-svc-node="${node.id}"><span class="svc-row"><b>${esc(node.name)}</b><span class="svc-badge ${cls}">${label}</span></span><span class="svc-bar ${cls}" role="progressbar" aria-label="${esc(node.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${status.progress}"><i style="width:${status.progress}%"></i></span><small>${status.last ? `Последняя работа: ${showDate(status.last.date)}` : 'Запишите первую работу, и узел появится в плане'}</small></button>` }).join('')}</div>
    <p class="meta svc-note">Интервалы обслуживания ориентировочные: следуйте рекомендациям производителя ваших деталей.</p>
    <div class="svc-head"><h3 class="svc-h">Плановые проверки</h3><button type="button" class="btn-edit" data-svc="add-plan">+ Запланировать</button></div>
    ${plans.length ? `<div class="svc-list">${plans.map(plan => { const st = planStatus(plan, kmNow, today), [label, cls] = PLAN_LABEL[st]; return `<div class="svc-item glass-surface ${plan.done ? 'is-done' : ''}"><button type="button" class="svc-check" data-svc-toggle="${esc(plan.id)}" aria-pressed="${plan.done}" aria-label="Отметить выполненной">${plan.done ? '✓' : ''}</button><div><b>${esc(plan.title)}</b><small>${[plan.dueDate ? `до ${showDate(plan.dueDate)}` : '', plan.dueKm !== null ? `на ${plan.dueKm} км` : ''].filter(Boolean).join(' · ')}</small></div><span class="svc-badge ${cls}">${label}</span><button type="button" class="svc-del" data-svc-delplan="${esc(plan.id)}" aria-label="Удалить проверку">×</button></div>` }).join('')}</div>` : '<div class="svc-empty glass-surface"><p>Плановых проверок нет. Добавьте напоминание по дате или пробегу.</p></div>'}
    <div class="svc-head"><h3 class="svc-h">Журнал работ</h3></div>
    ${entries.length ? `<ul class="svc-timeline">${entries.map(entry => `<li><div class="svc-entry glass-surface"><div class="svc-row"><b>${esc(nodeName(entry.node))} · ${esc(entry.kind)}</b><button type="button" class="svc-del" data-svc-delentry="${esc(entry.id)}" aria-label="Удалить запись">×</button></div><small>${showDate(entry.date)}${entry.km !== null ? ` · ${entry.km} км` : ''}</small>${entry.note ? `<p>${esc(entry.note)}</p>` : ''}</div></li>`).join('')}</ul>` : '<div class="svc-empty glass-surface"><h3>Журнал пуст</h3><p>Запишите первую работу, и она появится здесь.</p></div>'}
  </section>`

  const rerender = () => renderServiceScreen({ main, builds, getStore, update })
  const commit = async next => { await update(next); rerender() }

  function openDialog(html, onSubmit) {
    const dialog = document.createElement('dialog')
    dialog.className = 'svc-dialog'
    dialog.innerHTML = html
    document.body.appendChild(dialog)
    const close = () => { dialog.close(); dialog.remove() }
    dialog.addEventListener('cancel', () => dialog.remove())
    dialog.querySelector('[data-close]').addEventListener('click', close)
    dialog.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault()
      const error = dialog.querySelector('.svc-error')
      try { await onSubmit(new FormData(event.target)); close() } catch (e) { error.textContent = e.message || 'Не удалось сохранить'; error.hidden = false }
    })
    dialog.showModal()
  }
  const nodeOptions = pre => SERVICE_NODES.map(node => `<option value="${node.id}" ${node.id === pre ? 'selected' : ''}>${esc(node.name)}</option>`).join('') + `<option value="other" ${pre === 'other' ? 'selected' : ''}>Другое</option>`
  function entryDialog(pre) {
    openDialog(`<form><h2>Записать работу</h2><label>Узел<select name="node">${nodeOptions(pre)}</select></label><label>Вид работы<select name="kind">${SERVICE_KINDS.map(kind => `<option>${kind}</option>`).join('')}</select></label>
      <div class="svc-two"><label>Дата<input type="date" name="date" value="${today}" required></label><label>Пробег, км<input name="km" inputmode="numeric" value="${kmNow}"></label></div>
      <label>Заметка<textarea name="note" maxlength="500" placeholder="Что сделали, какие детали использовали"></textarea></label>
      <p class="svc-error" role="alert" hidden></p><div class="form-actions"><button type="button" class="btn-back" data-close>Отмена</button><button class="btn-primary">Сохранить запись</button></div></form>`,
    async data => commit(addEntry(getStore(), { buildId: id, date: data.get('date'), kind: data.get('kind'), node: data.get('node'), km: data.get('km'), note: data.get('note') })))
  }
  function planDialog() {
    openDialog(`<form><h2>Плановая проверка</h2><label>Что проверить<input name="title" maxlength="120" required placeholder="Например, сервис вилки"></label>
      <div class="svc-two"><label>До даты<input type="date" name="dueDate"></label><label>На пробеге, км<input name="dueKm" inputmode="numeric" placeholder="${kmNow + 200}"></label></div>
      <p class="meta">Укажите дату, пробег или оба значения.</p><p class="svc-error" role="alert" hidden></p><div class="form-actions"><button type="button" class="btn-back" data-close>Отмена</button><button class="btn-primary">Запланировать</button></div></form>`,
    async data => commit(addPlan(getStore(), { buildId: id, title: data.get('title'), dueDate: data.get('dueDate'), dueKm: data.get('dueKm') === '' ? null : data.get('dueKm') })))
  }

  main.onclick = async event => {
    const t = event.target.closest('[data-svc],[data-svc-bike],[data-svc-node],[data-svc-toggle],[data-svc-delplan],[data-svc-delentry]')
    if (!t) return
    if (t.dataset.svcBike) { selected = t.dataset.svcBike; return rerender() }
    if (t.dataset.svc === 'add-entry') return entryDialog('fork')
    if (t.dataset.svcNode) return entryDialog(t.dataset.svcNode)
    if (t.dataset.svc === 'add-plan') return planDialog()
    if (t.dataset.svc === 'save-km') return commit(setKm(getStore(), id, main.querySelector('#svcKm').value))
    if (t.dataset.svcToggle) return commit(togglePlan(getStore(), t.dataset.svcToggle))
    if (t.dataset.svcDelplan && window.confirm('Удалить плановую проверку?')) return commit(removePlan(getStore(), t.dataset.svcDelplan))
    if (t.dataset.svcDelentry && window.confirm('Удалить запись из журнала?')) return commit(removeEntry(getStore(), t.dataset.svcDelentry))
  }
}
