import { describe, it, expect, beforeEach } from 'vitest'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import type { Quiz } from '../../types/quiz'
import { setupTestPinia } from './setup'

/**
 * QUA-2: completion is exactly once per attempt. Every way of reaching the end
 * of a quiz must record a single history entry, while a restart opens a new
 * attempt that records its own entry.
 */
function createAttemptQuiz(): Quiz {
  return {
    id: 'attempt-quiz',
    title: 'Attempt quiz',
    description: 'A quiz used to pin attempt identity',
    questions: [
      { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
      { id: 'q2', text: 'Q2', options: ['A', 'B'], correctAnswerIndex: 0 },
    ],
  }
}

function startAttempt() {
  const quizStore = useQuizStore()
  const sessionStore = useQuizSessionStore()
  const historyStore = useQuizHistoryStore()

  quizStore.addQuiz(createAttemptQuiz())
  sessionStore.selectQuiz('attempt-quiz')
  sessionStore.selectAnswer(0)

  return { sessionStore, historyStore }
}

describe('completeQuiz records one history entry per attempt', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('records a single result when completeQuiz is activated twice', () => {
    const { sessionStore, historyStore } = startAttempt()

    sessionStore.completeQuiz()
    sessionStore.completeQuiz()

    expect(sessionStore.isCompleted).toBe(true)
    expect(historyStore.results).toHaveLength(1)
    expect(historyStore.results[0]).toMatchObject({ quizId: 'attempt-quiz', totalQuestions: 2 })
  })

  it('records a single result when the timer expiry completes before the click', () => {
    const { sessionStore, historyStore } = startAttempt()
    sessionStore.currentQuestionIndex = 1 // last question: expiry completes the attempt

    sessionStore.handleTimerExpiry()
    sessionStore.completeQuiz()

    expect(sessionStore.isCompleted).toBe(true)
    expect(historyStore.results).toHaveLength(1)
  })

  it('records a single result when skipping the last question completes before the click', () => {
    const { sessionStore, historyStore } = startAttempt()
    sessionStore.currentQuestionIndex = 1

    sessionStore.skipQuestion()
    sessionStore.completeQuiz()

    expect(historyStore.results).toHaveLength(1)
  })

  it('records a second result after a restart, which opens a new attempt', () => {
    const { sessionStore, historyStore } = startAttempt()

    sessionStore.completeQuiz()
    expect(historyStore.results).toHaveLength(1)

    sessionStore.restartQuiz()
    sessionStore.selectAnswer(0)
    sessionStore.completeQuiz()

    expect(historyStore.results).toHaveLength(2)
    expect(historyStore.results.map((result) => result.quizId)).toEqual([
      'attempt-quiz',
      'attempt-quiz',
    ])
  })

  it('ignores a repeated completion after a restart has already completed once', () => {
    const { sessionStore, historyStore } = startAttempt()

    sessionStore.completeQuiz()
    sessionStore.restartQuiz()
    sessionStore.completeQuiz()
    sessionStore.completeQuiz()

    expect(historyStore.results).toHaveLength(2)
  })
})
