// Расчёты Geometry Lab. Все длины в миллиметрах, углы в градусах.
export const WHEEL_RADIUS = Object.freeze({ 26: 330, 27.5: 350, 29: 370 })
export const GEO_DEFAULTS = Object.freeze({ reach: 480, stack: 630, hta: 64.5, sta: 77, cs: 437, drop: 30, off: 44, wheel: 29, ring: 32, cogs: '10-52', rpm: 80 })
export const GEO_LIMITS = Object.freeze({
  reach: [380, 560, 5], stack: [540, 700, 5], hta: [60, 72, 0.5], sta: [70, 82, 0.5], cs: [400, 470, 1], drop: [0, 50, 1], off: [30, 56, 1], ring: [20, 42, 1], rpm: [40, 120, 5]
})
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** Приводит ввод к допустимым значениям. Недопустимое заменяется значением по умолчанию. */
export function normalizeGeometry(input = {}) {
  const out = { ...GEO_DEFAULTS }
  for (const [key, [min, max]] of Object.entries(GEO_LIMITS)) {
    const value = Number(input[key])
    if (Number.isFinite(value)) out[key] = clamp(value, min, max)
  }
  out.wheel = WHEEL_RADIUS[Number(input.wheel)] ? Number(input.wheel) : GEO_DEFAULTS.wheel
  const cogs = String(input.cogs || '')
  const match = /^(\d{1,2})-(\d{1,2})$/.exec(cogs)
  out.cogs = match && Number(match[1]) < Number(match[2]) && Number(match[1]) >= 9 && Number(match[2]) <= 56 ? cogs : GEO_DEFAULTS.cogs
  return out
}

/** Базовые расчётные параметры рамы и передаточные числа. */
export function calculateGeometry(input) {
  const g = normalizeGeometry(input)
  const alpha = g.hta * Math.PI / 180
  const radius = WHEEL_RADIUS[g.wheel]
  const rearX = Math.sqrt(g.cs ** 2 - g.drop ** 2)
  const frontX = g.reach + (g.stack - g.drop) / Math.tan(alpha) + g.off / Math.sin(alpha)
  const trail = (radius * Math.cos(alpha) - g.off) / Math.sin(alpha)
  const [small, large] = g.cogs.split('-').map(Number)
  const circumference = 2 * Math.PI * radius / 1000
  const lowRatio = g.ring / large
  const highRatio = g.ring / small
  const speed = ratio => ratio * circumference * g.rpm * 60 / 1000
  return {
    input: g, radius, rearX, frontX,
    wheelbase: frontX + rearX,
    frontCenter: frontX,
    trail,
    stackReach: g.stack / g.reach,
    lowRatio, highRatio,
    lowSpeed: speed(lowRatio), highSpeed: speed(highRatio)
  }
}

/** Sag подвески в процентах. */
export function calculateSag(travel, sag) {
  const t = Number(travel), s = Number(sag)
  if (!(t > 0) || !(s >= 0)) return null
  const percent = s / t * 100
  const band = percent < 20 ? 'low' : percent <= 35 ? 'ok' : 'high'
  return { percent, band }
}

/** Приближённая длина цепи в звеньях по формуле для шага 12,7 мм. */
export const evenLinks = links => Math.ceil(links / 2) * 2

/** Расчётная (нецелая) длина цепи. */
export function estimateChainLinks(chainstay, front, rear) {
  const C = Number(chainstay), a = Number(front), b = Number(rear), pitch = 12.7
  if (!(C > 0) || !(a > 0) || !(b > 0)) return null
  // +2 звена - запас на замок, иначе цепь выйдет короткой
  return 2 * C / pitch + (a + b) / 2 + 2 + (pitch / C) * ((b - a) / (2 * Math.PI)) ** 2
}
