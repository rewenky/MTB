import { RELATIONS } from './dependency-rules.js'

// Карта комплектности и связей компонентов сборки.
// Отсутствующие позиции — подсказки для проверки, а не вердикт о несовместимости.
const GROUPS = [
  { id: 'base', label: 'Основа велосипеда', slots: [['frame', 'Рама'], ['fork', 'Вилка']] },
  { id: 'drivetrain', label: 'Трансмиссия', slots: [['crank', 'Система'], ['bb', 'Каретка'], ['cassette', 'Кассета'], ['rder', 'Переключатель'], ['shifter', 'Манетка'], ['chain', 'Цепь']] },
  { id: 'frontWheel', label: 'Переднее колесо', slots: [['fHub', 'Втулка'], ['fRim', 'Обод'], ['fTire', 'Покрышка']] },
  { id: 'rearWheel', label: 'Заднее колесо', slots: [['rHub', 'Втулка'], ['rRim', 'Обод'], ['rTire', 'Покрышка']] },
  { id: 'frontBrake', label: 'Передний тормоз', slots: [['fBrake', 'Тормоз'], ['fRotor', 'Ротор']] },
  { id: 'rearBrake', label: 'Задний тормоз', slots: [['rBrake', 'Тормоз'], ['rRotor', 'Ротор']] },
  { id: 'cockpit', label: 'Рулевое управление', slots: [['handlebar', 'Руль'], ['stem', 'Вынос'], ['grips', 'Грипсы'], ['headset', 'Рулевая']] }
]

const isFullSuspension = frame => {
  const value = frame?.isSuspension
  return value === true || value === 1 || ['true', 'да', 'yes', '1'].includes(String(value ?? '').trim().toLowerCase())
}

export function getBuildDependencyStatus(parts = {}) {
  const groups = [...GROUPS]
  if (isFullSuspension(parts.frame) || parts.rearShock) {
    groups.push({ id: 'suspension', label: 'Задняя подвеска', slots: [['rearShock', 'Амортизатор']] })
  }
  return groups.flatMap(group => {
    const selected = group.slots.filter(([key]) => Boolean(parts[key]))
    const required = group.id === 'suspension' && isFullSuspension(parts.frame)
    if (!selected.length && !required) return []
    const missing = group.slots.filter(([key]) => !parts[key]).map(([, label]) => label)
    return [{
      id: group.id,
      label: group.label,
      selected: selected.length,
      total: group.slots.length,
      missing,
      complete: missing.length === 0
    }]
  })
}

export function getBuildDependencyGraph(parts = {}) {
  const active = RELATIONS.flatMap(relation => {
    const hasA = Boolean(parts[relation.a])
    const hasB = Boolean(parts[relation.b])
    if (!hasA && !hasB) return []
    return [{
      ...relation,
      selected: hasA && hasB,
      missingKey: hasA ? (hasB ? null : relation.b) : relation.a,
      missingLabel: hasA ? (hasB ? null : relation.bLabel) : relation.aLabel,
      selectedLabel: hasA && hasB ? null : (hasA ? relation.aLabel : relation.bLabel)
    }]
  })
  return {
    active,
    missing: active.filter(relation => !relation.selected),
    resolved: active.filter(relation => relation.selected)
  }
}
