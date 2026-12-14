import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import type { Quiz } from '../../types/quiz'
import { setupTestPinia } from './setup'

describe('Quiz Timer Integration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setupTestPinia()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('timer expiry with session', () => {
    it('should move to next question when timer expires and there are more questions', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['C'], correctAnswerIndex: 0 },
        ],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuestionIndex).toBe(0)

      // Start timer for 1 second
      sessionStore.startTimer(1)

      // Advance time
      vi.advanceTimersByTime(1000)

      // Should have moved to next question
      expect(sessionStore.currentQuestionIndex).toBe(1)
    })

    it('should complete quiz when timer expires on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.currentQuestionIndex = 1 // Go to last question

      expect(sessionStore.isCompleted).toBe(false)

      // Start timer for 1 second
      sessionStore.startTimer(1)

      // Advance time
      vi.advanceTimersByTime(1000)

      // Should have completed the quiz
      expect(sessionStore.isCompleted).toBe(true)
    })

    it('should nullify answer when timer expires', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['C'], correctAnswerIndex: 0 },
        ],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0) // Select answer for q1

      expect(sessionStore.getAnswerForQuestion('q1')).toBe(0)

      // Start timer for 1 second
      sessionStore.startTimer(1)

      // Advance time
      vi.advanceTimersByTime(1000)

      // Answer should be nullified
      expect(sessionStore.getAnswerForQuestion('q1')).toBeNull()
      // Should have moved to next question
      expect(sessionStore.currentQuestionIndex).toBe(1)
    })

    it('should continue timer on next question if it has a time limit', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0, timeLimit: 1 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0, timeLimit: 5 },
        ],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuestionIndex).toBe(0)

      // Start timer for first question (1 second)
      sessionStore.startTimer(1)

      // Advance time to trigger expiry
      vi.advanceTimersByTime(1000)

      // Should have moved to next question
      expect(sessionStore.currentQuestionIndex).toBe(1)

      // Timer should have been restarted for the next question (with its 5 second limit)
      // (we can't easily check if a new interval was created, but we can check timeLeft)
      expect(sessionStore.timeLeft).toBe(5)
    })

    it('should complete quiz when global timer expires', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test',
        timeLimit: 10, // Global time limit
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.isCompleted).toBe(false)

      // Start timer with global timeLimit
      sessionStore.startTimer(1)

      // Advance time to trigger expiry
      vi.advanceTimersByTime(1000)

      // Should have completed the quiz (global timer expired)
      expect(sessionStore.isCompleted).toBe(true)
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })
  })

  describe('timer precedence', () => {
    function selectMixedLimitQuiz(firstQuestionTimeLimit?: number) {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()
      const firstQuestion: Quiz['questions'][number] = {
        id: 'q1',
        text: 'Q1',
        options: ['A'],
        correctAnswerIndex: 0,
        ...(firstQuestionTimeLimit === undefined ? {} : { timeLimit: firstQuestionTimeLimit }),
      }
      const quiz: Quiz = {
        id: 'mixed-limits',
        title: 'Mixed limits',
        description: 'Global and per-question limits',
        timeLimit: 60,
        questions: [firstQuestion, { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 }],
      }

      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('mixed-limits')

      return sessionStore
    }

    it('prefers the first question limit over the global limit on selection', () => {
      const sessionStore = selectMixedLimitQuiz(30)

      expect(sessionStore.timeLeft).toBe(30)
    })

    it('prefers the first question limit over the global limit on restart', () => {
      const sessionStore = selectMixedLimitQuiz(30)

      sessionStore.restartQuiz()

      expect(sessionStore.timeLeft).toBe(30)
    })

    it('falls back to the global limit on selection without a question limit', () => {
      const sessionStore = selectMixedLimitQuiz()

      expect(sessionStore.timeLeft).toBe(60)
    })

    it('falls back to the global limit on restart without a question limit', () => {
      const sessionStore = selectMixedLimitQuiz()

      sessionStore.restartQuiz()

      expect(sessionStore.timeLeft).toBe(60)
    })
  })
})
