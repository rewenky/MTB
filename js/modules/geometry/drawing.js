// Чертёж хардтейла для Geometry Lab: вид со стороны привода (справа), всё в миллиметрах.
// Начало координат - ось каретки, x вперёд, y вверх. Тормоза и роторы стоят слева,
// поэтому рисуются раньше деталей, которые их перекрывают.

export const DRAW = Object.freeze({
  bsd: { 26: 279.5, 27.5: 292, 29: 311 }, // посадочный радиус обода
  pitch: 12.7, headTube: 115, seatTube: 430, saddleHeight: 750, crank: 170
})

/** Радиус звезды по числу зубьев (делительная окружность при шаге 12,7 мм). */
export const cogRadius = teeth => DRAW.pitch / (2 * Math.sin(Math.PI / teeth))

const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k]
const sub = (p, q) => [p[0] - q[0], p[1] - q[1]]
const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
const polar = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]
const xy = p => `${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`

/** Точки и размеры, из которых строится чертёж. Вынесено отдельно, чтобы проверять тестами. */
export function bikeLayout(r) {
  const g = r.input
  const ha = g.hta * Math.PI / 180, sa = g.sta * Math.PI / 180
  const R = r.radius
  const u = [Math.cos(ha), -Math.sin(ha)] // вниз по оси рулевой
  const n = [Math.sin(ha), Math.cos(ha)] // вперёд, поперёк оси
  const rear = [-r.rearX, g.drop], front = [r.frontX, g.drop]
  const headTop = [g.reach, g.stack]
  const headBottom = add(headTop, u, DRAW.headTube)
  const crown = add(headTop, u, DRAW.headTube + 34)
  // нога вилки идёт параллельно рулевой и смещена от неё ровно на offset
  const legTop = add(crown, n, g.off)
  const legLength = (front[0] - legTop[0]) * u[0] + (front[1] - legTop[1]) * u[1]
  const lowersTop = add(front, u, -Math.min(335, legLength - 70))
  const seat = [-Math.cos(sa), Math.sin(sa)]
  const seatTop = add([0, 0], seat, DRAW.seatTube)
  const saddle = add([0, 0], seat, DRAW.saddleHeight)
  const [small, large] = g.cogs.split('-').map(Number)
  return { g, R, u, n, rear, front, headTop, headBottom, crown, legTop, legLength, lowersTop, seat, seatTop, saddle,
    rim: DRAW.bsd[g.wheel], ringR: cogRadius(g.ring), largeR: cogRadius(large), smallR: cogRadius(small), small, large }
}

