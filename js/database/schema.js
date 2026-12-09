// Версия структуры данных MTB Library и безопасная миграция записей.
export const SCHEMA_VERSION = 2
export const FIELD_STATES = Object.freeze(['yes', 'no', 'unknown', 'not_applicable'])

const VALID_STATES = new Set(FIELD_STATES)

export function inferFieldStates(record, fieldsByType = {}) {
  const states = {}
  const existing = record && record.fieldStates && typeof record.fieldStates === 'object'
    ? record.fieldStates
    : {}

  for (const [key, state] of Object.entries(existing)) {
    if (VALID_STATES.has(state)) states[key] = state
  }

  const fields = fieldsByType[record?.type] || []
  for (const field of fields) {
    if (!field?.key || !Array.isArray(field.options)) continue
    if (!field.options.includes('Да') || !field.options.includes('Нет')) continue
    if (states[field.key] === 'not_applicable') continue

    const value = record[field.key]
    if (value === 'Да') states[field.key] = 'yes'
    else if (value === 'Нет') states[field.key] = 'no'
    else if (value === '' || value === null || value === undefined || value === 'Не указано') states[field.key] = 'unknown'
    else if (!states[field.key]) states[field.key] = 'unknown'
  }

  return states
}

export function migrateRecordToV2(record, fieldsByType = {}) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return record
  return {
    ...record,
    schemaVersion: SCHEMA_VERSION,
    fieldStates: inferFieldStates(record, fieldsByType)
  }
}
