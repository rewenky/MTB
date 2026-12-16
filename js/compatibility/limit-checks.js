// Проверки предельных значений рамы, вилки и геометрии установки.
// Отсутствующие или некорректные данные дают unknown, а не ложное подтверждение.
const positiveNumber = value => {
  if (value === undefined || value === null || String(value).trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : null
}

export function runLimitChecks(parts, push) {
  const { frame, fork, crank, fRotor, rRotor, fTire, rTire } = parts

  const checkTireClearance = (support, tire, supportLabel, tireLabel, label) => {
    if (!support || !tire) return
    const maxWidth = positiveNumber(support.maxTireWidth)
    const tireWidth = positiveNumber(tire.width)
    if (maxWidth === null || tireWidth === null) {
      push('unknown', label, `Не хватает корректных данных: максимальная ширина для ${supportLabel.toLowerCase()} и/или фактическая ширина ${tireLabel.toLowerCase()}.`)
      return
    }
    push(tireWidth <= maxWidth ? 'ok' : 'warn', label,
      `Заявленный максимум ${supportLabel.toLowerCase()}: ${maxWidth}" / ширина ${tireLabel.toLowerCase()}: ${tireWidth}". Фактический клиренс зависит от обода, модели покрышки и рекомендаций производителя.`)
  }

  checkTireClearance(fork, fTire, 'вилки', 'передней покрышки', 'Передняя покрышка ↔ Вилка (клиренс)')
  checkTireClearance(frame, rTire, 'рамы', 'задней покрышки', 'Задняя покрышка ↔ Рама (клиренс)')

  if (frame && crank) {
    const maxChainring = positiveNumber(frame.maxChainring)
    const chainring = positiveNumber(crank.chainringSize)
    if (maxChainring === null || chainring === null) {
      push('unknown', 'Звезда ↔ Рама (макс.)', 'Не хватает корректного значения максимальной звезды рамы и/или размера звезды системы.')
    } else {
      push(chainring <= maxChainring ? 'ok' : 'fail', 'Звезда ↔ Рама (макс.)', `Система: ${chainring}T / Рама макс: ${maxChainring}T`)
    }
  }

  const checkRotorLimit = (support, rotor, supportLabel, label) => {
    if (!support || !rotor) return
    const maxRotor = positiveNumber(support.maxRotor)
    const diameter = positiveNumber(rotor.diameter)
    if (maxRotor === null || diameter === null) {
      push('unknown', label, `Не хватает корректного значения максимального диаметра ротора для ${supportLabel.toLowerCase()} и/или диаметра ротора.`)
      return
    }
    push(diameter <= maxRotor ? 'ok' : 'fail', label, `Ротор: ${diameter} мм / Максимум ${supportLabel.toLowerCase()}: ${maxRotor} мм`)
  }

  checkRotorLimit(fork, fRotor, 'вилки', 'Передний ротор ≤ макс. вилки')
  checkRotorLimit(frame, rRotor, 'рамы', 'Задний ротор ≤ макс. рамы')
}
