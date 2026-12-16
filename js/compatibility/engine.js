// Оркестратор совместимости. Каждая группа правил находится в отдельном небольшом модуле.
// Чистая функция: не обращается к DOM, IndexedDB или состоянию интерфейса.
import { runPairChecks } from './pair-checks.js'
import { runWheelChecks } from './wheel-checks.js'
import { runLimitChecks } from './limit-checks.js'
import { runDrivetrainChecks } from './drivetrain-checks.js'

export function evaluateCompatibility(parts = {}, getEffectiveEcosystem = () => null) {
  const checks = []
  const push = (status, label, detail) => checks.push({ status, label, detail })

  runPairChecks(parts, push)
  runWheelChecks(parts, push)
  runLimitChecks(parts, push)
  runDrivetrainChecks(parts, getEffectiveEcosystem, push)

  return checks
}
