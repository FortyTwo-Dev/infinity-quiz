import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useQuizImportExport } from '../../composables/useQuizImportExport'
import { useQuizStore } from '../../stores'
import { setupTestPinia } from '../stores/setup'

const validQuestion = {
  id: 'q1',
  text: 'Q1',
  options: ['A', 'B'],
  correctAnswerIndex: 0,
}

const validQuiz = {
  id: 'quiz-1',
  title: 'Quiz 1',
  description: 'Description 1',
  questions: [validQuestion],
}

describe('useQuizImportExport', () => {
  beforeEach(() => {
    setupTestPinia()
    // jsdom logs a navigation warning when the download link is clicked; the
    // download itself is asserted through the anchor, not through navigation.
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should start with a clean state', () => {
    const { state } = useQuizImportExport()

    expect(state.value).toEqual({
      jsonData: '',
      error: null,
      successMessage: null,
      isImporting: false,
    })
  })

  describe('importFromJson', () => {
    it('should import a single quiz', () => {
      const { importFromJson, state } = useQuizImportExport()
      const quizStore = useQuizStore()

      const success = importFromJson(JSON.stringify(validQuiz))

      expect(success).toBe(true)
      expect(quizStore.quizzes).toHaveLength(1)
      expect(state.value.error).toBeNull()
      expect(state.value.successMessage).toBe('Quiz imported successfully')
    })

    it('should import an array of quizzes', () => {
      const { importFromJson } = useQuizImportExport()
      const quizStore = useQuizStore()

      const success = importFromJson(JSON.stringify([validQuiz, { ...validQuiz, id: 'quiz-2' }]))

      expect(success).toBe(true)
      expect(quizStore.quizzes).toHaveLength(2)
    })

    it('should set an error for malformed JSON', () => {
      const { importFromJson, state } = useQuizImportExport()
      const quizStore = useQuizStore()

      const success = importFromJson('not valid json')

      expect(success).toBe(false)
      expect(quizStore.quizzes).toHaveLength(0)
      expect(state.value.error).toBe('Invalid JSON')
    })

    it('should reject a quiz with malformed questions', () => {
      const { importFromJson, state } = useQuizImportExport()
      const quizStore = useQuizStore()

      const success = importFromJson(
        JSON.stringify({
          ...validQuiz,
          questions: [{ ...validQuestion, options: 'not-an-array' }],
        }),
      )

      expect(success).toBe(false)
      expect(quizStore.quizzes).toHaveLength(0)
      expect(state.value.error).toBe('Invalid quiz data or duplicate quiz ID')
    })

    it('should clear previous messages before importing', () => {
      const { importFromJson, state } = useQuizImportExport()

      state.value.error = 'stale error'
      importFromJson(JSON.stringify(validQuiz))

      expect(state.value.error).toBeNull()
    })

    it('should clear a previous error and report success', () => {
      const { importFromJson, state } = useQuizImportExport()

      state.value.error = 'stale error'
      const success = importFromJson(JSON.stringify(validQuiz))

      expect(success).toBe(true)
      expect(state.value.error).toBeNull()
      expect(state.value.successMessage).toBe('Quiz imported successfully')
    })
  })

  describe('exportSingleQuiz', () => {
    it('should return the JSON of an existing quiz', () => {
      const quizStore = useQuizStore()
      const { exportSingleQuiz } = useQuizImportExport()

      quizStore.addQuiz(validQuiz)

      expect(JSON.parse(exportSingleQuiz('quiz-1') as string)).toEqual(validQuiz)
    })

    it('should return null for a missing quiz', () => {
      const { exportSingleQuiz } = useQuizImportExport()
      expect(exportSingleQuiz('missing')).toBeNull()
    })
  })

  describe('exportAllQuizzes', () => {
    it('should return the JSON of all quizzes', () => {
      const quizStore = useQuizStore()
      const { exportAllQuizzes } = useQuizImportExport()

      quizStore.addQuiz(validQuiz)
      quizStore.addQuiz({ ...validQuiz, id: 'quiz-2' })

      expect(JSON.parse(exportAllQuizzes())).toHaveLength(2)
    })
  })

  describe('round trip', () => {
    it('should keep the question context through export and import', () => {
      const quizStore = useQuizStore()
      quizStore.addQuiz({
        ...validQuiz,
        questions: [{ ...validQuestion, context: 'Some **context**' }],
      })

      const exported = useQuizImportExport().exportSingleQuiz('quiz-1')
      expect(typeof exported).toBe('string')

      setupTestPinia()

      const success = useQuizImportExport().importFromJson(exported as string)

      expect(success).toBe(true)
      expect(useQuizStore().quizzes[0]?.questions[0]?.context).toBe('Some **context**')
    })
  })

  describe('downloadQuiz', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('should download a single quiz and report success', () => {
      const quizStore = useQuizStore()
      const { downloadQuiz, state } = useQuizImportExport()
      const createElementSpy = vi.spyOn(document, 'createElement')

      quizStore.addQuiz(validQuiz)

      const success = downloadQuiz('quiz-1')

      expect(success).toBe(true)
      expect(state.value.successMessage).toBe('Quiz exported successfully')
      expect(createElementSpy).toHaveBeenCalledWith('a')
    })

    it('should set an error when the quiz is missing', () => {
      const { downloadQuiz, state } = useQuizImportExport()

      expect(downloadQuiz('missing')).toBe(false)
      expect(state.value.error).toBe('Quiz not found')
    })

    it('should sanitize the title into a safe filename', () => {
      const quizStore = useQuizStore()
      const { downloadQuiz } = useQuizImportExport()
      const createElementSpy = vi.spyOn(document, 'createElement')

      quizStore.addQuiz({ ...validQuiz, title: 'My Quiz/Title!' })

      downloadQuiz('quiz-1')

      const anchor = createElementSpy.mock.results[0]?.value as HTMLAnchorElement
      expect(anchor.download).toBe('My_Quiz_Title_.json')
    })
  })

  describe('downloadAllQuizzes', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it('should download all quizzes and report success', () => {
      const quizStore = useQuizStore()
      const { downloadAllQuizzes, state } = useQuizImportExport()
      const createElementSpy = vi.spyOn(document, 'createElement')

      quizStore.addQuiz(validQuiz)

      downloadAllQuizzes()

      expect(state.value.successMessage).toBe('All quizzes exported successfully')
      expect(createElementSpy).toHaveBeenCalledWith('a')
    })

    it('should write a JSON blob named all-quizzes.json and release it', async () => {
      const quizStore = useQuizStore()
      quizStore.addQuiz(validQuiz)
      const { downloadAllQuizzes } = useQuizImportExport()

      let downloaded: string | undefined
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloaded = this.download
      })
      const remove = vi.spyOn(Element.prototype, 'remove').mockImplementation(() => {})
      const append = vi.spyOn(document.body, 'appendChild')

      downloadAllQuizzes()

      const blob = createObjectURL.mock.calls[0]?.[0] as Blob
      expect(blob.type).toBe('application/json')
      expect(JSON.parse(await blob.text())).toHaveLength(1)
      expect(downloaded).toBe('all-quizzes.json')
      expect(append).toHaveBeenCalled()
      expect(click).toHaveBeenCalledTimes(1)
      expect(remove).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
    })
  })

  describe('importSingleQuiz', () => {
    it('should import a valid quiz and clear the input', () => {
      const quizStore = useQuizStore()
      const { importSingleQuiz, state } = useQuizImportExport()

      state.value.jsonData = 'stale'
      const success = importSingleQuiz(JSON.stringify(validQuiz))

      expect(success).toBe(true)
      expect(quizStore.quizzes).toHaveLength(1)
      expect(state.value.successMessage).toBe('Quiz imported successfully')
      expect(state.value.jsonData).toBe('')
      expect(state.value.isImporting).toBe(false)
    })

    it('should set an error for invalid quiz data', () => {
      const { importSingleQuiz, state } = useQuizImportExport()

      const success = importSingleQuiz(JSON.stringify({ id: 'x' }))

      expect(success).toBe(false)
      expect(state.value.error).toBe('Invalid quiz data or duplicate quiz ID')
      expect(state.value.isImporting).toBe(false)
    })

    it('should report an import error and stop the spinner', () => {
      const store = useQuizStore()
      vi.spyOn(store, 'importQuiz').mockImplementation(() => {
        throw new Error('boom')
      })
      const { importSingleQuiz, state } = useQuizImportExport()

      const success = importSingleQuiz(JSON.stringify(validQuiz))

      expect(success).toBe(false)
      expect(state.value.error).toBe('Import error: boom')
      expect(state.value.isImporting).toBe(false)
    })
  })

  describe('importMultipleQuizzes', () => {
    it('should import an array of quizzes', () => {
      const quizStore = useQuizStore()
      const { importMultipleQuizzes, state } = useQuizImportExport()

      const success = importMultipleQuizzes(
        JSON.stringify([validQuiz, { ...validQuiz, id: 'quiz-2' }]),
      )

      expect(success).toBe(true)
      expect(quizStore.quizzes).toHaveLength(2)
      expect(state.value.successMessage).toBe('Quizzes imported successfully')
      expect(state.value.jsonData).toBe('')
      expect(state.value.isImporting).toBe(false)
    })

    it('should set an error when given a single object', () => {
      const { importMultipleQuizzes, state } = useQuizImportExport()

      expect(importMultipleQuizzes(JSON.stringify(validQuiz))).toBe(false)
      expect(state.value.error).toBe('Invalid quiz data or duplicate quiz ID')
    })

    it('should report an import error and stop the spinner', () => {
      const store = useQuizStore()
      vi.spyOn(store, 'importQuizzes').mockImplementation(() => {
        throw new Error('boom')
      })
      const { importMultipleQuizzes, state } = useQuizImportExport()

      expect(importMultipleQuizzes(JSON.stringify([validQuiz]))).toBe(false)
      expect(state.value.error).toBe('Import error: boom')
      expect(state.value.isImporting).toBe(false)
    })
  })

  describe('importFromFile', () => {
    it('should set an error when no file is selected', async () => {
      const { importFromFile, state } = useQuizImportExport()

      const event = { target: { files: [] } } as unknown as Event
      const success = await importFromFile(event)

      expect(success).toBe(false)
      expect(state.value.error).toBe('No file selected')
    })

    it('should survive an input without a files collection', async () => {
      const { importFromFile, state } = useQuizImportExport()

      const event = { target: { files: null, value: '' } } as unknown as Event
      const success = await importFromFile(event)

      expect(success).toBe(false)
      expect(state.value.error).toBe('No file selected')
    })

    it('should import the file content', async () => {
      const quizStore = useQuizStore()
      const { importFromFile, state } = useQuizImportExport()

      const file = new File([JSON.stringify(validQuiz)], 'quiz.json', {
        type: 'application/json',
      })
      const event = { target: { files: [file], value: 'quiz.json' } } as unknown as Event

      const success = await importFromFile(event)

      expect(success).toBe(true)
      expect(quizStore.quizzes).toHaveLength(1)
      expect(state.value.successMessage).toBe('Quiz imported successfully')
    })

    it('should report a file read error', async () => {
      const { importFile, state } = useQuizImportExport()
      const file = { text: () => Promise.reject(new Error('boom')) } as unknown as File

      const success = await importFile(file)

      expect(success).toBe(false)
      expect(state.value.error).toBe('File read error: boom')
    })

    it('should reset the file input after import', async () => {
      const { importFromFile } = useQuizImportExport()

      const file = new File([JSON.stringify(validQuiz)], 'quiz.json', {
        type: 'application/json',
      })
      const input = { files: [file], value: 'quiz.json' }
      const event = { target: input } as unknown as Event

      await importFromFile(event)

      expect(input.value).toBe('')
    })
  })

  describe('validateJSON', () => {
    it('should return true for a valid quiz', () => {
      const { validateJSON } = useQuizImportExport()
      expect(validateJSON(JSON.stringify(validQuiz))).toBe(true)
    })

    it('should return false for malformed JSON', () => {
      const { validateJSON } = useQuizImportExport()
      expect(validateJSON('not json')).toBe(false)
    })
  })

  describe('resource limits', () => {
    const documentByteLimit = 10 * 1024 * 1024

    /**
     * A structurally valid quiz padded with trailing whitespace up to exactly
     * the byte bound. `JSON.parse` accepts the trailing spaces.
     */
    function boundedDocument(): string {
      const document = JSON.stringify(validQuiz)
      const padded = document + ' '.repeat(documentByteLimit - document.length)

      expect(padded).toHaveLength(documentByteLimit)
      return padded
    }

    const atBound = boundedDocument()

    /** A structurally valid quiz whose serialized size exceeds the byte bound. */
    function oversizedDocument(): string {
      const document = JSON.stringify({
        ...validQuiz,
        padding: 'x'.repeat(documentByteLimit),
      })

      expect(document.length).toBeGreaterThan(documentByteLimit)
      return document
    }

    it('rejects an oversized document without changing the catalogue', () => {
      const quizStore = useQuizStore()
      quizStore.addQuiz({ ...validQuiz, id: 'existing-quiz' })
      const { importFromJson, state } = useQuizImportExport()

      const success = importFromJson(oversizedDocument())

      expect(success).toBe(false)
      expect(state.value.error).not.toBeNull()
      expect(quizStore.quizzes.map((quiz) => quiz.id)).toEqual(['existing-quiz'])
    })

    it('names the oversized document error', () => {
      const { importFromJson, state } = useQuizImportExport()

      const success = importFromJson(oversizedDocument())

      expect(success).toBe(false)
      expect(state.value.error).toBe('This document is too large to import')
    })

    it('imports a document of exactly the byte bound', () => {
      const quizStore = useQuizStore()
      const { importFromJson, state } = useQuizImportExport()

      const success = importFromJson(atBound)

      expect(success).toBe(true)
      expect(state.value.error).toBeNull()
      expect(quizStore.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-1'])
    })

    it('validateJSON accepts a document of exactly the byte bound', () => {
      const { validateJSON } = useQuizImportExport()

      expect(validateJSON(atBound)).toBe(true)
    })

    it('reads and imports a file of exactly the byte bound', async () => {
      const quizStore = useQuizStore()
      const { importFile, state } = useQuizImportExport()
      const text = vi.fn<() => Promise<string>>().mockResolvedValue(atBound)
      const file = { size: documentByteLimit, text } as unknown as File

      const success = await importFile(file)

      expect(text).toHaveBeenCalledTimes(1)
      expect(success).toBe(true)
      expect(state.value.error).toBeNull()
      expect(quizStore.quizzes).toHaveLength(1)
    })

    it('rejects an oversized file before reading it', async () => {
      const { importFile, state } = useQuizImportExport()
      const text = vi.fn<() => Promise<string>>()
      const file = { size: documentByteLimit + 1, text } as unknown as File

      const success = await importFile(file)

      expect(success).toBe(false)
      expect(text).not.toHaveBeenCalled()
      expect(state.value.error).not.toBeNull()
    })

    it('names the oversized file error', async () => {
      const { importFile, state } = useQuizImportExport()
      const text = vi.fn<() => Promise<string>>()
      const file = { size: documentByteLimit + 1, text } as unknown as File

      const success = await importFile(file)

      expect(success).toBe(false)
      expect(text).not.toHaveBeenCalled()
      expect(state.value.error).toBe('This file is too large to import')
    })

    it('validateJSON rejects an oversized document', () => {
      const { validateJSON } = useQuizImportExport()

      expect(validateJSON(oversizedDocument())).toBe(false)
    })
  })

  describe('clearMessages', () => {
    it('should reset error and success message', () => {
      const { clearMessages, state } = useQuizImportExport()

      state.value.error = 'err'
      state.value.successMessage = 'ok'
      clearMessages()

      expect(state.value.error).toBeNull()
      expect(state.value.successMessage).toBeNull()
    })
  })
})
