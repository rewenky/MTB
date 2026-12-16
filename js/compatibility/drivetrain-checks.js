// Проверки согласованности трансмиссии и требований SRAM Transmission.
export function runDrivetrainChecks(parts, getEffectiveEcosystem, push) {
  const { frame, crank, cassette, rder, shifter, chain } = parts
      // Проверка чейнлайна
      if (frame && crank) {
        const frameLine = Number(frame.chainline), crankLine = Number(crank.chainline)
        if (frame.chainline === undefined || frame.chainline === null || frame.chainline === '' || crank.chainline === undefined || crank.chainline === null || crank.chainline === '') {
          push('unknown', 'Чейнлайн (Линия цепи)', 'Не хватает значения рекомендованного чейнлайна рамы или фактического чейнлайна системы.')
        } else if (!Number.isFinite(frameLine) || !Number.isFinite(crankLine) || frameLine <= 0 || crankLine <= 0) {
          push('unknown', 'Чейнлайн (Линия цепи)', 'Одно из значений чейнлайна некорректно. Укажи положительное число в миллиметрах.')
        } else {
          const diff = Math.abs(frameLine - crankLine)
          const status = diff <= 2 ? 'ok' : 'warn'
          const note = diff <= 2 ? '' : `(Разница ${diff.toFixed(1)} мм. Проверь рекомендации производителя рамы и системы.)`
          push(status, 'Чейнлайн (Линия цепи)', `Рама: ${frameLine} мм / Система: ${crankLine} мм ${note}`)
        }
      }

      const speedParts = [{ item: cassette, label: 'Кассета' }, { item: rder, label: 'Переключатель' }, { item: shifter, label: 'Манетка' }, { item: chain, label: 'Цепь' }].filter(p => p.item)
      if (speedParts.length >= 2) {
        const withSp = speedParts.filter(p => p.item.speeds), withoutSp = speedParts.filter(p => !p.item.speeds), uniq = [...new Set(withSp.map(p => p.item.speeds))]
        if (uniq.length > 1) push('fail', 'Количество скоростей', `Разные стандарты: ${uniq.join(' / ')}`)
        else if (withoutSp.length > 0) push('unknown', 'Количество скоростей', `Не указано у: ${withoutSp.map(p => p.label).join(', ')}`)
        else if (uniq.length === 1) push('ok', 'Количество скоростей', `Все: ${uniq[0]}-speed`)
      }

      const ecoParts = [{ role: 'crankset', item: crank, label: 'Система' }, { role: 'cassette', item: cassette, label: 'Кассета' }, { role: 'rearDerailleur', item: rder, label: 'Переключатель' }, { role: 'shifter', item: shifter, label: 'Манетка' }, { role: 'chain', item: chain, label: 'Цепь' }].filter(p => p.item)
      if (ecoParts.length >= 2) {
        const normalizedEco = ecoParts.map(p => ({ ...p, eco: getEffectiveEcosystem(p.item) }))
        const withEco = normalizedEco.filter(p => p.eco)
        const withoutEco = normalizedEco.filter(p => !p.eco)
        const uniq = [...new Set(withEco.map(p => p.eco))]
        if (uniq.length > 1) push('fail', 'Семейство групсета', `Разные экосистемы: ${uniq.join(' / ')}`)
        else if (withoutEco.length) push('unknown', 'Семейство групсета', `Нужно уточнить: ${withoutEco.map(p => p.label).join(', ')}`)
        else if (uniq.length === 1) push('ok', 'Семейство групсета', `Все из: ${uniq[0]}`)
      }

      const isSramAxs = item => item && item.ecosystem === 'SRAM Eagle AXS'
      const isSramMechanical = item => item && item.ecosystem === 'SRAM Eagle (механика)'
      if (rder && shifter && (isSramAxs(rder) || isSramMechanical(rder)) && (isSramAxs(shifter) || isSramMechanical(shifter))) {
        if (isSramAxs(rder) !== isSramAxs(shifter)) {
          push('fail', 'Манетка ↔ Переключатель (SRAM Eagle)', 'Механическая манетка и AXS-переключатель (или наоборот) не образуют штатно совместимую пару. Выбери одинаковый тип управления.')
        } else {
          push('ok', 'Манетка ↔ Переключатель (SRAM Eagle)', isSramAxs(rder) ? 'Оба компонента AXS' : 'Оба компонента механические')
        }
      }

      const usesTransmission = ecoParts.some(p => getEffectiveEcosystem(p.item) === 'SRAM Eagle Transmission (T-Type, UDH)')
      if (usesTransmission && frame) {
        if (frame.udh === 'Да') push('ok', 'UDH (Петух) для Transmission', 'Рама поддерживает UDH')
        else if (frame.udh === 'Нет') push('fail', 'UDH (Петух) для Transmission', '❌ SRAM Transmission требует раму с UDH. У этой рамы его нет.')
        else push('unknown', 'UDH (Петух) для Transmission', '❓ Не указано, есть ли UDH на раме')
      }

      // 2. Емкость переключателя (Кассета ↔ Переключатель)
      if (cassette && rder) {
        if (!cassette.range || !rder.maxCassette) {
          push('unknown', 'Максимальная звезда кассеты ↔ Переключатель', 'Не указан диапазон кассеты или максимальный размер звезды для переключателя.')
        } else {
          const rangeMatch = String(cassette.range).match(/(?:-|–)(\d+(?:\.\d+)?)\s*T?$/i) || String(cassette.range).match(/(\d+(?:\.\d+)?)\s*T?$/i)
          const maxCog = rangeMatch ? Number(rangeMatch[1]) : NaN
          const rderNumbers = String(rder.maxCassette).match(/\d+(?:\.\d+)?/g)
          const maxRder = rderNumbers ? Math.max(...rderNumbers.map(Number)) : NaN
          if (!Number.isFinite(maxCog) || maxCog <= 0 || !Number.isFinite(maxRder) || maxRder <= 0) {
            push('unknown', 'Максимальная звезда кассеты ↔ Переключатель', 'Не удалось распознать максимальную звезду кассеты или переключателя. Проверь формат, например 10-51T и 51T.')
          } else {
            push(maxCog <= maxRder ? 'ok' : 'fail', 'Максимальная звезда кассеты ↔ Переключатель', `Макс. звезда кассеты: ${maxCog}T / Переключатель: ${maxRder}T ${maxCog > maxRder ? '(превышен допустимый размер звезды!)' : ''}`)
          }
        }
      }
}
