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
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]

  // Core geometry points (mm, Y up)
  const BB = [0, 0]
  const T = [g.reach, g.stack] // head tube top
  const HT_LEN = 122
  const HB = [T[0] + HT_LEN * Math.cos(a), T[1] - HT_LEN * Math.sin(a)] // head tube bottom
  const F = [r.frontX, g.drop] // front axle
  const Rr = [-r.rearX, g.drop] // rear axle

  // Seat tube (aggressive low hardtail standover ~440mm like Dartmoor Hornet Pro)
  const ST_LEN = 435
  const ST_TOP = [-ST_LEN * Math.cos(sa), ST_LEN * Math.sin(sa)]
  const ST_TT = lerp(BB, ST_TOP, 0.86) // top tube junction
  const ST_GUSSET = lerp(BB, ST_TOP, 0.72) // seat-tube reinforcement gusset

  // Fork split: crown -> stanchions -> lowers -> axle
  const CROWN = lerp(HB, F, 0.08)
  const LOWERS = lerp(HB, F, 0.44)
  // Trail stem + slight riser handlebar
  const STEM_TOP = [T[0] - 26 * Math.cos(a), T[1] + 26 * Math.sin(a)]
  const BAR = [STEM_TOP[0] + 40, STEM_TOP[1] + 22]

  // Dropper seatpost + trail saddle
  const POST_LEN = 195
  const SADDLE = [ST_TOP[0] - POST_LEN * Math.cos(sa), ST_TOP[1] + POST_LEN * Math.sin(sa)]

  // Ground line & viewBox
  const groundY = g.drop - R
  const minX = -r.rearX - R - 40
  const maxX = r.frontX + R + 40
  const minY = -(Math.max(g.stack, SADDLE[1]) + 90)
  const h = (Math.max(g.stack, SADDLE[1]) + 90) - groundY + 34

  const wheel = (cx, cy, rotorR) => {
    const tireOuter = R
    const rimR = R - 56
    const hubR = 16
    const spokes = [0, 45, 90, 135, 180, 225, 270, 315].map(deg => {
      const rad = deg * Math.PI / 180
      return `<line x1="${(cx + Math.cos(rad) * hubR).toFixed(1)}" y1="${(-cy + Math.sin(rad) * hubR).toFixed(1)}" x2="${(cx + Math.cos(rad) * (rimR - 4)).toFixed(1)}" y2="${(-cy + Math.sin(rad) * (rimR - 4)).toFixed(1)}"/>`
    }).join('')
    return `<g class="geo-wheel">
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${tireOuter}" fill="none" stroke="rgba(18,22,25,.92)" stroke-width="46"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${tireOuter}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="46" stroke-dasharray="18 22"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${(rimR + 4).toFixed(1)}" fill="none" stroke="rgba(142,155,161,.65)" stroke-width="10"/>
      <g stroke="rgba(255,255,255,.18)" stroke-width="2">${spokes}</g>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${rotorR}" fill="none" stroke="rgba(220,232,236,.42)" stroke-width="4" stroke-dasharray="10 6"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${hubR}" fill="rgba(23,29,32,.95)" stroke="rgba(220,232,236,.75)" stroke-width="3"/>
    </g>`
  }

  // Hydroformed Dartmoor Hornet Pro–inspired gusset near head tube / down tube
  const DT_TOP = lerp(T, HB, 0.78)
  const TT_FRONT = lerp(T, HB, 0.24)
  const GUSSET_A = lerp(TT_FRONT, ST_TT, 0.16)
  const GUSSET_B = lerp(DT_TOP, BB, 0.12)
  const STAY_JOIN = lerp(BB, ST_TOP, 0.80)

  return `<svg class="geo-svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${h.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Схема геометрии хардтейла (силуэт Hornet Pro)">
    <line x1="${(minX + 18).toFixed(1)}" y1="${(-groundY).toFixed(1)}" x2="${(maxX - 18).toFixed(1)}" y2="${(-groundY).toFixed(1)}" stroke="rgba(220,232,236,.16)" stroke-width="3"/>
    ${wheel(Rr[0], Rr[1], 88)}
    ${wheel(F[0], F[1], 100)}
    <!-- Drivetrain: cassette, chainring, crank -->
    <circle cx="${Rr[0].toFixed(1)}" cy="${(-Rr[1]).toFixed(1)}" r="54" fill="rgba(23,29,32,.4)" stroke="rgba(196,205,209,.38)" stroke-width="8"/>
    <path d="M${P(Rr[0], Rr[1] + 54)} L${P(0, 62)} M${P(Rr[0], Rr[1] - 54)} L${P(0, -62)}" stroke="rgba(196,205,209,.3)" stroke-width="4"/>
    <!-- Fork: crown, stanchions, lowers -->
    <path d="M${P(...CROWN)} L${P(...LOWERS)}" stroke="rgba(229,185,92,.85)" stroke-width="26"/>
    <path d="M${P(...LOWERS)} L${P(...F)}" stroke="rgba(237,241,242,.92)" stroke-width="36"/>
    <path d="M${P(HB[0], HB[1])} L${P(...CROWN)}" stroke="rgba(44,57,63,.98)" stroke-width="38"/>
    <!-- Cockpit: stem & riser bar -->
    <path d="M${P(...T)} L${P(...STEM_TOP)} L${P(...BAR)}" stroke="rgba(220,232,236,.85)" stroke-width="18"/>
    <circle cx="${BAR[0].toFixed(1)}" cy="${(-BAR[1]).toFixed(1)}" r="13" fill="rgba(94,168,155,.9)"/>
    <!-- Dropper post & aggressive trail saddle -->
    <path d="M${P(...ST_TOP)} L${P(...SADDLE)}" stroke="rgba(23,29,32,.95)" stroke-width="20"/>
    <path d="M${P(SADDLE[0] - 58, SADDLE[1] + 10)} Q${P(SADDLE[0], SADDLE[1] + 2)} ${P(SADDLE[0] + 68, SADDLE[1] + 6)}" stroke="rgba(237,241,242,.92)" stroke-width="18"/>
    <!-- Frame silhouette (Hornet Pro–style aggressive hardtail) -->
    <g class="geo-frame">
      <!-- Hydroformed gusset -->
      <path d="M${P(...ST_GUSSET)} L${P(...ST_TT)} L${P(...lerp(ST_TT, TT_FRONT, 0.14))} Z" fill="rgba(94,168,155,.32)" stroke="none"/>
      <path d="M${P(...TT_FRONT)} L${P(...GUSSET_A)} L${P(...GUSSET_B)} L${P(...DT_TOP)} Z" fill="rgba(94,168,155,.28)" stroke="none"/>
      <!-- Chainstays & seatstays -->
      <path d="M${P(...BB)} L${P(...Rr)}" stroke="var(--accent, #5ea89b)" stroke-width="22"/>
      <path d="M${P(...Rr)} L${P(...STAY_JOIN)}" stroke="var(--accent, #5ea89b)" stroke-width="17"/>
      <!-- Seat tube -->
      <path d="M${P(...BB)} L${P(...ST_TOP)}" stroke="var(--accent, #5ea89b)" stroke-width="26"/>
      <!-- Aggressive sloping top tube & beefy down tube -->
      <path d="M${P(...ST_TT)} L${P(...TT_FRONT)}" stroke="var(--accent, #5ea89b)" stroke-width="28"/>
      <path d="M${P(...BB)} L${P(...DT_TOP)}" stroke="var(--accent, #5ea89b)" stroke-width="40"/>
      <!-- Tapered head tube -->
      <path d="M${P(...T)} L${P(...HB)}" stroke="rgba(94,168,155,1)" stroke-width="44"/>
    </g>
    <!-- Chainring & crank arm -->
    <circle cx="0" cy="0" r="64" fill="rgba(23,29,32,.85)" stroke="rgba(237,241,242,.72)" stroke-width="8"/>
    <path d="M0,0 L${P(58, -110)}" stroke="rgba(237,241,242,.9)" stroke-width="18"/>
    <circle cx="0" cy="0" r="18" fill="rgba(237,241,242,.9)"/>
    <!-- Reach & Stack guides -->
    <g class="geo-guides" stroke="rgba(229,185,92,.45)" stroke-dasharray="10 10" stroke-width="3">
      <path d="M${P(0, 0)} L${P(g.reach, 0)}"/>
      <path d="M${P(g.reach, 0)} L${P(...T)}"/>
    </g>
  </svg>`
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
