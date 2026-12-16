// Проверки парных стандартов двух компонентов.
export function runPairChecks(parts, push) {
  const { frame, fork, bb, crank, rBrake, fBrake, rHub, fHub, cassette, fRotor, rRotor, handlebar, stem, headset, rearShock } = parts
      const steerType = v => {
        const value = String(v).trim().toLowerCase()
        if (/^(конус|tapered|1\.5)/.test(value)) return 'tapered'
        if (/^(прямой|straight|1\s*[-/]?\s*1\/8)/.test(value)) return 'straight'
        return null
      }
      const headNorm = v => { const m = String(v).match(/(EC|ZS|IS)/); return m ? m[0] : null; }

      const suspensionValue = frame?.isSuspension
      const isFullSuspension = suspensionValue === true || suspensionValue === 1 || ['true', 'да', 'yes', '1'].includes(String(suspensionValue ?? '').trim().toLowerCase())
      const isHardtail = suspensionValue === false || suspensionValue === 0 || ['false', 'нет', 'no', '0'].includes(String(suspensionValue ?? '').trim().toLowerCase())
      if (frame && isFullSuspension && !rearShock) {
        push('unknown', 'Амортизатор ↔ Рама', 'Для двухподвесной рамы не выбран задний амортизатор.')
      } else if (frame && isHardtail && rearShock) {
        push('fail', 'Амортизатор ↔ Рама', 'Выбран задний амортизатор, но рама отмечена как хардтейл.')
      } else if (frame && rearShock && !isFullSuspension && !isHardtail) {
        push('unknown', 'Амортизатор ↔ Рама', 'Не указано, является ли рама двухподвесной. Уточни тип рамы.')
      }

      const RULES = [
        { name: 'Каретка ↔ Рама', a: frame, fA: 'bb', labelA: 'у рамы: стандарт каретки', b: bb, fB: 'standard', labelB: 'у каретки: стандарт', msg: 'Стандарт каретки не совпадает со стаканом рамы' },
        { name: 'Вал каретки ↔ Система', a: bb, fA: 'spindle', labelA: 'диаметр вала каретки', b: crank, fB: 'spindle', labelB: 'стандарт вала системы', msg: 'Диаметр вала не совпадает' },
        { name: 'Задний тормоз ↔ Рама', a: frame, fA: 'brakeMount', labelA: 'тип крепления тормоза на раме', b: rBrake, fB: 'mount', labelB: 'крепление заднего тормоза', adaptable: true, msg: 'Крепления различаются; проверьте наличие подходящего адаптера' },
        { name: 'Передний тормоз ↔ Вилка', a: fork, fA: 'brakeMount', labelA: 'тип крепления тормоза на вилке', b: fBrake, fB: 'mount', labelB: 'крепление переднего тормоза', adaptable: true, msg: 'Крепления различаются; проверьте наличие подходящего адаптера' },
        { name: 'Задняя втулка ↔ Рама', a: frame, fA: 'rearAxle', labelA: 'стандарт задней оси рамы', b: rHub, fB: 'axle', labelB: 'стандарт оси задней втулки', msg: 'Ось втулки не подходит к дропаутам рамы' },
        { name: 'Передняя втулка ↔ Вилка', a: fork, fA: 'axle', labelA: 'стандарт оси вилки', b: fHub, fB: 'axle', labelB: 'стандарт оси передней втулки', msg: 'Ось втулки не подходит к дропаутам вилки' },
        { name: 'Кассета ↔ Барабан', a: cassette, fA: 'freehub', labelA: 'стандарт барабана кассеты', b: rHub, fB: 'freehub', labelB: 'тип барабана втулки', msg: 'Барабан втулки не подходит для этой кассеты' },
        { name: 'Передний ротор ↔ Втулка', a: fHub, fA: 'rotorMount', labelA: 'тип крепления ротора на передней втулке', b: fRotor, fB: 'mount', labelB: 'крепление переднего ротора', msg: 'Крепление ротора (6-bolt/Center Lock) не совпадает' },
        { name: 'Задний ротор ↔ Втулка', a: rHub, fA: 'rotorMount', labelA: 'тип крепления ротора на задней втулке', b: rRotor, fB: 'mount', labelB: 'крепление заднего ротора', msg: 'Крепление ротора не совпадает' },
        { name: 'Руль ↔ Вынос', a: handlebar, fA: 'clamp', labelA: 'диаметр зажима руля', b: stem, fB: 'barClamp', labelB: 'диаметр зажима выноса', msg: 'Диаметр руля не подходит к выносу' },
        { name: 'Рулевая ↔ Вилка', a: headset, fA: 'steerer', labelA: 'тип штока в рулевой', b: fork, fB: 'steerer', labelB: 'тип штока вилки', norm: steerType, matchStatus: 'info', matchMsg: 'Совпадает общий тип штока. Для подтверждения посадки проверь размеры подшипников и опорного кольца по документации производителей.', msg: 'Шток вилки не подходит к рулевой' },
        { name: 'Рулевая ↔ Рама', a: frame, fA: 'headset', labelA: 'стандарт рулевой в раме', b: headset, fB: 'headsetType', labelB: 'тип рулевой', norm: headNorm, matchStatus: 'info', matchMsg: 'Совпадает общий тип EC/ZS/IS. Точные диаметры верхней и нижней посадок в текущей карточке не описаны — это не полное подтверждение совместимости.', msg: 'Тип рулевой не подходит к раме' },
        { name: 'Длина аморта ↔ Рама', a: frame, fA: 'shockLength', labelA: 'установочная длина амортизатора рамы', b: rearShock, fB: 'length', labelB: 'длина амортизатора', msg: 'Длина амортизатора не совпадает с рамой' },
        { name: 'Ход штока ↔ Рама', a: frame, fA: 'shockStroke', labelA: 'требуемый ход штока рамы', b: rearShock, fB: 'stroke', labelB: 'ход штока амортизатора', msg: 'Ход штока амортизатора не совпадает с рамой' },
        { name: 'Крепление аморта ↔ Рама', a: frame, fA: 'shockMount', labelA: 'тип крепления амортизатора на раме', b: rearShock, fB: 'mount', labelB: 'тип крепления амортизатора', msg: 'Тип крепления амортизатора не совпадает' }
      ]

      const checkRotorThickness = (brake, rotor, label) => {
        if (!brake || !rotor) return
        const max = Number(brake.maxRotorThickness)
        const actual = Number(rotor.thickness)
        const maxMissing = brake.maxRotorThickness === undefined || brake.maxRotorThickness === null || String(brake.maxRotorThickness).trim() === ''
        const actualMissing = rotor.thickness === undefined || rotor.thickness === null || String(rotor.thickness).trim() === ''
        if (maxMissing || actualMissing || !Number.isFinite(max) || max <= 0 || !Number.isFinite(actual) || actual <= 0) {
          push('unknown', label, 'Не хватает корректной максимальной толщины ротора для тормоза и/или фактической толщины ротора. Сверь значения с документацией производителя.')
          return
        }
        push(actual <= max ? 'ok' : 'fail', label, `Толщина ротора: ${actual} мм / Максимум для тормоза: ${max} мм`)
      }
      checkRotorThickness(fBrake, fRotor, 'Толщина переднего ротора ↔ Тормоз')
      checkRotorThickness(rBrake, rRotor, 'Толщина заднего ротора ↔ Тормоз')

      RULES.forEach(r => {
        if (!r.a || !r.b) return
        const rawA = r.a[r.fA], rawB = r.b[r.fB]
        const missing = value => value === undefined || value === null || String(value).trim() === ''
        const missingFields = []
        if (missing(rawA)) missingFields.push(r.labelA || `поле «${r.fA}» первого компонента`)
        if (missing(rawB)) missingFields.push(r.labelB || `поле «${r.fB}» второго компонента`)
        if (missingFields.length) {
          push('unknown', r.name, `Не хватает данных для проверки: ${missingFields.join(' · ')}.`)
          return
        }
        const n = r.norm || (x => x)
        const valA = String(rawA), valB = String(rawB)
        const normA = n(valA), normB = n(valB)
        if (normA === null || normB === null || normA === 'undefined' || normB === 'undefined') {
          push('unknown', r.name, 'Не удалось распознать один из стандартов')
          return
        }
        const ok = normA === normB
        push(ok ? (r.matchStatus || 'ok') : (r.adaptable ? 'warn' : 'fail'), r.name, ok ? (r.matchMsg || `${valA} = ${valB}`) : `${r.msg}: ${valA} против ${valB}`)
      })
}
