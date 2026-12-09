import test from 'node:test'
import assert from 'node:assert/strict'
import { FIELDS } from '../data/catalog.js'
import { SCHEMA_VERSION, inferFieldStates, migrateRecordToV2 } from './schema.js'

test('schema version is 2', () => {
  assert.equal(SCHEMA_VERSION, 2)
})

test('explicit yes and no values map to semantic states', () => {
  const yes = migrateRecordToV2({ id: 'rim1', type: 'rim', tubelessReady: 'Да' }, FIELDS)
  const no = migrateRecordToV2({ id: 'rim2', type: 'rim', tubelessReady: 'Нет' }, FIELDS)
  assert.equal(yes.fieldStates.tubelessReady, 'yes')
  assert.equal(no.fieldStates.tubelessReady, 'no')
})

test('empty and unspecified binary fields map to unknown', () => {
  const empty = migrateRecordToV2({ id: 'frame1', type: 'frame', udh: '' }, FIELDS)
  const unspecified = migrateRecordToV2({ id: 'frame2', type: 'frame', udh: 'Не указано' }, FIELDS)
  assert.equal(empty.fieldStates.udh, 'unknown')
  assert.equal(unspecified.fieldStates.udh, 'unknown')
})

test('not applicable state is preserved', () => {
  const states = inferFieldStates({ id: 'frame3', type: 'frame', udh: 'Да', fieldStates: { udh: 'not_applicable' } }, FIELDS)
  assert.equal(states.udh, 'not_applicable')
})

test('migration preserves original component values and adds schema metadata', () => {
  const source = { id: 'rim4', type: 'rim', brand: 'Example', tubelessReady: 'Нет', customField: 'keep-me' }
  const migrated = migrateRecordToV2(source, FIELDS)
  assert.equal(migrated.brand, 'Example')
  assert.equal(migrated.tubelessReady, 'Нет')
  assert.equal(migrated.customField, 'keep-me')
  assert.equal(migrated.schemaVersion, 2)
  assert.equal(migrated.fieldStates.tubelessReady, 'no')
})
