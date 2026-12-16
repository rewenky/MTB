/** Safe replacement of a selected IndexedDB key set with automatic rollback. */
export function createRestoreService(adapter) {
  const { get, set, del, keys } = adapter || {}
  if (![get, set, del, keys].every(fn => typeof fn === 'function')) {
    throw new TypeError('Restore service requires get, set, del and keys')
  }

  async function replace({ matches, apply, verify }) {
    if (typeof matches !== 'function' || typeof apply !== 'function') {
      throw new TypeError('replace requires matches and apply functions')
    }

    // Snapshot everything before the first mutation. A snapshot failure is safe.
    const beforeKeys = (await keys()).filter(key => matches(key))
    const snapshot = await Promise.all(beforeKeys.map(async key => [key, await get(key)]))
    let mutationStarted = false

    try {
      mutationStarted = true
      for (const key of beforeKeys) await del(key)
      await apply({ get, set, del, keys })
      if (typeof verify === 'function') await verify({ get, keys })
      return { success: true, replaced: beforeKeys.length }
    } catch (error) {
      let rollbackError = null
      if (mutationStarted) {
        try {
          const afterKeys = (await keys()).filter(key => matches(key))
          for (const key of afterKeys) await del(key)
          for (const [key, value] of snapshot) await set(key, value)
        } catch (failure) {
          rollbackError = failure
        }
      }
      if (rollbackError) {
        error.rollbackError = rollbackError
        error.message = `${error.message || 'Restore failed'}; rollback also failed: ${rollbackError.message || rollbackError}`
      }
      throw error
    }
  }

  return { replace }
}
