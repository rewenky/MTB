// Комплектность сборки: состав узлов и заполненность ключевых технических данных.
// Не оценивает совместимость компонентов — это отдельный движок.
const SLOTS = [
  { key: 'frame', label: 'Рама', group: 'Основа' },
  { key: 'fork', label: 'Вилка', group: 'Основа' },
  { key: 'rearShock', label: 'Амортизатор', group: 'Подвеска', when: 'fullSuspension' },
  { key: 'crank', label: 'Система', group: 'Трансмиссия' },
  { key: 'bb', label: 'Каретка', group: 'Трансмиссия' },
  { key: 'cassette', label: 'Кассета', group: 'Трансмиссия' },
  { key: 'rder', label: 'Переключатель', group: 'Трансмиссия' },
  { key: 'shifter', label: 'Манетка', group: 'Трансмиссия' },
  { key: 'chain', label: 'Цепь', group: 'Трансмиссия' },
  { key: 'fBrake', label: 'Передний тормоз', group: 'Тормоза' },
  { key: 'rBrake', label: 'Задний тормоз', group: 'Тормоза' },
  { key: 'fRotor', label: 'Передний ротор', group: 'Тормоза' },
  { key: 'rRotor', label: 'Задний ротор', group: 'Тормоза' },
  { key: 'fHub', label: 'Передняя втулка', group: 'Колёса' },
  { key: 'rHub', label: 'Задняя втулка', group: 'Колёса' },
  { key: 'fRim', label: 'Передний обод', group: 'Колёса' },
  { key: 'rRim', label: 'Задний обод', group: 'Колёса' },
  { key: 'fTire', label: 'Передняя покрышка', group: 'Колёса' },
  { key: 'rTire', label: 'Задняя покрышка', group: 'Колёса' },
  { key: 'handlebar', label: 'Руль', group: 'Кокпит' },
  { key: 'stem', label: 'Вынос', group: 'Кокпит' },
  { key: 'grips', label: 'Грипсы', group: 'Кокпит' },
  { key: 'headset', label: 'Рулевая', group: 'Кокпит' }
]

// Только параметры, непосредственно влияющие на основные проверки посадки/стандартов.
// Описательные поля, вес и цена не влияют на техническую заполненность.
const REQUIRED_FIELDS = {
  frame: ['wheelSize', 'headset', 'bb', 'rearAxle', 'brakeMount', 'isSuspension'],
  fork: ['wheelSize', 'steerer', 'travel', 'axle', 'brakeMount'],
  rearShock: ['length', 'stroke', 'mount'],
  crank: ['speeds', 'spindle', 'chainringSize'],
  bb: ['standard', 'spindle'],
  cassette: ['speeds', 'freehub', 'range'],
  rder: ['speeds', 'maxCassette'],
  shifter: ['speeds'],
  chain: ['speeds'],
  fBrake: ['mount', 'brakeType'],
  rBrake: ['mount', 'brakeType'],
  fRotor: ['diameter', 'mount'],
  rRotor: ['diameter', 'mount'],
  fHub: ['axle'],
  rHub: ['axle', 'freehub'],
  fRim: ['wheelSize', 'innerWidth'],
  rRim: ['wheelSize', 'innerWidth'],
  fTire: ['width'],
  rTire: ['width'],
  handlebar: ['clamp'],
  stem: ['barClamp'],
  headset: ['headsetType', 'steerer']
}

const GROUP_LABELS = { 'Основа': 'Основа велосипеда', 'Подвеска': 'Задняя подвеска', 'Трансмиссия': 'Трансмиссия', 'Тормоза': 'Тормоза', 'Колёса': 'Колёса', 'Кокпит': 'Кокпит' }

