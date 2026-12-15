import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { quarantineStorage, safeStorage, setStorageErrorHandler } from '../../utils/persistence'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { quizBuilder } from '../support/builders'
import { readStorage, setupTestPinia } from '../stores/setup'

const KEY = 'infinity-quiz-quizzes'

/**
 * Run a callback with no `localStorage` global, then restore whatever was
 * defined before. Used to pin the absent-storage branch.
 */
function withoutLocalStorage(run: () => void): void {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true })
  try {
    run()
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
  }
}

describe('safeStorage', () => {
  const handler = vi.fn<(error: unknown) => void>()

  beforeEach(() => {
    localStorage.clear()
    handler.mockReset()
    setStorageErrorHandler(handler)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    setStorageErrorHandler(() => {})
  })

  describe('getItem', () => {
    it('returns the stored value when the read succeeds', () => {
      localStorage.setItem(KEY, 'value')

      expect(safeStorage.getItem(KEY)).toBe('value')
    })

    it('returns null instead of throwing when the read fails', () => {
      vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
        throw new Error('storage denied')
      })

      expect(safeStorage.getItem(KEY)).toBeNull()
    })

    it('returns null when no storage is available', () => {
      localStorage.setItem(KEY, 'value')

      withoutLocalStorage(() => {
        expect(safeStorage.getItem(KEY)).toBeNull()
      })
    })
  })

  describe('setItem', () => {
    it('writes the value when the storage accepts it', () => {
      safeStorage.setItem(KEY, 'value')

      expect(readStorage(KEY)).toBe('value')
      expect(handler).not.toHaveBeenCalled()
    })

    it('reports a failed write through the handler instead of throwing', () => {
      const error = Object.assign(new Error('quota exceeded'), { name: 'QuotaExceededError' })
      vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
        throw error
      })

      expect(() => safeStorage.setItem(KEY, 'value')).not.toThrow()

      expect(handler).toHaveBeenCalledWith(error)
    })

    it('neither throws nor reports when no storage is available', () => {
      withoutLocalStorage(() => {
        expect(() => safeStorage.setItem(KEY, 'value')).not.toThrow()
      })

      expect(handler).not.toHaveBeenCalled()
    })
  })
})

describe('safeStorage without a registered handler', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('does not throw when the write fails', async () => {
    vi.resetModules()
    const fresh = await import('../../utils/persistence')
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('storage denied')
    })

    expect(() => fresh.safeStorage.setItem(KEY, 'value')).not.toThrow()
  })
})

describe('quarantineStorage', () => {
  const handler = vi.fn<(error: unknown) => void>()

  beforeEach(() => {
    localStorage.clear()
    handler.mockReset()
    setStorageErrorHandler(handler)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    setStorageErrorHandler(() => {})
  })

  it('writes the raw payload under the quarantine key', () => {
    quarantineStorage(KEY, '{"broken":true}')

    expect(readStorage(`${KEY}:quarantine`)).toBe('{"broken":true}')
  })

  it('does nothing for a null payload', () => {
    quarantineStorage(KEY, null)

    expect(readStorage(`${KEY}:quarantine`)).toBeNull()
  })

  it('does nothing for an empty payload', () => {
    quarantineStorage(KEY, '')

    expect(readStorage(`${KEY}:quarantine`)).toBeNull()
  })

  it('never throws when the quarantine write fails', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('storage denied')
    })

    expect(() => quarantineStorage(KEY, '{"broken":true}')).not.toThrow()
  })

  it('never throws when no storage is available', () => {
    withoutLocalStorage(() => {
      expect(() => quarantineStorage(KEY, 'raw')).not.toThrow()
    })
  })
})

describe('store persistence through the safe wrapper', () => {
  const handler = vi.fn<(error: unknown) => void>()

  beforeEach(() => {
    setupTestPinia()
    handler.mockReset()
    setStorageErrorHandler(handler)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    setStorageErrorHandler(() => {})
  })

  it('reports a failed write without failing the catalogue mutation', async () => {
    const quizStore = useQuizStore()
    const error = Object.assign(new Error('quota exceeded'), { name: 'QuotaExceededError' })
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw error
    })

    expect(() => quizStore.addQuiz(quizBuilder({ id: 'quiz-1' }))).not.toThrow()
    await nextTick()

    expect(quizStore.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-1'])
    expect(handler).toHaveBeenCalledWith(error)
  })
})
