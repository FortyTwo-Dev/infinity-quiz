import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import type { Quiz } from '../../types/quiz'
import { installTestPinia, readStorage, setupTestPinia } from './setup'

function createQuiz(overrides: Partial<Quiz> = {}): Quiz {
  return {
    id: 'test-quiz',
    title: 'Test Quiz',
    description: 'Test Description',
    feedbackEnabled: true,
    questions: [
      { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
      { id: 'q2', text: 'Q2', options: ['C', 'D'], correctAnswerIndex: 1 },
    ],
    ...overrides,
  }
}

describe('Quiz session persistence', () => {
  beforeEach(() => {
    vi.useRealTimers()
    setupTestPinia()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('persists skipped/verified questions as plain JSON (no Set)', async () => {
    const quizStore = useQuizStore()
    const sessionStore = useQuizSessionStore()

    quizStore.addQuiz(createQuiz())
    sessionStore.selectQuiz('test-quiz')
    sessionStore.skipQuestion()
    sessionStore.verifiedQuestions['q2'] = true
    await nextTick()

    const raw = readStorage('infinity-quiz-session')
    expect(raw).not.toBeNull()

    const parsed = JSON.parse(raw as string)
    expect(parsed.skippedQuestions).toEqual({ q1: true })
    expect(parsed.verifiedQuestions).toEqual({ q2: true })
    expect(Array.isArray(parsed.skippedQuestions)).toBe(false)
  })

  it('persists every field the store declares', async () => {
    const quizStore = useQuizStore()
    quizStore.addQuiz(
      createQuiz({
        shuffleQuestions: true,
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }),
    )
    const sessionStore = useQuizSessionStore()
    sessionStore.selectQuiz('test-quiz', 'seed-1')
    sessionStore.selectAnswer(0)
    await nextTick()

    const parsed = JSON.parse(readStorage('infinity-quiz-session') as string)
    expect(parsed.currentQuizId).toBe('test-quiz')
    expect(parsed.currentQuestionIndex).toBe(0)
    expect(parsed.selectedAnswers).toEqual({ q1: 0 })
    expect(parsed.skippedQuestions).toEqual({})
    expect(parsed.verifiedQuestions).toEqual({})
    expect(parsed.score).toBe(0)
    expect(parsed.isCompleted).toBe(false)
    expect(parsed.shuffledQuiz).toBeDefined()
    expect(parsed.quizSeed).toBe('seed-1')
    expect(parsed.timeLeft).toBeNull()
  })

  it('rehydrates skipped and verified questions after a reload', async () => {
    const quizStore = useQuizStore()
    const sessionStore = useQuizSessionStore()

    quizStore.addQuiz(createQuiz())
    sessionStore.selectQuiz('test-quiz')
    sessionStore.skipQuestion()
    sessionStore.verifiedQuestions['q1'] = true
    await nextTick()

    // Simulate a page reload: new Pinia instance, same storage
    installTestPinia()

    const reloadedQuizStore = useQuizStore()
    const reloadedSessionStore = useQuizSessionStore()
    reloadedQuizStore.addQuiz(createQuiz())

    expect(reloadedSessionStore.currentQuizId).toBe('test-quiz')
    expect(reloadedSessionStore.skippedQuestions).toEqual({ q1: true })
    expect(reloadedSessionStore.verifiedQuestions).toEqual({ q1: true })
    expect(reloadedSessionStore.skippedCount).toBe(1)
    expect(reloadedSessionStore.verifiedQuestions['q1']).toBe(true)
  })

  it('resumes a per-question timer with the remaining time after reload', async () => {
    vi.useFakeTimers()
    const quizStore = useQuizStore()
    const sessionStore = useQuizSessionStore()

    const timedQuiz = createQuiz({
      questions: [
        { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0, timeLimit: 30 },
      ],
    })

    quizStore.addQuiz(timedQuiz)
    sessionStore.selectQuiz('test-quiz')
    expect(sessionStore.timeLeft).toBe(30)

    vi.advanceTimersByTime(10_000)
    await nextTick()
    expect(sessionStore.timeLeft).toBe(20)

    // Simulate reload
    installTestPinia()
    const reloadedQuizStore = useQuizStore()
    const reloadedSessionStore = useQuizSessionStore()
    reloadedQuizStore.addQuiz(timedQuiz)

    expect(reloadedSessionStore.timeLeft).toBe(20)

    reloadedSessionStore.resumeTimer()

    vi.advanceTimersByTime(1_000)
    expect(reloadedSessionStore.timeLeft).toBe(19)
  })

  it('does not resume the timer when the quiz is already completed', async () => {
    vi.useFakeTimers()
    const quizStore = useQuizStore()
    const sessionStore = useQuizSessionStore()

    quizStore.addQuiz(
      createQuiz({
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0, timeLimit: 30 },
        ],
      }),
    )
    sessionStore.selectQuiz('test-quiz')
    sessionStore.completeQuiz()
    await nextTick()

    installTestPinia()
    const reloadedQuizStore = useQuizStore()
    const reloadedSessionStore = useQuizSessionStore()
    reloadedQuizStore.addQuiz(createQuiz())

    expect(reloadedSessionStore.isCompleted).toBe(true)
    reloadedSessionStore.resumeTimer()
    expect(reloadedSessionStore.timeLeft).toBeNull()
  })

  describe('full reload', () => {
    it('restores a complete in-progress attempt without re-adding the catalogue', async () => {
      vi.useFakeTimers()
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz = createQuiz({
        timeLimit: 60,
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['A', 'B'], correctAnswerIndex: 0 },
        ],
      })

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)
      sessionStore.nextQuestion()
      sessionStore.skipQuestion()
      sessionStore.verifiedQuestions['q3'] = true
      sessionStore.calculateScore()
      vi.advanceTimersByTime(10_000)
      await nextTick()

      expect(sessionStore.timeLeft).toBe(50)
      expect(sessionStore.score).toBe(1)

      // Drop the old interval before the reload; the harness must not keep it.
      vi.clearAllTimers()
      installTestPinia()

      const reloadedQuizStore = useQuizStore()
      const reloadedSessionStore = useQuizSessionStore()

      expect(reloadedQuizStore.quizzes.map((stored) => stored.id)).toEqual(['test-quiz'])
      expect(reloadedSessionStore.currentQuizId).toBe('test-quiz')
      expect(reloadedSessionStore.currentQuestionIndex).toBe(2)
      expect(reloadedSessionStore.selectedAnswers).toEqual({ q1: 0, q2: null })
      expect(reloadedSessionStore.skippedQuestions).toEqual({ q2: true })
      expect(reloadedSessionStore.verifiedQuestions).toEqual({ q3: true })
      expect(reloadedSessionStore.score).toBe(1)
      expect(reloadedSessionStore.timeLeft).toBe(50)
      expect(reloadedSessionStore.isCompleted).toBe(false)

      reloadedSessionStore.resumeTimer()

      expect(vi.getTimerCount()).toBe(1)
      vi.advanceTimersByTime(1_000)
      expect(reloadedSessionStore.timeLeft).toBe(49)
      expect(vi.getTimerCount()).toBe(1)
    })

    it('reloads a completed attempt with the history recorded exactly once', async () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      quizStore.addQuiz(createQuiz())
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)
      sessionStore.nextQuestion()
      sessionStore.selectAnswer(1)
      sessionStore.completeQuiz()
      await nextTick()

      expect(useQuizHistoryStore().results).toHaveLength(1)

      installTestPinia()

      const reloadedQuizStore = useQuizStore()
      const reloadedSessionStore = useQuizSessionStore()
      const reloadedHistoryStore = useQuizHistoryStore()

      expect(reloadedQuizStore.quizzes.map((stored) => stored.id)).toEqual(['test-quiz'])
      expect(reloadedSessionStore.isCompleted).toBe(true)
      expect(reloadedSessionStore.score).toBe(2)
      expect(reloadedHistoryStore.results).toHaveLength(1)
      expect(reloadedHistoryStore.results[0]?.quizId).toBe('test-quiz')
      expect(reloadedHistoryStore.results[0]?.score).toBe(2)
    })

    it('reloads a fractional partial score unchanged', async () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      quizStore.addQuiz(
        createQuiz({
          multipleScoring: 'partial',
          questions: [
            {
              type: 'multiple',
              id: 'm1',
              text: 'Which are prime?',
              options: ['2', '3', '4'],
              correctAnswerIndices: [0, 1],
            },
            {
              type: 'multiple',
              id: 'm2',
              text: 'Which are even?',
              options: ['2', '3', '4'],
              correctAnswerIndices: [2],
            },
          ],
        }),
      )

      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer([0])
      sessionStore.nextQuestion()
      sessionStore.selectAnswer([2])
      sessionStore.completeQuiz()

      expect(sessionStore.score).toBe(1.5)
      await nextTick()

      installTestPinia()

      expect(useQuizSessionStore().score).toBe(1.5)
      expect(useQuizHistoryStore().results.map((result) => result.score)).toEqual([1.5])
    })
  })
})
