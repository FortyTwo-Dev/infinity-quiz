import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import type { Quiz } from '../../types/quiz'
import { parseAndValidateQuizJSON, QuizSchema } from '../../utils/validation'
import { quarantineStorage, safeStorage } from '../../utils/persistence'
import { STORAGE_KEYS } from '../../constants'
import { useNotificationStore } from '../notification-store'

export const useQuizStore = defineStore(
  'quiz',
  () => {
    // State
    const quizzes = ref<Quiz[]>([])

    // Getters
    const getQuizById = computed(() => (id: string) => {
      return quizzes.value.find((q) => q.id === id) ?? null
    })

    const getAllCategories = computed(() => {
      const categories = new Set<string>()
      quizzes.value.forEach((q) => {
        if (q.category) categories.add(q.category)
      })
      return Array.from(categories).sort((a, b) => a.localeCompare(b))
    })

    const getAllTags = computed(() => {
      const tags = new Set<string>()
      quizzes.value.forEach((q) => {
        if (q.tags) q.tags.forEach((tag) => tags.add(tag))
      })
      return Array.from(tags).sort((a, b) => a.localeCompare(b))
    })

    const searchQuizzes = computed(() => (searchTerm: string) => {
      const term = searchTerm.toLowerCase()
      return quizzes.value.filter(
        (q) =>
          q.title.toLowerCase().includes(term) ||
          q.description.toLowerCase().includes(term) ||
          q.category?.toLowerCase().includes(term) ||
          q.tags?.some((tag) => tag.toLowerCase().includes(term)),
      )
    })

    // Actions
    const addQuiz = (quiz: Quiz) => {
      quizzes.value.push(quiz)
    }

    const updateQuiz = (id: string, updatedQuiz: Partial<Quiz>) => {
      const index = quizzes.value.findIndex((q) => q.id === id)
      if (index !== -1) {
        quizzes.value[index] = { ...quizzes.value[index], ...updatedQuiz } as Quiz
      }
    }

    const deleteQuiz = (id: string) => {
      quizzes.value = quizzes.value.filter((q) => q.id !== id)
    }

    const duplicateQuiz = (id: string): Quiz | null => {
      const originalQuiz = getQuizById.value(id)
      if (!originalQuiz) return null

      const duplicatedQuiz: Quiz = {
        ...originalQuiz,
        id: `${originalQuiz.id}-copy-${uuidv4()}`,
        title: `${originalQuiz.title} (Copy)`,
        // A copy must not share nested arrays with its original.
        tags: originalQuiz.tags ? [...originalQuiz.tags] : undefined,
      }

      // Deep copy questions with new IDs and independent arrays.
      duplicatedQuiz.questions = originalQuiz.questions.map((question) => {
        const questionId = `${question.id}-copy-${uuidv4()}`
        if (question.type === 'multiple') {
          return {
            ...question,
            id: questionId,
            options: [...question.options],
            correctAnswerIndices: [...question.correctAnswerIndices],
          }
        }
        if (question.type === 'boolean') {
          return { ...question, id: questionId }
        }
        return { ...question, id: questionId, options: [...question.options] }
      })

      quizzes.value.push(duplicatedQuiz)
      return duplicatedQuiz
    }

    const exportQuiz = (id: string): string | null => {
      const quiz = getQuizById.value(id)
      if (!quiz) return null
      return JSON.stringify(quiz, null, 2)
    }

    const exportAllQuizzes = (): string => {
      return JSON.stringify(quizzes.value, null, 2)
    }

    const importQuiz = (quizData: string): boolean => {
      const parsedQuiz = parseAndValidateQuizJSON(quizData)
      if (parsedQuiz === null || Array.isArray(parsedQuiz)) {
        return false
      }
      if (getQuizById.value(parsedQuiz.id)) {
        return false
      }
      addQuiz(parsedQuiz)
      return true
    }

    const importQuizzes = (quizzesData: string): boolean => {
      const parsedQuizzes = parseAndValidateQuizJSON(quizzesData)
      if (parsedQuizzes === null || !Array.isArray(parsedQuizzes)) {
        return false
      }

      // Reject the whole batch if any id is already present (or duplicated
      // within the payload) to avoid silent duplicate ids.
      const seenIds = new Set(quizzes.value.map((q) => q.id))
      for (const quiz of parsedQuizzes) {
        if (seenIds.has(quiz.id)) {
          return false
        }
        seenIds.add(quiz.id)
      }

      quizzes.value.push(...parsedQuizzes)
      return true
    }

    /**
     * Validate the rehydrated catalogue before a screen trusts it. An invalid
     * entry is dropped and the raw payload is quarantined; the readable quizzes
     * are kept.
     */
    const rehydrate = () => {
      const raw = safeStorage.getItem(STORAGE_KEYS.quizzes)

      if (!Array.isArray(quizzes.value)) {
        quarantineStorage(STORAGE_KEYS.quizzes, raw)
        quizzes.value = []
        useNotificationStore().addNotification(
          'The stored quiz catalogue could not be read and was reset.',
          'error',
        )
        return
      }

      const valid: Quiz[] = []
      let rejected = false
      for (const candidate of quizzes.value) {
        const result = QuizSchema.safeParse(candidate)
        if (result.success) valid.push(result.data)
        else rejected = true
      }

      if (rejected) {
        quarantineStorage(STORAGE_KEYS.quizzes, raw)
        useNotificationStore().addNotification(
          'Some stored quizzes could not be read and were skipped.',
          'error',
        )
      }

      quizzes.value = valid
    }

    return {
      // State
      quizzes,

      // Getters
      getQuizById,
      getAllCategories,
      getAllTags,
      searchQuizzes,

      // Actions
      rehydrate,
      addQuiz,
      updateQuiz,
      deleteQuiz,
      duplicateQuiz,
      exportQuiz,
      exportAllQuizzes,
      importQuiz,
      importQuizzes,
    }
  },
  {
    persist: {
      key: STORAGE_KEYS.quizzes,
      pick: ['quizzes'],
      storage: safeStorage,
      afterHydrate: ({ store }) => (store as unknown as { rehydrate: () => void }).rehydrate(),
    },
  },
)
