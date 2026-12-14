import { ref } from 'vue'
import { useQuizStore } from '../stores'
import { validateQuizJSON } from '../utils/validation'
import { IMPORT_LIMITS } from '../constants'

export interface ImportExportState {
  jsonData: string
  error: string | null
  successMessage: string | null
  isImporting: boolean
}

export function useQuizImportExport() {
  const quizStore = useQuizStore()

  // State
  const state = ref<ImportExportState>({
    jsonData: '',
    error: null,
    successMessage: null,
    isImporting: false,
  })

  // Export functions
  const exportSingleQuiz = (quizId: string): string | null => {
    return quizStore.exportQuiz(quizId)
  }

  const exportAllQuizzes = (): string => {
    return quizStore.exportAllQuizzes()
  }

  const downloadQuiz = (quizId: string, filename?: string): boolean => {
    const jsonData = exportSingleQuiz(quizId)
    if (!jsonData) {
      state.value.error = 'Quiz not found'
      return false
    }

    const quiz = quizStore.getQuizById(quizId)
    const name = filename || quiz?.title || 'quiz'
    downloadJSON(jsonData, `${name.replace(/[^a-z0-9]/gi, '_')}.json`)
    state.value.successMessage = 'Quiz exported successfully'
    return true
  }

  const downloadAllQuizzes = (): void => {
    const jsonData = exportAllQuizzes()
    downloadJSON(jsonData, 'all-quizzes.json')
    state.value.successMessage = 'All quizzes exported successfully'
  }

  // Import functions
  const importSingleQuiz = (jsonData: string): boolean => {
    state.value.isImporting = true
    state.value.error = null
    state.value.successMessage = null

    try {
      const success = quizStore.importQuiz(jsonData)
      if (success) {
        state.value.successMessage = 'Quiz imported successfully'
        state.value.jsonData = ''
      } else {
        state.value.error = 'Invalid quiz data or duplicate quiz ID'
      }
      return success
    } catch (err) {
      state.value.error = 'Import error: ' + (err as Error).message
      return false
    } finally {
      state.value.isImporting = false
    }
  }

  const importMultipleQuizzes = (jsonData: string): boolean => {
    state.value.isImporting = true
    state.value.error = null
    state.value.successMessage = null

    try {
      const success = quizStore.importQuizzes(jsonData)
      if (success) {
        state.value.successMessage = 'Quizzes imported successfully'
        state.value.jsonData = ''
      } else {
        state.value.error = 'Invalid quiz data or duplicate quiz ID'
      }
      return success
    } catch (err) {
      state.value.error = 'Import error: ' + (err as Error).message
      return false
    } finally {
      state.value.isImporting = false
    }
  }

  /** Import a JSON document, detecting whether it holds one quiz or several. */
  const importFromJson = (jsonData: string): boolean => {
    clearMessages()

    if (jsonData.length > IMPORT_LIMITS.bytes) {
      state.value.error = 'This document is too large to import'
      return false
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(jsonData)
    } catch {
      state.value.error = 'Invalid JSON'
      return false
    }

    return Array.isArray(parsed) ? importMultipleQuizzes(jsonData) : importSingleQuiz(jsonData)
  }

  /** Read a selected file and import its content. */
  const importFile = async (file: File): Promise<boolean> => {
    if (file.size > IMPORT_LIMITS.bytes) {
      state.value.error = 'This file is too large to import'
      return false
    }

    try {
      const text = await file.text()
      state.value.jsonData = text
      return importFromJson(text)
    } catch (err) {
      state.value.error = 'File read error: ' + (err as Error).message
      return false
    }
  }

  const importFromFile = async (event: Event): Promise<boolean> => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]

    if (!file) {
      state.value.error = 'No file selected'
      return false
    }

    try {
      return await importFile(file)
    } finally {
      // Reset the input so choosing the same file twice fires a change event.
      input.value = ''
    }
  }

  const validateJSON = (jsonData: string): boolean => {
    if (jsonData.length > IMPORT_LIMITS.bytes) return false
    const result = validateQuizJSON(jsonData)
    return result.valid
  }

  const clearMessages = () => {
    state.value.error = null
    state.value.successMessage = null
  }

  return {
    state,
    exportSingleQuiz,
    exportAllQuizzes,
    downloadQuiz,
    downloadAllQuizzes,
    importSingleQuiz,
    importMultipleQuizzes,
    importFromJson,
    importFile,
    importFromFile,
    validateJSON,
    clearMessages,
  }
}

// Helper function for file downloads
function downloadJSON(data: string, filename: string): void {
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