const FIELD_LABELS = {
  wheelSize: 'размер колёс', headset: 'стандарт рулевой', bb: 'стандарт каретки', rearAxle: 'задняя ось',
  brakeMount: 'крепление тормоза', isSuspension: 'тип подвески', steerer: 'тип штока', travel: 'ход вилки', axle: 'ось',
  length: 'длина амортизатора', stroke: 'ход амортизатора', mount: 'крепление', speeds: 'число скоростей', spindle: 'тип вала',
  chainringSize: 'размер звезды', standard: 'стандарт каретки', freehub: 'тип барабана', range: 'диапазон кассеты',
  maxCassette: 'максимальная звезда', maxChainring: 'максимальная звезда рамы', maxTireWidth: 'максимальная ширина покрышки', maxRotor: 'максимальный диаметр ротора', maxRotorThickness: 'максимальная толщина ротора', thickness: 'толщина ротора', brakeType: 'тип тормоза', diameter: 'диаметр ротора', rotorMount: 'крепление ротора',
  innerWidth: 'внутренняя ширина обода', width: 'ширина покрышки', clamp: 'диаметр зажима руля', barClamp: 'диаметр зажима выноса',
  headsetType: 'тип рулевой'
}

const isFullSuspension = frame => {
  const value = frame?.isSuspension
  return value === true || value === 1 || ['true', 'да', 'yes', '1'].includes(String(value ?? '').trim().toLowerCase())
}
const hasValue = value => value !== undefined && value !== null && String(value).trim() !== ''

export function getBuildCompleteness(parts = {}) {
  const fullSuspension = isFullSuspension(parts.frame)
  const slots = SLOTS.filter(slot => slot.when !== 'fullSuspension' || fullSuspension || Boolean(parts.rearShock))
  const selected = slots.filter(slot => Boolean(parts[slot.key]))
  const missing = slots.filter(slot => !parts[slot.key])
  const dataGaps = []

  for (const slot of selected) {
    const fields = [...(REQUIRED_FIELDS[slot.key] || [])]
    if (slot.key === 'frame') {
      if (parts.crank) fields.push('maxChainring')
      if (parts.fTire || parts.rTire) fields.push('maxTireWidth')
      if (parts.fRotor || parts.rRotor) fields.push('maxRotor')
    }
    if (slot.key === 'fork') {
      if (parts.fTire) fields.push('maxTireWidth')
      if (parts.fRotor) fields.push('maxRotor')
    }
    if (slot.key === 'fBrake' && parts.fRotor) fields.push('maxRotorThickness')
    if (slot.key === 'rBrake' && parts.rRotor) fields.push('maxRotorThickness')
    if (slot.key === 'fRotor' && parts.fBrake) fields.push('thickness')
    if (slot.key === 'rRotor' && parts.rBrake) fields.push('thickness')
    if (slot.key === 'fHub' && parts.fRotor) fields.push('rotorMount')
    if (slot.key === 'rHub' && parts.rRotor) fields.push('rotorMount')
    for (const field of fields) {
      const value = parts[slot.key]?.[field]
      // Boolean false is a valid, explicit value (e.g. hardtail frame).
      if (!hasValue(value) && !(field === 'isSuspension' && value === false)) {
        dataGaps.push({ key: slot.key, label: slot.label, field, fieldLabel: FIELD_LABELS[field] || field })
      }
    }
  }

  const total = slots.length
  const selectedCount = selected.length
  const percent = total ? Math.round(selectedCount / total * 100) : 0
  const groups = [...new Set(slots.map(slot => slot.group))].map(group => {
    const groupSlots = slots.filter(slot => slot.group === group)
    const groupSelected = groupSlots.filter(slot => Boolean(parts[slot.key]))
    return {
      id: group,
      label: GROUP_LABELS[group] || group,
      selected: groupSelected.length,
      total: groupSlots.length,
      missing: groupSlots.filter(slot => !parts[slot.key]).map(slot => slot.label),
      complete: groupSelected.length === groupSlots.length
    }
  })

  return {
    total,
    selected: selectedCount,
    missing,
    dataGaps,
    percent,
    groups,
    componentComplete: missing.length === 0,
    dataComplete: dataGaps.length === 0,
    ready: missing.length === 0 && dataGaps.length === 0,
    fullSuspension
  }
}
