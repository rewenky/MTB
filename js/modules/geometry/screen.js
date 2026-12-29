import { calculateGeometry, calculateSag, estimateChainLinks, normalizeGeometry, GEO_DEFAULTS, GEO_LIMITS } from './calc.js'

const KEY = 'mtb_geometry_v1'
const fmt = (n, d = 0) => Number(n).toFixed(d).replace('.', ',')

function load(storage) {
  try { return normalizeGeometry(JSON.parse(storage.getItem(KEY) || '{}')) } catch (e) { return { ...GEO_DEFAULTS } }
}
function save(storage, value) { try { storage.setItem(KEY, JSON.stringify(value)) } catch (e) { /* хранилище может быть недоступно */ } }

function schema(r) {
  const g = r.input, a = g.hta * Math.PI / 180, R = r.radius, sa = g.sta * Math.PI / 180
  const P = (x, y) => `${x.toFixed(1)},${(-y).toFixed(1)}`
  const T = [g.reach, g.stack], HB = [T[0] + 125 * Math.cos(a), T[1] - 125 * Math.sin(a)]
  const F = [r.frontX, g.drop], Rr = [-r.rearX, g.drop], S = [-480 * Math.cos(sa), 480 * Math.sin(sa)], BB = [0, 0]
  const minX = -r.rearX - R - 30, maxX = r.frontX + R + 30, minY = -(g.stack + 120), h = g.stack + 120 + (R - g.drop) + 30
  const line = (p, q, w = 4) => `<path d="M${P(...p)} L${P(...q)}" stroke-width="${w}" vector-effect="non-scaling-stroke"/>`
  return `<svg class="geo-svg" viewBox="${minX} ${minY} ${maxX - minX} ${h}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Схема геометрии рамы">
    <g stroke="rgba(255,255,255,.85)"><circle cx="${F[0]}" cy="${-F[1]}" r="${R}" stroke-width="3" vector-effect="non-scaling-stroke"/><circle cx="${Rr[0]}" cy="${-Rr[1]}" r="${R}" stroke-width="3" vector-effect="non-scaling-stroke"/></g>
    <g class="geo-frame">${line(BB, Rr)}${line(BB, S)}${line(S, T)}${line(T, HB)}${line(BB, HB)}${line(Rr, S, 3)}</g>
    <path d="M${P(...HB)} L${P(...F)}" stroke="rgba(255,255,255,.85)" stroke-width="5" vector-effect="non-scaling-stroke"/>
    <g class="geo-guides" stroke-dasharray="6 6" stroke-width="1.5" vector-effect="non-scaling-stroke"><path d="M${P(0, 0)} L${P(g.reach, 0)}"/><path d="M${P(g.reach, 0)} L${P(...T)}"/></g>
    <circle cx="0" cy="0" r="14" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`
}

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
        <div class="geo-left"><div class="geo-draw glass-surface" id="geoDraw">${schema(r0)}</div><div class="geo-stats" id="geoStats">${outputs(r0)}</div></div>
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
          <div class="geo-stat"><small>Sag</small><b id="sagOut">${fmt(sag.percent, 1)} %</b></div><p id="sagNote" class="meta">В типичном диапазоне для эндуро (25–30 %).</p></section>
        <section class="geo-calc glass-surface"><h3>Длина цепи</h3><label>Задний центр, мм<input id="chCs" inputmode="decimal" value="437"></label><label>Звезда спереди, T<input id="chF" inputmode="numeric" value="32"></label><label>Большая звезда кассеты, T<input id="chR" inputmode="numeric" value="52"></label>
          <div class="geo-stat"><small>Звеньев (приблизительно)</small><b id="chOut">${Math.round(chain)} зв.</b></div><p class="meta">Это старт для расчёта. Окончательную длину подбирают по месту.</p></section>
      </div>
    </section>`

  const $ = selector => main.querySelector(selector)
  $('#geoWheel').value = String(state.wheel)
  $('#geoCogs').value = state.cogs

  function update() {
    state = normalizeGeometry(state)
    const r = calc()
    $('#geoDraw').innerHTML = schema(r)
    $('#geoStats').innerHTML = outputs(r)
    save(storage, state)
  }
  function updateSag() {
    const s = calculateSag($('#sagTravel').value.replace(',', '.'), $('#sagValue').value.replace(',', '.'))
    $('#sagOut').textContent = s ? `${fmt(s.percent, 1)} %` : '—'
    $('#sagNote').textContent = !s ? 'Введите ход и проседание.' : s.band === 'low' ? 'Ниже обычного: подвеска жёстче нужного.' : s.band === 'ok' ? 'В типичном диапазоне для эндуро (25–30 %).' : 'Выше обычного: подвеска мягче нужного.'
  }
  function updateChain() {
    const links = estimateChainLinks($('#chCs').value.replace(',', '.'), $('#chF').value, $('#chR').value)
    $('#chOut').textContent = links ? `${Math.round(links)} зв.` : '—'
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
