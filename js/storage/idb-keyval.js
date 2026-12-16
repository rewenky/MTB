// Локальная совместимая реализация используемой части idb-keyval API.
// Сохраняет тот же формат IndexedDB: база keyval-store, object store keyval.
const DB_NAME = 'keyval-store'
const STORE_NAME = 'keyval'
let dbPromise

function openDB() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error('IndexedDB недоступна в этом браузере'))
      return
    }
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Не удалось открыть IndexedDB'))
    request.onblocked = () => reject(new Error('Открытие IndexedDB заблокировано другой вкладкой'))
  }).catch(error => {
    dbPromise = undefined
    throw error
  })
  return dbPromise
}

async function requestValue(mode, operation) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode)
    const store = tx.objectStore(STORE_NAME)
    let request
    let result
    try { request = operation(store) } catch (error) { reject(error); return }
    request.onsuccess = () => { result = request.result }
    request.onerror = () => reject(request.error || new Error('Ошибка операции IndexedDB'))
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error || new Error('Ошибка транзакции IndexedDB'))
    tx.onabort = () => reject(tx.error || new Error('Операция IndexedDB отменена'))
  })
}

export const get = key => requestValue('readonly', store => store.get(key))
export const set = (key, value) => requestValue('readwrite', store => store.put(value, key)).then(() => undefined)
export const del = key => requestValue('readwrite', store => store.delete(key)).then(() => undefined)
export const keys = () => requestValue('readonly', store => store.getAllKeys())
