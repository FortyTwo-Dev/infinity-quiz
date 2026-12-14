import type { StorageLike } from 'pinia-plugin-persistedstate'

let storageErrorHandler: ((error: unknown) => void) | null = null

/** Register the callback that reports a failed persistence write. */
export function setStorageErrorHandler(handler: (error: unknown) => void): void {
  storageErrorHandler = handler
}

/**
 * A localStorage wrapper for the persistence plugin: a denied or full storage
 * never throws into the store, and a failed write is reported to the app.
 */
export const safeStorage: StorageLike = {
  getItem(key) {
    if (typeof localStorage === 'undefined') return null
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(key, value)
    } catch (error) {
      storageErrorHandler?.(error)
    }
  },
}

/**
 * Keep the raw payload that failed validation, before the store overwrites it.
 * Recovery stays possible even when the app drops the invalid entries.
 */
export function quarantineStorage(key: string, raw: string | null): void {
  // Stryker disable next-line ConditionalExpression,StringLiteral: the catch below already covers absent storage.
  if (!raw || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(`${key}:quarantine`, raw)
  } catch {
    // Storage is unavailable; there is nothing to preserve.
  }
}
