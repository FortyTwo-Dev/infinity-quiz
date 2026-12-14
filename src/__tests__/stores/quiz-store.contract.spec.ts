import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { questionBuilder, quizBuilder } from '../support/builders'
import { readStorage, setupTestPinia } from './setup'
import type { Quiz } from '../../types'

const QUIZZES_KEY = 'infinity-quiz-quizzes'

describe('useQuizStore contract', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  describe('getAllCategories', () => {
    it('leaves out a quiz that carries no category', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({ id: 'quiz-1', category: 'Science' }),
        quizBuilder({ id: 'quiz-2' }),
      ]

      expect(store.getAllCategories).toEqual(['Science'])
    })

    it('lists each category once, sorted alphabetically', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({ id: 'quiz-1', category: 'Science' }),
        quizBuilder({ id: 'quiz-2', category: 'Arts' }),
        quizBuilder({ id: 'quiz-3', category: 'Science' }),
      ]

      expect(store.getAllCategories).toEqual(['Arts', 'Science'])
    })
  })

  describe('getAllTags', () => {
    it('lists each tag once, sorted alphabetically', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({ id: 'quiz-1', tags: ['history', 'art'] }),
        quizBuilder({ id: 'quiz-2', tags: ['art'] }),
      ]

      expect(store.getAllTags).toEqual(['art', 'history'])
    })
  })

  describe('searchQuizzes', () => {
    it('matches a category regardless of case', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({ id: 'quiz-1', title: 'Dinosaurs', category: 'Natural Sciences' }),
      ]

      expect(store.searchQuizzes('NATURAL SCIENCES')).toHaveLength(1)
    })

    it('matches a tag regardless of case', () => {
      const store = useQuizStore()
      store.quizzes = [quizBuilder({ id: 'quiz-1', title: 'Verbs', tags: ['Grammar'] })]

      expect(store.searchQuizzes('grammar')).toHaveLength(1)
    })

    it('matches a term present only in the description', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({ id: 'quiz-1', title: 'Geology', description: 'A quiz about volcanoes' }),
      ]

      expect(store.searchQuizzes('volcano')).toHaveLength(1)
    })

    it('returns nothing when no quiz carries the term', () => {
      const store = useQuizStore()
      store.quizzes = [quizBuilder({ id: 'quiz-1', title: 'Geology' })]

      expect(store.searchQuizzes('astronomy')).toHaveLength(0)
    })
  })

  describe('updateQuiz', () => {
    it('updates the matching quiz only', () => {
      const store = useQuizStore()
      store.quizzes = [quizBuilder({ id: 'quiz-1' }), quizBuilder({ id: 'quiz-2' })]

      store.updateQuiz('quiz-1', { title: 'Renamed' })

      expect(store.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-1', 'quiz-2'])
      expect(store.quizzes[0]?.title).toBe('Renamed')
      expect(store.quizzes[1]?.title).toBe('Quiz')
    })

    it('leaves two existing quizzes unchanged when the id is missing', () => {
      const store = useQuizStore()
      const first = quizBuilder({ id: 'quiz-1', title: 'First' })
      const second = quizBuilder({ id: 'quiz-2', title: 'Second' })
      store.quizzes = [first, second]

      store.updateQuiz('missing', { title: 'Renamed' })

      expect(store.quizzes).toEqual([first, second])
    })
  })

  describe('deleteQuiz', () => {
    it('removes only the targeted quiz', () => {
      const store = useQuizStore()
      store.quizzes = [quizBuilder({ id: 'quiz-1' }), quizBuilder({ id: 'quiz-2' })]

      store.deleteQuiz('quiz-1')

      expect(store.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-2'])
    })

    it('keeps both quizzes when the id is missing', () => {
      const store = useQuizStore()
      store.quizzes = [quizBuilder({ id: 'quiz-1' }), quizBuilder({ id: 'quiz-2' })]

      store.deleteQuiz('missing')

      expect(store.quizzes.map((quiz) => quiz.id)).toEqual(['quiz-1', 'quiz-2'])
    })
  })

  describe('duplicateQuiz', () => {
    it('copies the quiz with a new id, a copy title and new question ids', () => {
      const store = useQuizStore()
      store.quizzes = [
        quizBuilder({
          id: 'quiz-1',
          title: 'Capitals',
          questions: [
            questionBuilder({ id: 'question-1' }),
            questionBuilder({ id: 'question-2', text: 'Another question?' }),
          ],
        }),
      ]

      store.duplicateQuiz('quiz-1')

      expect(store.quizzes).toHaveLength(2)
      const copy = store.quizzes.find((quiz) => quiz.id !== 'quiz-1')
      if (!copy) throw new Error('duplicateQuiz did not add a copy')

      expect(copy.id).not.toBe('quiz-1')
      expect(copy.title).toBe('Capitals (Copy)')
      expect(copy.questions).toHaveLength(2)
      expect(copy.questions.map((question) => question.id)).not.toEqual([
        'question-1',
        'question-2',
      ])
    })
  })

  describe('persistence', () => {
    it('persists an added quiz under the quizzes storage key', async () => {
      const store = useQuizStore()
      const quiz = quizBuilder({ id: 'quiz-1', title: 'Capitals' })

      store.addQuiz(quiz)
      await nextTick()

      const raw = readStorage(QUIZZES_KEY)
      expect(raw).not.toBeNull()

      const persisted = JSON.parse(raw ?? '{}') as { quizzes?: Quiz[] }
      expect(persisted.quizzes).toEqual([quiz])
    })
  })
})
