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

  // Real-world MTB coordinates in millimeters (origin at Bottom Bracket, +Y up, +X forward)
  const BB = [0, 0]
  const T = [g.reach, g.stack] // head tube top center
  const HT_LEN = 120 // tapered head tube ~120mm (Hornet Pro)
  const HB = [T[0] + HT_LEN * Math.cos(a), T[1] - HT_LEN * Math.sin(a)] // head tube bottom center
  const F = [r.frontX, g.drop] // front axle
  const Rr = [-r.rearX, g.drop] // rear axle

  // Seat tube: Hornet Pro aggressive low standover (~445mm for L)
  const ST_LEN = 445
  const ST_TOP = [-ST_LEN * Math.cos(sa), ST_LEN * Math.sin(sa)]
  const ST_TT = lerp(BB, ST_TOP, 0.85) // top tube junction
  const ST_GUSSET = lerp(BB, ST_TOP, 0.70) // reinforcement gusset
  const STAY_JOIN = lerp(BB, ST_TOP, 0.78) // dropped seatstay junction

  // Real 31.6mm dropper post (~170mm exposed + collar)
  const POST_COLLAR = [ST_TOP[0] - 28 * Math.cos(sa), ST_TOP[1] + 28 * Math.sin(sa)]
  const POST_HEAD = [ST_TOP[0] - 185 * Math.cos(sa), ST_TOP[1] + 185 * Math.sin(sa)]

  // Full-length real MTB saddle (~275mm nose-to-tail, slight climb pitch)
  const S_RAIL_L = [POST_HEAD[0] - 48, POST_HEAD[1] + 22]
  const S_RAIL_R = [POST_HEAD[0] + 46, POST_HEAD[1] + 24]
  const S_TAIL = [POST_HEAD[0] - 132, POST_HEAD[1] + 52]
  const S_MID = [POST_HEAD[0] - 8, POST_HEAD[1] + 38]
  const S_NOSE = [POST_HEAD[0] + 142, POST_HEAD[1] + 46]

  // Headset cups, 18mm spacer stack, 42mm CNC stem, slight-rise handlebar
  const CUP_TOP = [T[0] - 12 * Math.cos(a), T[1] + 12 * Math.sin(a)]
  const SPACER_TOP = [CUP_TOP[0] - 20 * Math.cos(a), CUP_TOP[1] + 20 * Math.sin(a)]
  const STEM_CENTER = [SPACER_TOP[0] - 16 * Math.cos(a), SPACER_TOP[1] + 16 * Math.sin(a)]
  // Stem projects perpendicular forward from steerer axis (42mm reach)
  const stemNx = Math.sin(a), stemNy = Math.cos(a)
  const STEM_FACE = [STEM_CENTER[0] + 45 * stemNx, STEM_CENTER[1] + 45 * stemNy]
  // Riser bar end (30mm rise, slight backsweep)
  const BAR_RISE = [STEM_FACE[0] - 12, STEM_FACE[1] + 28]
  const BAR_END = [STEM_FACE[0] - 32, STEM_FACE[1] + 24]

  // Fork real proportions (crown -> 160mm stanchions -> lowers -> thru-axle)
  const CROWN = lerp(HB, F, 0.085)
  const LOWERS_TOP = lerp(HB, F, 0.42)
  const ARCH_PT = [LOWERS_TOP[0] + 24 * stemNx, LOWERS_TOP[1] + 24 * stemNy]

  // Rear derailleur pulley coordinates
  const RD_UPPER = [Rr[0] + 26, Rr[1] - 66]
  const RD_LOWER = [Rr[0] + 52, Rr[1] - 128]

  // Frame hydroformed gusset points
  const DT_TOP = lerp(T, HB, 0.78)
  const TT_FRONT = lerp(T, HB, 0.24)
  const GUSSET_TT = lerp(TT_FRONT, ST_TT, 0.14)
  const GUSSET_DT = lerp(DT_TOP, BB, 0.10)

  // Crank & flat MTB pedal (170mm arm length)
  const CRANK_END = [62, -158]

  // Ground line & generous viewBox so nothing clips the card edges
  const groundY = g.drop - R
  const topY = Math.max(BAR_RISE[1], S_TAIL[1]) + 54
  const minX = -r.rearX - R - 55
  const maxX = r.frontX + R + 55
  const minY = -topY
  const h = topY - groundY + 46

  const wheel = (cx, cy, rotorR) => {
    const tireCasingR = R - 32 // ~64mm real 2.5" enduro tire profile centered at R-32
    const rimR = R - 64
    const hubR = 16
    const spokes = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map(deg => {
      const rad = deg * Math.PI / 180
      return `<line x1="${(cx + Math.cos(rad) * hubR).toFixed(1)}" y1="${(-cy + Math.sin(rad) * hubR).toFixed(1)}" x2="${(cx + Math.cos(rad) * (rimR - 3)).toFixed(1)}" y2="${(-cy + Math.sin(rad) * (rimR - 3)).toFixed(1)}"/>`
    }).join('')
    return `<g class="geo-wheel">
      <!-- Real 2.5" knobby tire profile -->
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${tireCasingR}" fill="none" stroke="rgba(16,20,23,.95)" stroke-width="58"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${R - 4}" fill="none" stroke="rgba(220,232,236,.16)" stroke-width="8" stroke-dasharray="16 20"/>
      <!-- Deep alloy rim sidewall -->
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${rimR}" fill="none" stroke="rgba(130,145,152,.72)" stroke-width="14"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${(rimR - 7)}" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2"/>
      <!-- Spokes -->
      <g stroke="rgba(220,232,236,.16)" stroke-width="1.8">${spokes}</g>
      <!-- Disc rotor -->
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${rotorR}" fill="none" stroke="rgba(220,232,236,.5)" stroke-width="5" stroke-dasharray="10 6"/>
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${(rotorR * 0.62).toFixed(1)}" fill="none" stroke="rgba(196,205,209,.28)" stroke-width="3"/>
      <!-- Boost hub -->
      <circle cx="${cx.toFixed(1)}" cy="${(-cy).toFixed(1)}" r="${hubR}" fill="rgba(23,29,32,.98)" stroke="rgba(220,232,236,.8)" stroke-width="3.5"/>
    </g>`
  }

  return `<svg class="geo-svg" viewBox="${minX.toFixed(1)} ${minY.toFixed(1)} ${(maxX - minX).toFixed(1)} ${h.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Реалистичный силуэт хардтейла (пропорции Hornet Pro)">
    <!-- Ground reference line -->
    <line x1="${(minX + 24).toFixed(1)}" y1="${(-groundY).toFixed(1)}" x2="${(maxX - 24).toFixed(1)}" y2="${(-groundY).toFixed(1)}" stroke="rgba(220,232,236,.18)" stroke-width="3"/>

    <!-- Wheels (200mm front rotor, 180mm rear rotor) -->
    ${wheel(Rr[0], Rr[1], 90)}
    ${wheel(F[0], F[1], 100)}

    <!-- Brake calipers (rear stay + front fork lower) -->
    <rect x="${(Rr[0] - 42).toFixed(1)}" y="${(-Rr[1] - 92).toFixed(1)}" width="36" height="20" rx="5" transform="rotate(-18 ${Rr[0].toFixed(1)} ${(-Rr[1] - 82).toFixed(1)})" fill="rgba(23,29,32,.95)" stroke="rgba(220,232,236,.55)" stroke-width="3"/>
    <rect x="${(F[0] - 88).toFixed(1)}" y="${(-F[1] - 46).toFixed(1)}" width="22" height="42" rx="5" transform="rotate(-24 ${F[0].toFixed(1)} ${(-F[1] - 25).toFixed(1)})" fill="rgba(23,29,32,.95)" stroke="rgba(220,232,236,.55)" stroke-width="3"/>

    <!-- Cassette (10-52T) & rear derailleur + chain -->
    <circle cx="${Rr[0].toFixed(1)}" cy="${(-Rr[1]).toFixed(1)}" r="58" fill="rgba(23,29,32,.55)" stroke="rgba(196,205,209,.44)" stroke-width="9"/>
    <circle cx="${Rr[0].toFixed(1)}" cy="${(-Rr[1]).toFixed(1)}" r="34" fill="none" stroke="rgba(196,205,209,.3)" stroke-width="5"/>
    <path d="M${P(...Rr)} L${P(...RD_UPPER)} L${P(...RD_LOWER)}" stroke="rgba(196,205,209,.82)" stroke-width="10"/>
    <circle cx="${RD_UPPER[0].toFixed(1)}" cy="${(-RD_UPPER[1]).toFixed(1)}" r="13" fill="rgba(23,29,32,.95)" stroke="rgba(196,205,209,.65)" stroke-width="3"/>
    <circle cx="${RD_LOWER[0].toFixed(1)}" cy="${(-RD_LOWER[1]).toFixed(1)}" r="14" fill="rgba(23,29,32,.95)" stroke="rgba(196,205,209,.65)" stroke-width="3"/>
    <!-- Upper & lower tensioned chain runs -->
    <path d="M${P(Rr[0], Rr[1] + 56)} L${P(0, 62)} M${P(RD_LOWER[0] + 6, RD_LOWER[1] - 12)} L${P(0, -62)}" stroke="rgba(220,232,236,.42)" stroke-width="4.5" stroke-dasharray="10 4"/>

    <!-- Fork: crown, 160mm stanchions, arch brace, lowers, thru-axle -->
    <path d="M${P(...CROWN)} L${P(...LOWERS_TOP)}" stroke="rgba(229,185,92,.88)" stroke-width="30"/>
    <path d="M${P(...LOWERS_TOP)} L${P(...F)}" stroke="rgba(237,241,242,.92)" stroke-width="42"/>
    <path d="M${P(...LOWERS_TOP)} L${P(...ARCH_PT)}" stroke="rgba(237,241,242,.88)" stroke-width="16"/>
    <path d="M${P(HB[0], HB[1])} L${P(...CROWN)}" stroke="rgba(44,57,63,.98)" stroke-width="46"/>
    <circle cx="${F[0].toFixed(1)}" cy="${(-F[1]).toFixed(1)}" r="10" fill="rgba(15,19,21,.95)"/>

    <!-- Cockpit: headset top cup, spacer stack, 42mm CNC stem, riser bar & grip -->
    <path d="M${P(...T)} L${P(...CUP_TOP)}" stroke="rgba(44,57,63,.98)" stroke-width="40"/>
    <path d="M${P(...CUP_TOP)} L${P(...SPACER_TOP)}" stroke="rgba(142,155,161,.7)" stroke-width="28"/>
    <path d="M${P(...SPACER_TOP)} L${P(...STEM_CENTER)}" stroke="rgba(23,29,32,.98)" stroke-width="26"/>
    <path d="M${P(...STEM_CENTER)} L${P(...STEM_FACE)}" stroke="rgba(220,232,236,.92)" stroke-width="24"/>
    <circle cx="${STEM_FACE[0].toFixed(1)}" cy="${(-STEM_FACE[1]).toFixed(1)}" r="15" fill="rgba(23,29,32,.95)" stroke="rgba(220,232,236,.9)" stroke-width="4"/>
    <path d="M${P(...STEM_FACE)} L${P(...BAR_RISE)} L${P(...BAR_END)}" stroke="rgba(44,57,63,.98)" stroke-width="18"/>
    <circle cx="${BAR_END[0].toFixed(1)}" cy="${(-BAR_END[1]).toFixed(1)}" r="14" fill="rgba(94,168,155,.95)" stroke="rgba(237,241,242,.75)" stroke-width="3"/>

    <!-- Dropper seatpost, collar, rails & full-length 275mm trail saddle -->
    <path d="M${P(...ST_TOP)} L${P(...POST_COLLAR)}" stroke="rgba(23,29,32,.98)" stroke-width="34"/>
    <path d="M${P(...POST_COLLAR)} L${P(...POST_HEAD)}" stroke="rgba(196,205,209,.78)" stroke-width="22"/>
    <path d="M${P(...POST_HEAD)} L${P(...S_RAIL_L)} M${P(...POST_HEAD)} L${P(...S_RAIL_R)}" stroke="rgba(220,232,236,.75)" stroke-width="6"/>
    <path d="M${P(...S_RAIL_L)} L${P(...S_RAIL_R)}" stroke="rgba(220,232,236,.82)" stroke-width="5"/>
    <path d="M${P(...S_TAIL)} Q${P(S_MID[0] - 25, S_MID[1] - 10)} ${P(...S_MID)} L${P(...S_NOSE)}" stroke="rgba(237,241,242,.95)" stroke-width="20"/>
    <path d="M${P(S_TAIL[0] + 6, S_TAIL[1] + 5)} Q${P(S_MID[0] - 20, S_MID[1] - 4)} ${P(S_NOSE[0] - 8, S_NOSE[1] + 3)}" stroke="rgba(23,29,32,.65)" stroke-width="7"/>

    <!-- Frame silhouette (Dartmoor Hornet Pro aggressive hardtail proportions) -->
    <g class="geo-frame">
      <!-- Dual hydroformed gussets -->
      <path d="M${P(...ST_GUSSET)} L${P(...ST_TT)} L${P(...lerp(ST_TT, TT_FRONT, 0.14))} Z" fill="rgba(94,168,155,.4)" stroke="none"/>
      <path d="M${P(...TT_FRONT)} L${P(...GUSSET_TT)} L${P(...GUSSET_DT)} L${P(...DT_TOP)} Z" fill="rgba(94,168,155,.34)" stroke="none"/>
      <!-- Chainstays & dropped seatstays -->
      <path d="M${P(...BB)} L${P(...Rr)}" stroke="var(--accent, #5ea89b)" stroke-width="24"/>
      <path d="M${P(...Rr)} L${P(...STAY_JOIN)}" stroke="var(--accent, #5ea89b)" stroke-width="18"/>
      <!-- Seat tube -->
      <path d="M${P(...BB)} L${P(...ST_TOP)}" stroke="var(--accent, #5ea89b)" stroke-width="30"/>
      <!-- Sloping top tube & beefy tapered down tube -->
      <path d="M${P(...ST_TT)} L${P(...TT_FRONT)}" stroke="var(--accent, #5ea89b)" stroke-width="30"/>
      <path d="M${P(...BB)} L${P(...DT_TOP)}" stroke="var(--accent, #5ea89b)" stroke-width="44"/>
      <!-- Tapered head tube + lower cup -->
      <path d="M${P(...T)} L${P(...HB)}" stroke="rgba(94,168,155,1)" stroke-width="48"/>
      <path d="M${P(HB[0] - 5 * Math.cos(a), HB[1] + 5 * Math.sin(a))} L${P(HB[0] + 6 * Math.cos(a), HB[1] - 6 * Math.sin(a))}" stroke="rgba(44,57,63,.98)" stroke-width="52"/>
    </g>

    <!-- Bottom bracket, 32T chainring, 170mm crank arm & flat MTB pedal -->
    <circle cx="0" cy="0" r="66" fill="rgba(23,29,32,.9)" stroke="rgba(237,241,242,.75)" stroke-width="9"/>
    <circle cx="0" cy="0" r="46" fill="none" stroke="rgba(196,205,209,.28)" stroke-width="4" stroke-dasharray="12 10"/>
    <path d="M0,0 L${P(...CRANK_END)}" stroke="rgba(237,241,242,.92)" stroke-width="20"/>
    <rect x="${(CRANK_END[0] - 32).toFixed(1)}" y="${(-CRANK_END[1] - 7).toFixed(1)}" width="64" height="14" rx="4" fill="rgba(44,57,63,.98)" stroke="rgba(220,232,236,.72)" stroke-width="3"/>
    <circle cx="0" cy="0" r="18" fill="rgba(237,241,242,.95)"/>

    <!-- Subtle Reach & Stack guides -->
    <g class="geo-guides" stroke="rgba(229,185,92,.4)" stroke-dasharray="10 10" stroke-width="2.5">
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
