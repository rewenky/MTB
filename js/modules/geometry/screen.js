import { calculateGeometry, calculateSag, estimateChainLinks, evenLinks, normalizeGeometry, GEO_DEFAULTS, GEO_LIMITS } from './calc.js'
import { renderBike } from './drawing.js'

const KEY = 'mtb_geometry_v1'
const fmt = (n, d = 0) => Number(n).toFixed(d).replace('.', ',')

function load(storage) {
  try { return normalizeGeometry(JSON.parse(storage.getItem(KEY) || '{}')) } catch (e) { return { ...GEO_DEFAULTS } }
}
function save(storage, value) { try { storage.setItem(KEY, JSON.stringify(value)) } catch (e) { /* хранилище может быть недоступно */ } }

function outputs(r) {
  const cells = [
    ['База колёс', `${fmt(r.wheelbase)} мм`], ['Передний центр', `${fmt(r.frontCenter)} мм`], ['Trail', `${fmt(r.trail)} мм`],
    ['Stack / Reach', fmt(r.stackReach, 2)], ['Низшая передача', `${fmt(r.lowRatio, 2)} · ${fmt(r.lowSpeed, 1)} км/ч`], ['Высшая передача', `${fmt(r.highRatio, 2)} · ${fmt(r.highSpeed, 1)} км/ч`]
  ]
  return cells.map(([label, value]) => `<div class="geo-stat"><small>${label}</small><b>${value}</b></div>`).join('')
}

const SLIDERS = [['reach', 'Reach', ' мм'], ['stack', 'Stack', ' мм'], ['hta', 'Угол рулевой', '°'], ['sta', 'Угол седла', '°'], ['cs', 'Задний центр', ' мм'], ['drop', 'Опускание каретки', ' мм'], ['off', 'Offset вилки', ' мм']]
const slider = (key, label, unit, value) => {
  const [min, max, step] = GEO_LIMITS[key]
  return `<div class="geo-slider"><div><label for="geo_${key}">${label}</label><b id="geo_v_${key}">${fmt(value, step < 1 ? 1 : 0)}${unit}</b></div><input id="geo_${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-geo="${key}" data-unit="${unit}"></div>`
}

export function renderGeometryLab({ main, storage = globalThis.localStorage }) {
  let state = load(storage)
  const calc = () => calculateGeometry(state)
  const r0 = calc()
  const sag = calculateSag(160, 44), chain = estimateChainLinks(437, 32, 52)
  main.innerHTML = `
    <section class="tool-screen geo-screen">
      <header class="screen-head"><div><h2>Geometry Lab</h2><p>Меняйте числа и сразу смотрите схему рамы и расчётные параметры. Значения сохраняются на этом устройстве.</p></div><button type="button" class="btn-edit" id="geoReset">Сбросить</button></header>
      <div class="geo-layout">
        <div class="geo-left"><div class="geo-draw glass-surface" id="geoDraw">${renderBike(r0)}</div><div class="geo-stats" id="geoStats">${outputs(r0)}</div></div>
        <div class="geo-controls glass-surface">
          <h3>Рама и вилка</h3>${SLIDERS.map(([key, label, unit]) => slider(key, label, unit, state[key])).join('')}
          <label class="geo-field">Размер колеса<select id="geoWheel"><option value="26">26"</option><option value="27.5">27,5"</option><option value="29">29"</option></select></label>
          <h3>Передаточные числа</h3>${slider('ring', 'Звезда спереди', 'T', state.ring)}
          <label class="geo-field">Кассета<select id="geoCogs">${['10-52', '11-51', '10-50', '11-46'].map(c => `<option value="${c}">${c.replace('-', '–')}T</option>`).join('')}</select></label>
          ${slider('rpm', 'Каденс', ' об/мин', state.rpm)}
        </div>
      </div>
      <div class="geo-calcs">
        <section class="geo-calc glass-surface"><h3>Sag подвески</h3><label>Ход, мм<input id="sagTravel" inputmode="decimal" value="160"></label><label>Проседание под вами, мм<input id="sagValue" inputmode="decimal" value="44"></label>
          <div class="geo-stat"><small>Sag</small><b id="sagOut">${fmt(sag.percent, 1)} %</b></div><p id="sagNote" class="meta">В типичном диапазоне для эндуро (20–35 %).</p></section>
        <section class="geo-calc glass-surface"><h3>Длина цепи</h3><label>Задний центр, мм<input id="chCs" inputmode="decimal" value="437"></label><label>Звезда спереди, T<input id="chF" inputmode="numeric" value="32"></label><label>Большая звезда кассеты, T<input id="chR" inputmode="numeric" value="52"></label>
          <div class="geo-stat"><small>Звеньев (приблизительно)</small><b id="chOut">${evenLinks(chain)} зв.</b></div><p class="meta">Округлено вверх до чётного числа. Это старт для расчёта. Окончательную длину подбирают по месту.</p></section>
      </div>
    </section>`

  const $ = selector => main.querySelector(selector)
  $('#geoWheel').value = String(state.wheel)
  $('#geoCogs').value = state.cogs

  function update() {
    state = normalizeGeometry(state)
    const r = calc()
    $('#geoDraw').innerHTML = renderBike(r)
    $('#geoStats').innerHTML = outputs(r)
    save(storage, state)
  }
  function updateSag() {
    const s = calculateSag($('#sagTravel').value.replace(',', '.'), $('#sagValue').value.replace(',', '.'))
    $('#sagOut').textContent = s ? `${fmt(s.percent, 1)} %` : '—'
    $('#sagNote').textContent = !s ? 'Введите ход и проседание.' : s.band === 'low' ? 'Ниже обычного: подвеска жёстче нужного.' : s.band === 'ok' ? 'В типичном диапазоне для эндуро (20–35 %).' : 'Выше обычного: подвеска мягче нужного.'
  }
  function updateChain() {
    const links = estimateChainLinks($('#chCs').value.replace(',', '.'), $('#chF').value, $('#chR').value)
    $('#chOut').textContent = links ? `${evenLinks(links)} зв.` : '—'
  }
  main.addEventListener('input', event => {
    const el = event.target
    if (el.dataset && el.dataset.geo) {
      state[el.dataset.geo] = Number(el.value)
      const label = $(`#geo_v_${el.dataset.geo}`)
      if (label) label.textContent = `${fmt(el.value, GEO_LIMITS[el.dataset.geo][2] < 1 ? 1 : 0)}${el.dataset.unit}`
      update()
    } else if (el.id === 'sagTravel' || el.id === 'sagValue') updateSag()
    else if (['chCs', 'chF', 'chR'].includes(el.id)) updateChain()
  })
  main.addEventListener('change', event => {
    if (event.target.id === 'geoWheel') { state.wheel = Number(event.target.value); update() }
    if (event.target.id === 'geoCogs') { state.cogs = event.target.value; update() }
  })
  $('#geoReset').addEventListener('click', () => { state = { ...GEO_DEFAULTS }; save(storage, state); renderGeometryLab({ main, storage }) })
}