// труба переменной толщины с тёмной кромкой и бликом
function tube(a, b, wa, wb, fill, { shine = true } = {}) {
  const d = sub(b, a), len = Math.hypot(d[0], d[1]) || 1
  const o = [-d[1] / len, d[0] / len]
  const pts = [add(a, o, wa / 2), add(b, o, wb / 2), add(b, o, -wb / 2), add(a, o, -wa / 2)]
  const body = `<path d="M${pts.map(xy).join(' L')} Z" fill="${fill}" stroke="rgba(6,10,12,.55)" stroke-width="3"/>`
  if (!shine) return body
  const up = o[1] >= 0 ? 1 : -1
  return body + `<path d="M${xy(add(a, o, up * wa * 0.24))} L${xy(add(b, o, up * wb * 0.24))}" stroke="rgba(255,255,255,.2)" stroke-width="${(Math.min(wa, wb) * 0.17).toFixed(1)}"/>`
}
const disc = (c, r, fill, stroke = 'none', width = 0) =>
  `<circle cx="${c[0].toFixed(1)}" cy="${(-c[1]).toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
const line = (pts, stroke, width, extra = '') => `<path d="M${pts.map(xy).join(' L')}" fill="none" stroke="${stroke}" stroke-width="${width}"${extra}/>`
const shape = (pts, fill, stroke = 'rgba(6,10,12,.55)', width = 3) => `<path d="M${pts.map(xy).join(' L')} Z" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`

const DARK = '#262e33', BLACK = '#14191c', SILVER = '#c3cdd1', STEEL = '#8d999e'
const FRAME = 'var(--accent, #5ea89b)'

function wheel(c, R, rim) {
  const tyre = R - rim
  let spokes = ''
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2
    // три перекрещивания: спица выходит из фланца по касательной
    spokes += `M${xy(polar(c, 28, a + (i % 2 ? 1.25 : -1.25)))} L${xy(polar(c, rim - 20, a))} `
  }
  let knobs = ''
  for (let i = 0; i < 64; i++) {
    const a = i / 64 * Math.PI * 2
    knobs += `M${xy(polar(c, R - 5, a))} L${xy(polar(c, R + 2, a))} `
  }
  return `<g class="geo-wheel">
    <path d="${knobs}" stroke="#6f7b80" stroke-width="13" fill="none" stroke-linecap="butt"/>
    ${disc(c, rim + tyre / 2 - 2, 'none', '#343d42', tyre - 6)}
    ${disc(c, R - 6, 'none', '#59656a', 3)}
    ${disc(c, rim + 7, 'none', '#4a555a', 5)}
    ${disc(c, rim - 10, 'none', '#15191b', 26)}
    ${disc(c, rim + 2, 'none', STEEL, 4)}
    ${disc(c, rim - 22, 'none', STEEL, 3)}
    <path d="${spokes}" stroke="rgba(195,205,209,.42)" stroke-width="2.2" fill="none"/>
  </g>`
}

function rotor(c, r) {
  let arms = ''
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2
    arms += line([polar(c, 24, a), polar(c, r - 14, a + 0.55)], STEEL, 7)
  }
  return disc(c, r - 8, 'none', SILVER, 15) + disc(c, r - 8, 'none', BLACK, 4).replace('fill="none"', 'fill="none" stroke-dasharray="4 14"') + arms + disc(c, 27, DARK, STEEL, 3)
}

// суппорт: корпус на ободе ротора под углом angle от оси колеса
function caliper(c, r, angle) {
  const o = [Math.cos(angle), Math.sin(angle)], t = [-o[1], o[0]]
  const m = add(c, o, r - 10)
  const p = (along, out) => add(add(m, t, along), o, out)
  return shape([p(-34, -12), p(34, -12), p(38, 12), p(22, 26), p(-24, 26), p(-38, 12)], DARK, STEEL, 3)
}

// внешняя касательная двух окружностей; side = 1 сверху, -1 снизу
function tangent(c1, r1, c2, r2, side) {
  const d = sub(c2, c1), len = Math.hypot(d[0], d[1])
  const base = Math.atan2(d[1], d[0]) + side * Math.acos((r1 - r2) / len)
  return [polar(c1, r1, base), polar(c2, r2, base)]
}

export function renderBike(r) {
  const L = bikeLayout(r)
  const { g, R, u, n, rear, front, headTop, headBottom, crown, legTop, lowersTop, seat, seatTop, saddle, rim, ringR, largeR, smallR } = L
  const BB = [0, 0]
  const groundY = g.drop - R

  // --- трансмиссия: цепь стоит на средней звезде кассеты
  const cogR = Math.max(smallR, Math.min(largeR, cogRadius(21)))
  const at = (x, y) => [rear[0] + x, rear[1] + y]
  const upper = at(24, -104), lower = at(60, -204)
  const upperR = 24, lowerR = 28
  const top = tangent(rear, cogR, BB, ringR, 1)
  const bottom = tangent(BB, ringR, lower, lowerR, 1)
  const arc = (c, radius, from, to) => Array.from({ length: 13 }, (_, i) => polar(c, radius, (from + (to - from) * i / 12) * Math.PI / 180))
  const deg = (p, c) => Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI
  const ringOut = deg(bottom[0], BB)
  const lowerIn = deg(bottom[1], lower)
  const chainPath = 'M' + [
    top[0],
    ...arc(BB, ringR, deg(top[1], BB), ringOut > deg(top[1], BB) ? ringOut - 360 : ringOut),
    ...arc(lower, lowerR, lowerIn, lowerIn > -160 ? lowerIn - (lowerIn + 160) : lowerIn),
    ...arc(upper, upperR, -12, 100),
    ...arc(rear, cogR, 222, deg(top[0], rear))
  ].map(xy).join(' L')

  const cassette = [1, 0.86, 0.72, 0.6, 0.5, 0.41, 0.33, 0.25].map((k, i) => {
    const rad = smallR + (largeR - smallR) * k
    return disc(rear, rad, i % 2 ? '#2b343a' : '#3a444a', STEEL, 2.5).replace('stroke-width="2.5"', 'stroke-width="2.5" stroke-dasharray="7 5"')
  }).join('') + disc(rear, smallR, DARK, SILVER, 3) + disc(rear, 12, SILVER)

  let spider = ''
  for (let i = 0; i < 4; i++) spider += tube(BB, polar(BB, ringR - 14, i * Math.PI / 2 + 0.6), 30, 14, '#353f45', { shine: false })
  const chainring = disc(BB, ringR - 8, 'none', '#353f45', 15) +
    disc(BB, ringR + 1, 'none', SILVER, 6).replace('stroke-width="6"', 'stroke-width="6" stroke-dasharray="6 6.7"') + spider

  const crankArm = (angle, fill) => {
    const end = polar(BB, DRAW.crank, angle)
    const pedal = shape([[end[0] - 56, end[1] + 9], [end[0] + 56, end[1] + 9], [end[0] + 50, end[1] - 10], [end[0] - 50, end[1] - 10]], DARK, STEEL, 3)
    let pins = ''
    for (const x of [-46, -30, 30, 46]) pins += line([[end[0] + x, end[1] + 9], [end[0] + x, end[1] + 16]], SILVER, 5)
    return tube(BB, end, 40, 25, fill) + pedal + pins + disc(end, 9, SILVER)
  }

  // --- рама
  const dtTop = mix(headBottom, headTop, 0.22)
  const ttFront = mix(headTop, headBottom, 0.2)
  const ttSeat = add(BB, seat, DRAW.seatTube - 52)
  const stayJoin = add(BB, seat, DRAW.seatTube - 128)
  const frame =
    tube(BB, rear, 30, 20, FRAME) +
    tube(stayJoin, rear, 19, 16, FRAME) +
    shape([mix(ttFront, ttSeat, 0.1), ttFront, dtTop, mix(dtTop, BB, 0.13)], FRAME, 'none', 0) +
    tube(ttSeat, ttFront, 33, 42, FRAME) +
    tube(BB, dtTop, 52, 58, FRAME) +
    tube(BB, seatTop, 38, 35, FRAME) +
    tube(headTop, headBottom, 58, 62, FRAME) +
    tube(headBottom, add(headBottom, u, 12), 64, 64, BLACK, { shine: false }) +
    tube(add(headTop, u, -11), headTop, 60, 60, BLACK, { shine: false }) +
    disc(BB, 27, DARK, STEEL, 4) +
    disc(rear, 22, FRAME, 'rgba(6,10,12,.55)', 3)

  // --- вилка: t - вверх по ноге от оси, s - вперёд поперёк неё
  const len = L.legLength, off = g.off
  const f = (t, s) => add(add(front, u, -t), n, s)
  const at2 = (t, s) => xy(f(t, s))
  const lt = Math.min(335, len - 70) // верх штанов
  const part = (d, fill, stroke = '#5d6970', width = 3) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`
  const fork =
    // арка-усилитель перед ногой
    part(`M${at2(lt - 112, 18)} Q${at2(lt - 70, 50)} ${at2(lt - 26, 46)} Q${at2(lt - 10, 44)} ${at2(lt - 10, 22)} Z`, '#1b2125') +
    // верхние трубы: чёрное анодирование
    tube(f(lt, 0), f(len - 8, 0), 36, 36, '#30383d') +
    line([f(lt + 16, 9), f(len - 30, 9)], 'rgba(255,255,255,.4)', 4) +
    // штаны: расширяются к пыльникам, внизу лапка под ось
    part(`M${at2(lt, -28)} L${at2(lt, 28)} Q${at2(lt - 40, 27)} ${at2(lt - 90, 23)} L${at2(44, 21)} Q${at2(16, 27)} ${at2(-8, 22)} Q${at2(-30, 10)} ${at2(-22, -12)} Q${at2(-10, -26)} ${at2(22, -22)} L${at2(lt - 90, -22)} Q${at2(lt - 34, -24)} ${at2(lt, -28)} Z`, '#20272b') +
    line([f(44, 11), f(lt - 24, 14)], 'rgba(255,255,255,.17)', 6) +
    line([f(lt * 0.34, -3), f(lt * 0.76, -3)], FRAME, 9) +
    // грязесъёмники
    tube(f(lt - 2, 0), f(lt + 15, 0), 54, 48, '#0d1113', { shine: false }) +
    line([f(lt + 3, -25), f(lt + 3, 25)], '#6b767d', 3) +
    // корона: одна плавная деталь от штока к ноге
    part(`M${at2(len + 20, -off - 31)} Q${at2(len + 25, -off / 2)} ${at2(len + 22, 16)} Q${at2(len + 20, 27)} ${at2(len + 4, 25)} L${at2(len - 22, 22)} Q${at2(len - 31, 2)} ${at2(len - 20, -20)} Q${at2(len - 13, -off / 2 - 8)} ${at2(len - 24, -off - 28)} Q${at2(len - 28, -off - 34)} ${at2(len + 20, -off - 31)} Z`, '#242c31') +
    line([f(len + 12, -off - 20), f(len + 10, 12)], 'rgba(255,255,255,.18)', 5) +
    tube(f(len + 21, 0), f(len + 33, 0), 27, 22, '#77848b', { shine: false }) +
    // ось и рычаг
    disc(front, 17, '#3a4349', SILVER, 4) + disc(front, 7, BLACK) +
    line([front, f(-4, -34)], SILVER, 7)

  // --- кокпит
  const spacer = add(headTop, u, -31)
  const stemBase = add(headTop, u, -52)
  const clamp = add(stemBase, n, 45)
  const grip = [clamp[0] - 34, clamp[1] + 34]
  const leverPivot = [grip[0] + 34, grip[1] - 4]
  const cockpit =
    tube(add(headTop, u, -11), spacer, 36, 36, STEEL, { shine: false }) +
    tube(spacer, add(headTop, u, -76), 42, 42, DARK) +
    tube(stemBase, clamp, 38, 34, DARK) +
    disc(clamp, 18, DARK, SILVER, 4) +
    line([clamp, [clamp[0] - 14, clamp[1] + 24], grip], '#39444a', 22) +
    line([leverPivot, [leverPivot[0] + 40, leverPivot[1] - 14], [leverPivot[0] + 62, leverPivot[1] - 34]], SILVER, 9) +
    disc(leverPivot, 11, DARK, STEEL, 3) +
    disc(grip, 18, '#55646b', SILVER, 3) + disc(grip, 7, DARK)

  // --- подседел и седло
  const collar = add(seatTop, seat, 34)
  const clampHead = [saddle[0] + 2, saddle[1] - 52]
  const s = (x, y) => [saddle[0] + x, saddle[1] + y]
  const post =
    tube(seatTop, collar, 39, 39, BLACK, { shine: false }) +
    tube(collar, clampHead, 31.6, 31.6, DARK) +
    tube(seatTop, add(seatTop, seat, 8), 44, 44, STEEL, { shine: false }) +
    line([s(-82, -14), s(-46, -38), s(48, -38), s(112, -10)], SILVER, 7) +
    tube(clampHead, [clampHead[0], clampHead[1] + 18], 44, 44, DARK, { shine: false }) +
    `<path d="M${xy(s(-128, 10))} Q${xy(s(-136, -14))} ${xy(s(-92, -16))} Q${xy(s(-20, -22))} ${xy(s(40, -18))} L${xy(s(132, -10))} Q${xy(s(156, 2))} ${xy(s(130, 5))} Q${xy(s(30, -4))} ${xy(s(-30, -2))} Q${xy(s(-86, 12))} ${xy(s(-128, 10))} Z" fill="${BLACK}" stroke="${SILVER}" stroke-width="5"/>`

  // --- гидролинии идут по дальней стороне, рама и вилка их перекрывают
  const frontCaliperAt = polar(front, 92, Math.PI * 0.94)
  const hoses =
    `<path d="M${xy(leverPivot)} Q${xy(add(clamp, n, 150))} ${xy(add(legTop, n, 30))} Q${xy(add(lowersTop, n, -34))} ${xy(frontCaliperAt)}" fill="none" stroke="#0b0f11" stroke-width="7"/>` +
    `<path d="M${xy(leverPivot)} Q${xy(add(headTop, n, 120))} ${xy(mix(dtTop, BB, 0.12))}" fill="none" stroke="#0b0f11" stroke-width="7"/>`

  // --- переключатель: петух, верхний узел, параллелограмм и длинная лапка
  const bolt = at(-14, -36), knuckle = at(-30, -62), pivot = at(8, -94)
  const pulleyWheel = (c, radius) =>
    disc(c, radius - 3, '#1b2124') +
    disc(c, radius, 'none', SILVER, 7).replace('stroke-width="7"', `stroke-width="7" stroke-dasharray="${(radius * 0.26).toFixed(1)} ${(radius * 0.26).toFixed(1)}"`)
  const pc = (x, y) => xy(at(x, y))
  const derailleur =
    shape([at(-9, 6), at(11, 2), at(-2, -40), at(-22, -44), at(-24, -30)], '#3a4349', STEEL) +
    disc(bolt, 11, SILVER, BLACK, 3) +
    // верхний узел и два звена параллелограмма
    tube(bolt, knuckle, 28, 34, '#2b3338') +
    tube([knuckle[0] - 2, knuckle[1] + 6], [pivot[0] - 4, pivot[1] + 16], 17, 17, '#49545a') +
    tube([knuckle[0] - 6, knuckle[1] - 16], [pivot[0] - 16, pivot[1] - 6], 15, 15, '#30383e') +
    disc(knuckle, 19, '#242b30', STEEL, 3) + disc(knuckle, 6, SILVER) +
    pulleyWheel(upper, upperR) + pulleyWheel(lower, lowerR)
  // наружная щека лапки рисуется поверх цепи
  const cage =
    `<path d="M${pc(-4, -82)} Q${pc(24, -82)} ${pc(36, -100)} Q${pc(42, -118)} ${pc(46, -140)} L${pc(72, -196)} Q${pc(78, -216)} ${pc(60, -219)} Q${pc(46, -220)} ${pc(43, -202)} L${pc(22, -140)} Q${pc(14, -120)} ${pc(0, -112)} Q${pc(-18, -100)} ${pc(-4, -82)} Z" fill="#232a2f" stroke="#6b767d" stroke-width="3"/>` +
    line([at(22, -108), at(58, -196)], 'rgba(255,255,255,.16)', 5) +
    // корпус муфты и болты роликов
    disc(pivot, 19, '#2f383e', STEEL, 3) + disc(pivot, 7, SILVER) +
    disc(upper, 7, SILVER, BLACK, 2) + disc(lower, 7, SILVER, BLACK, 2)

  const topY = Math.max(grip[1], saddle[1] + 12) + 60
  const minX = rear[0] - R - 40
  const maxX = front[0] + R + 40
  const height = topY - groundY + 40

  return `<svg class="geo-svg" viewBox="${minX.toFixed(1)} ${(-topY).toFixed(1)} ${(maxX - minX).toFixed(1)} ${height.toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Хардтейл по выбранной геометрии, вид справа">
    ${line([[minX + 20, groundY - 4], [maxX - 20, groundY - 4]], 'rgba(220,232,236,.2)', 4)}
    ${wheel(rear, R, rim)}
    ${wheel(front, R, rim)}
    ${rotor(rear, 90)}${rotor(front, 101.5)}
    ${caliper(front, 101.5, Math.PI * 0.94)}
    ${caliper(rear, 90, Math.PI * 0.32)}
    ${crankArm(Math.PI * 0.6, '#59656b')}
    ${hoses}
    ${fork}
    ${post}
    ${frame}
    ${cassette}
    ${chainring}
    ${derailleur}
    <path d="${chainPath}" fill="none" stroke="${STEEL}" stroke-width="10"/>
    <path d="${chainPath}" fill="none" stroke="${BLACK}" stroke-width="3.5" stroke-dasharray="6 6.7"/>
    ${cage}
    ${crankArm(-Math.PI * 0.4, SILVER)}
    ${disc(BB, 15, DARK, SILVER, 4)}
    ${cockpit}
    <g class="geo-guides" stroke="#e5b95c" stroke-width="4" stroke-dasharray="14 12" opacity=".7">
      ${line([BB, [0, g.stack]], '#e5b95c', 4)}
      ${line([[0, g.stack], headTop], '#e5b95c', 4)}
    </g>
  </svg>`
}
