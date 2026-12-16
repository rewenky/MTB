import { evaluateCompatibility } from '../compatibility/engine.js'
import { summarizeCompatibility } from '../compatibility/summary.js'

const SLOT_PARTS = {
  selFrame: 'frame', selFork: 'fork', selRearShock: 'rearShock',
  selCrank: 'crank', selBB: 'bb', selCassette: 'cassette',
  selRDer: 'rder', selShifter: 'shifter', selChain: 'chain',
  selFBrake: 'fBrake', selRBrake: 'rBrake', selFHub: 'fHub', selRHub: 'rHub',
  selFRotor: 'fRotor', selRRotor: 'rRotor', selHandlebar: 'handlebar',
  selStem: 'stem', selGrips: 'grips', selHeadset: 'headset',
  selFRim: 'fRim', selRRim: 'rRim', selFTire: 'fTire', selRTire: 'rTire'
}

const SLOT_LABELS = {
  selFrame: 'Рама', selFork: 'Вилка', selRearShock: 'Амортизатор',
  selCrank: 'Система', selBB: 'Каретка', selCassette: 'Кассета',
  selRDer: 'Задний переключатель', selShifter: 'Манетка', selChain: 'Цепь',
  selFBrake: 'Передний тормоз', selRBrake: 'Задний тормоз',
  selFHub: 'Передняя втулка', selRHub: 'Задняя втулка',
  selFRotor: 'Передний ротор', selRRotor: 'Задний ротор',
  selHandlebar: 'Руль', selStem: 'Вынос', selGrips: 'Грипсы', selHeadset: 'Рулевая',
  selFRim: 'Передний обод', selRRim: 'Задний обод', selFTire: 'Передняя покрышка', selRTire: 'Задняя покрышка'
}

const numericValue = value => {
  if (value === null || value === undefined || String(value).trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

export function buildToCompatibilityParts(data = {}) {
  const parts = {}
  for (const [slot, partName] of Object.entries(SLOT_PARTS)) {
    if (data[slot] && typeof data[slot] === 'object') parts[partName] = data[slot]
  }
  return parts
}

export function summarizeBuild(build, getEffectiveEcosystem = () => null) {
  const data = build?.data && typeof build.data === 'object' ? build.data : {}
  const components = Object.values(data).filter(item => item && typeof item === 'object')
  let weight = 0, price = 0, knownWeight = 0, knownPrice = 0
  for (const item of components) {
    const itemWeight = numericValue(item.weight)
    const itemPrice = numericValue(item.price)
    if (itemWeight !== null) { weight += itemWeight; knownWeight++ }
    if (itemPrice !== null) { price += itemPrice; knownPrice++ }
  }
  const compatibility = summarizeCompatibility(evaluateCompatibility(buildToCompatibilityParts(data), getEffectiveEcosystem))
  return {
    componentCount: components.length,
    weightGrams: knownWeight ? weight : null,
    weightKnown: knownWeight,
    weightMissing: components.length - knownWeight,
    priceRub: knownPrice ? price : null,
    priceKnown: knownPrice,
    priceMissing: components.length - knownPrice,
    compatibility: compatibility.counts,
    compatibilityState: compatibility.state
  }
}

export function compareBuilds(first, second) {
  const a = first?.data && typeof first.data === 'object' ? first.data : {}
  const b = second?.data && typeof second.data === 'object' ? second.data : {}
  return Object.keys(SLOT_LABELS).map(slot => {
    const left = a[slot] || null
    const right = b[slot] || null
    const name = item => item ? [item.brand, item.model].filter(Boolean).join(' ').trim() || 'Без названия' : '—'
    return { slot, label: SLOT_LABELS[slot], first: name(left), second: name(right), same: Boolean(left && right && left.id && left.id === right.id), missing: !left || !right }
  }).filter(row => row.first !== '—' || row.second !== '—')
}
