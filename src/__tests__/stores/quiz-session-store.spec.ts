import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import { shuffle } from '../../utils/array-utils'
import type { Quiz } from '../../types/quiz'
import { setupTestPinia } from './setup'

function createFiveQuestionQuiz(): Quiz {
  return {
    id: 'test-quiz',
    title: 'Test Quiz',
    description: 'Test Description',
    questions: Array.from({ length: 5 }, (_, index) => ({
      id: `q${index + 1}`,
      text: `Q${index + 1}`,
      options: ['A', 'B'],
      correctAnswerIndex: 0,
    })),
  }
}

/**
 * Complete the shared five-question quiz with the given answers and reach the
 * history result. Used to assert pass/fail recording around the threshold.
 */
function completeFiveQuestionQuiz(answers: Record<string, number>) {
  const quizStore = useQuizStore()
  const historyStore = useQuizHistoryStore()
  const sessionStore = useQuizSessionStore()

  quizStore.addQuiz(createFiveQuestionQuiz())
  sessionStore.selectQuiz('test-quiz')
  sessionStore.verifiedQuestions = {} // bypass verification lock for the test
  sessionStore.selectedAnswers = answers

  sessionStore.completeQuiz()

  return { sessionStore, historyStore }
}

describe('useQuizSessionStore', () => {
  beforeEach(() => {
    setupTestPinia()
  })
  describe('state', () => {
    it('should initialize with null currentQuizId', () => {
      const store = useQuizSessionStore()
      expect(store.currentQuizId).toBeNull()
    })

    it('should initialize with currentQuestionIndex at 0', () => {
      const store = useQuizSessionStore()
      expect(store.currentQuestionIndex).toBe(0)
    })

    it('should initialize with empty selectedAnswers', () => {
      const store = useQuizSessionStore()
      expect(store.selectedAnswers).toEqual({})
    })

    it('should initialize with score at 0', () => {
      const store = useQuizSessionStore()
      expect(store.score).toBe(0)
    })

    it('should initialize with isCompleted as false', () => {
      const store = useQuizSessionStore()
      expect(store.isCompleted).toBe(false)
    })
  })

  describe('getters', () => {
    it('currentQuiz should return null when currentQuizId is null', () => {
      const store = useQuizSessionStore()
      expect(store.currentQuiz).toBeNull()
    })

    it('currentQuiz should return the quiz when currentQuizId is set', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          {
            id: 'q1',
            text: 'Question 1',
            options: ['A', 'B', 'C'],
            correctAnswerIndex: 0,
          },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.currentQuiz).toEqual(quiz)
    })

    it('currentQuestion should return null when no quiz selected', () => {
      const store = useQuizSessionStore()
      expect(store.currentQuestion).toBeNull()
    })

    it('currentQuestion should return the first question when quiz selected', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          {
            id: 'q1',
            text: 'Question 1',
            options: ['A', 'B', 'C'],
            correctAnswerIndex: 0,
          },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.currentQuestion?.id).toBe('q1')
    })

    it('totalQuestions should return 0 when no quiz selected', () => {
      const store = useQuizSessionStore()
      expect(store.totalQuestions).toBe(0)
    })

    it('totalQuestions should return the number of questions in current quiz', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['C'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.totalQuestions).toBe(3)
    })

    it('progress should return 0 when no questions', () => {
      const store = useQuizSessionStore()
      expect(store.progress).toBe(0)
    })

    it('progress should return 0 when total questions is 0', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.currentQuiz).not.toBeNull()
      expect(sessionStore.totalQuestions).toBe(0)
      expect(sessionStore.progress).toBe(0)
    })

    it('progress should reflect the current question position', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.progress).toBe(50)

      sessionStore.nextQuestion()
      expect(sessionStore.progress).toBe(100)
    })

    it('hasTimer should return false when timeLeft is null', () => {
      const store = useQuizSessionStore()
      expect(store.hasTimer).toBe(false)
    })

    it('skippedCount should return 0 when no questions skipped', () => {
      const store = useQuizSessionStore()
      expect(store.skippedCount).toBe(0)
    })

    it('skippedCount should return correct count when questions skipped', () => {
      const store = useQuizSessionStore()
      store.skippedQuestions = { q1: true, q2: true }
      expect(store.skippedCount).toBe(2)
    })

    it('canSkip should return true when quiz has no maxSkips', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.canSkip).toBe(true)
    })

    it('canSkip should return true when skippedCount < maxSkips', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
        maxSkips: 3,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.skippedQuestions['q1'] = true
      expect(sessionStore.canSkip).toBe(true)
    })

    it('canSkip should return false when skippedCount >= maxSkips', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
        maxSkips: 1,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.skippedQuestions['q1'] = true
      expect(sessionStore.canSkip).toBe(false)
    })

    it('canReview should return false when quiz has no enableReviewMode', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.canReview).toBe(false)
    })

    it('canReview should return true when enableReviewMode is true', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
        enableReviewMode: true,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.canReview).toBe(true)
    })

    it('canReview should return false when enableReviewMode is false', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
        enableReviewMode: false,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.canReview).toBe(false)
    })

    it('hasFeedbackEnabled should return false when quiz has no feedbackEnabled', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.hasFeedbackEnabled).toBe(false)
    })

    it('hasFeedbackEnabled should return true when feedbackEnabled is true', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
        feedbackEnabled: true,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.hasFeedbackEnabled).toBe(true)
    })

    it('isCurrentQuestionVerified should return false when no current question', () => {
      const store = useQuizSessionStore()
      expect(store.isCurrentQuestionVerified).toBe(false)
    })

    it('isCurrentQuestionVerified should return false when question not verified', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.isCurrentQuestionVerified).toBe(false)
    })

    it('isCurrentQuestionVerified should return true when question is verified', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.verifiedQuestions['q1'] = true
      expect(sessionStore.isCurrentQuestionVerified).toBe(true)
    })

    it('canSkipCurrentQuestion should return true when no quiz but can skip', () => {
      const store = useQuizSessionStore()
      expect(store.canSkipCurrentQuestion).toBe(true)
    })

    it('canSkipCurrentQuestion should return true when canSkip and not verified', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.canSkipCurrentQuestion).toBe(true)
    })

    it('canSkipCurrentQuestion should return false when question is verified', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.verifiedQuestions['q1'] = true
      expect(sessionStore.canSkipCurrentQuestion).toBe(false)
    })

    it('getQuestionResults should return empty array when no quiz', () => {
      const store = useQuizSessionStore()
      expect(store.getQuestionResults).toEqual([])
    })

    it('getQuestionResults should return results for all questions', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['C', 'D'], correctAnswerIndex: 1 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)
      sessionStore.nextQuestion()
      sessionStore.selectAnswer(0)

      const results = sessionStore.getQuestionResults
      expect(results).toHaveLength(2)
      expect(results[0]?.isCorrect).toBe(true)
      expect(results[1]?.isCorrect).toBe(false)
    })

    it('getCurrentQuestionTimeLimit should return null when no quiz', () => {
      const store = useQuizSessionStore()
      expect(store.getCurrentQuestionTimeLimit).toBeNull()
    })

    it('getCurrentQuestionTimeLimit should return quiz timeLimit when question has no timeLimit', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
        timeLimit: 60,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.getCurrentQuestionTimeLimit).toBe(60)
    })

    it('getCurrentQuestionTimeLimit should return question timeLimit when defined', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0, timeLimit: 30 }],
        timeLimit: 60,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.getCurrentQuestionTimeLimit).toBe(30)
    })

    it('remainingSkips should return null when quiz has no maxSkips', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.remainingSkips).toBeNull()
    })

    it('remainingSkips should return correct count', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
        maxSkips: 3,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.skippedQuestions['q1'] = true
      expect(sessionStore.remainingSkips).toBe(2)
    })

    it('hasNextQuestion should return false when no quiz selected', () => {
      const store = useQuizSessionStore()
      expect(store.hasNextQuestion).toBe(false)
    })

    it('hasNextQuestion should return true when not on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      expect(sessionStore.hasNextQuestion).toBe(true)
    })

    it('hasNextQuestion should return false when on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.currentQuestionIndex = 1
      expect(sessionStore.hasNextQuestion).toBe(false)
    })

    it('hasPreviousQuestion should return false when on first question', () => {
      const store = useQuizSessionStore()
      expect(store.hasPreviousQuestion).toBe(false)
    })

    it('hasPreviousQuestion should return true when not on first question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.nextQuestion()
      expect(sessionStore.hasPreviousQuestion).toBe(true)
    })
  })

  describe('actions', () => {
    it('selectQuiz should set currentQuizId and reset state', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
      }
      quizStore.addQuiz(quiz)

      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuizId).toBe('test-quiz')
      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.selectedAnswers).toEqual({})
      expect(sessionStore.score).toBe(0)
      expect(sessionStore.isCompleted).toBe(false)
    })

    it('selectQuiz should do nothing when quiz not found', () => {
      const sessionStore = useQuizSessionStore()
      sessionStore.selectQuiz('non-existent')
      expect(sessionStore.currentQuizId).toBeNull()
    })

    it('selectQuiz should shuffle questions when quiz has shuffleQuestions enabled', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['C'], correctAnswerIndex: 0 },
        ],
        shuffleQuestions: true,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.shuffledQuiz).not.toBeNull()
      expect(sessionStore.shuffledQuiz?.questions).toHaveLength(3)
      expect(sessionStore.shuffledQuiz?.questions.map((q: { id: string }) => q.id).sort()).toEqual([
        'q1',
        'q2',
        'q3',
      ])
    })

    it('selectQuiz should not shuffle questions when quiz has shuffleQuestions disabled', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
        shuffleQuestions: false,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.shuffledQuiz).toBeNull()
      expect(sessionStore.currentQuiz).toEqual(quiz)
    })

    it('selectAnswer should record the answer for current question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(1)
      expect(sessionStore.getAnswerForQuestion('q1')).toBe(1)
    })

    it('selectAnswer should not change answer when question is verified', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)
      sessionStore.verifiedQuestions['q1'] = true
      sessionStore.selectAnswer(1)
      expect(sessionStore.getAnswerForQuestion('q1')).toBe(0)
    })

    it('selectAnswer should remove question from skipped set', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.skippedQuestions['q1'] = true
      sessionStore.selectAnswer(0)
      expect(sessionStore.skippedQuestions['q1']).not.toBe(true)
    })

    it('calculateScore should set score to 0 when no answers', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.calculateScore()
      expect(sessionStore.score).toBe(0)
    })

    it('calculateScore should count correct answers', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['C', 'D'], correctAnswerIndex: 1 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      // Select correct answer for q1, wrong for q2
      sessionStore.selectAnswer(0) // correct
      sessionStore.nextQuestion()
      sessionStore.selectAnswer(0) // wrong (correct is 1)

      sessionStore.calculateScore()
      expect(sessionStore.score).toBe(1)
    })

    it('nextQuestion should increment currentQuestionIndex', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuestionIndex).toBe(0)
      sessionStore.nextQuestion()
      expect(sessionStore.currentQuestionIndex).toBe(1)
    })

    it('nextQuestion should not increment when on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.currentQuestionIndex = 0

      sessionStore.nextQuestion()
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })

    it('previousQuestion should decrement currentQuestionIndex', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.nextQuestion()

      expect(sessionStore.currentQuestionIndex).toBe(1)
      sessionStore.previousQuestion()
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })

    it('previousQuestion should not decrement when on first question', () => {
      const store = useQuizSessionStore()
      store.previousQuestion()
      expect(store.currentQuestionIndex).toBe(0)
    })

    it('skipQuestion should return false when no current question', () => {
      const store = useQuizSessionStore()
      expect(store.skipQuestion()).toBe(false)
    })

    it('skipQuestion should return false when maxSkips reached', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
        maxSkips: 1,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.skipQuestion() // Skip first question, uses 1 of 1 skips
      expect(sessionStore.skipQuestion()).toBe(false)
    })

    it('skipQuestion should skip question and move to next when not on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)

      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.skippedQuestions['q1']).not.toBe(true)
      const result = sessionStore.skipQuestion()
      expect(result).toBe(false)
      expect(sessionStore.currentQuestionIndex).toBe(1)
      expect(sessionStore.skippedQuestions['q1']).toBe(true)
      expect(sessionStore.getAnswerForQuestion('q1')).toBeNull()
    })

    it('skipQuestion should complete quiz when on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.isCompleted).toBe(false)
      const result = sessionStore.skipQuestion()
      expect(result).toBe(true)
      expect(sessionStore.isCompleted).toBe(true)
      expect(sessionStore.skippedQuestions['q1']).toBe(true)
    })

    it('goToQuestion should not change index when out of bounds', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      sessionStore.goToQuestion(-1)
      expect(sessionStore.currentQuestionIndex).toBe(0)

      sessionStore.goToQuestion(5)
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })

    it('goToQuestion should change to specified index', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['C'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      sessionStore.goToQuestion(2)
      expect(sessionStore.currentQuestionIndex).toBe(2)
    })

    it('goToQuestion should start timer for question with timeLimit', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0, timeLimit: 30 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0, timeLimit: 45 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      sessionStore.goToQuestion(1)
      expect(sessionStore.currentQuestionIndex).toBe(1)
      expect(sessionStore.getCurrentQuestionTimeLimit).toBe(45)
    })

    it('previousQuestion should start timer for question with timeLimit', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0, timeLimit: 30 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0, timeLimit: 45 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.nextQuestion()

      sessionStore.previousQuestion()
      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.getCurrentQuestionTimeLimit).toBe(30)
    })

    it('completeQuiz should calculate score and set isCompleted to true', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0) // correct

      expect(sessionStore.isCompleted).toBe(false)
      sessionStore.completeQuiz()
      expect(sessionStore.isCompleted).toBe(true)
      expect(sessionStore.score).toBe(1)
    })

    it('completeQuiz should record a pass at the pass threshold (60%)', () => {
      // 3/5 = 60%
      const { sessionStore, historyStore } = completeFiveQuestionQuiz({
        q1: 0,
        q2: 0,
        q3: 0,
        q4: 1,
        q5: 1,
      })

      expect(sessionStore.score).toBe(3)
      expect(historyStore.results[0]?.passed).toBe(true)
    })

    it('completeQuiz should record a failure below the pass threshold', () => {
      // 2/5 = 40%
      const { sessionStore, historyStore } = completeFiveQuestionQuiz({
        q1: 0,
        q2: 0,
        q3: 1,
        q4: 1,
        q5: 1,
      })

      expect(sessionStore.score).toBe(2)
      expect(historyStore.results[0]?.passed).toBe(false)
    })

    it('restartQuiz should reset session state', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [{ id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 }],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)
      sessionStore.nextQuestion()

      sessionStore.restartQuiz()

      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.selectedAnswers).toEqual({})
      expect(sessionStore.score).toBe(0)
      expect(sessionStore.isCompleted).toBe(false)
    })

    it('restartQuiz should do nothing when no quiz selected', () => {
      const sessionStore = useQuizSessionStore()
      sessionStore.restartQuiz()
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })

    it('restartQuiz should reshuffle questions when quiz has shuffleQuestions enabled', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
          { id: 'q3', text: 'Q3', options: ['C'], correctAnswerIndex: 0 },
        ],
        shuffleQuestions: true,
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      sessionStore.restartQuiz()

      expect(sessionStore.shuffledQuiz).not.toBeNull()
      expect(sessionStore.shuffledQuiz?.questions).toHaveLength(3)
      expect(sessionStore.currentQuestionIndex).toBe(0)
    })

    it('backToQuizList should reset all state', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0)

      sessionStore.backToQuizList()

      expect(sessionStore.currentQuizId).toBeNull()
      expect(sessionStore.currentQuestionIndex).toBe(0)
      expect(sessionStore.selectedAnswers).toEqual({})
      expect(sessionStore.score).toBe(0)
      expect(sessionStore.isCompleted).toBe(false)
    })

    it('handleTimerExpiry should move to next question when not on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')

      expect(sessionStore.currentQuestionIndex).toBe(0)
      const result = sessionStore.handleTimerExpiry()
      expect(result).toBe(false)
      expect(sessionStore.currentQuestionIndex).toBe(1)
    })

    it('handleTimerExpiry should complete quiz when on last question', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['B'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.currentQuestionIndex = 1 // Go to last question

      expect(sessionStore.isCompleted).toBe(false)
      const result = sessionStore.handleTimerExpiry()
      expect(result).toBe(true)
      expect(sessionStore.isCompleted).toBe(true)
      expect(sessionStore.currentQuestionIndex).toBe(1)
    })

    it('handleTimerExpiry should nullify current question answer', () => {
      const quizStore = useQuizStore()
      const sessionStore = useQuizSessionStore()

      const quiz: Quiz = {
        id: 'test-quiz',
        title: 'Test Quiz',
        description: 'Test Description',
        questions: [
          { id: 'q1', text: 'Q1', options: ['A', 'B'], correctAnswerIndex: 0 },
          { id: 'q2', text: 'Q2', options: ['C', 'D'], correctAnswerIndex: 0 },
        ],
      }
      quizStore.addQuiz(quiz)
      sessionStore.selectQuiz('test-quiz')
      sessionStore.selectAnswer(0) // Select answer for q1

      expect(sessionStore.getAnswerForQuestion('q1')).toBe(0)
      sessionStore.handleTimerExpiry()
      expect(sessionStore.getAnswerForQuestion('q1')).toBeNull()
    })
  })

  describe('boolean questions', () => {
    function createBooleanQuiz(): Quiz {
      return {
        id: 'boolean-quiz',
        title: 'Boolean quiz',
        description: 'A quiz with true or false questions',
        questions: [
          { type: 'boolean', id: 'b1', text: 'Is the sky blue?', correctAnswer: true },
          { type: 'boolean', id: 'b2', text: 'Is the sun cold?', correctAnswer: false },
        ],
      }
    }

    it('selectAnswer should record a boolean answer', () => {
      useQuizStore().addQuiz(createBooleanQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('boolean-quiz')

      store.selectAnswer(true)

      expect(store.getAnswerForQuestion('b1')).toBe(true)
    })

    it('calculateScore should count a correct boolean answer and score a wrong one as 0', () => {
      useQuizStore().addQuiz(createBooleanQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('boolean-quiz')

      store.selectAnswer(true)
      store.nextQuestion()
      store.selectAnswer(true)

      store.calculateScore()
      expect(store.score).toBe(1)
    })

    it('completeQuiz should count a correct boolean answer', () => {
      useQuizStore().addQuiz(createBooleanQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('boolean-quiz')

      store.selectAnswer(true)
      store.nextQuestion()
      store.selectAnswer(false)
      store.completeQuiz()

      expect(store.isCompleted).toBe(true)
      expect(store.score).toBe(2)
    })

    it('getQuestionResults should expose a boolean answer and its correctness', () => {
      useQuizStore().addQuiz(createBooleanQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('boolean-quiz')

      store.selectAnswer(true)
      store.nextQuestion()
      store.selectAnswer(true)

      const results = store.getQuestionResults
      expect(results[0]).toMatchObject({ userAnswer: true, isCorrect: true, isSkipped: false })
      expect(results[1]).toMatchObject({ userAnswer: true, isCorrect: false })
    })
  })

  describe('multiple questions', () => {
    function multipleQuiz(overrides: Partial<Quiz> = {}): Quiz {
      return {
        id: 'multiple-quiz',
        title: 'Multiple quiz',
        description: 'A quiz with multiple-answer questions',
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
        ...overrides,
      }
    }

    function startMultipleQuiz(overrides: Partial<Quiz> = {}) {
      useQuizStore().addQuiz(multipleQuiz(overrides))
      const store = useQuizSessionStore()
      store.selectQuiz('multiple-quiz')
      return store
    }

    it('selectAnswer should record a number array', () => {
      const store = startMultipleQuiz()

      store.selectAnswer([0, 1])

      expect(store.getAnswerForQuestion('m1')).toEqual([0, 1])
    })

    it('scores a complete set under the default strict mode', () => {
      const store = startMultipleQuiz()

      store.selectAnswer([0, 1])
      store.nextQuestion()
      store.selectAnswer([2])

      store.calculateScore()

      expect(store.score).toBe(2)
    })

    it('scores a partial set as 0 under strict scoring', () => {
      const store = startMultipleQuiz({ multipleScoring: 'strict' })

      store.selectAnswer([0])
      store.nextQuestion()
      store.selectAnswer([2])

      store.calculateScore()

      expect(store.score).toBe(1)
    })

    it('scores an extra selection as 0 under strict scoring', () => {
      const store = startMultipleQuiz()

      store.selectAnswer([0, 1, 2])
      store.nextQuestion()
      store.selectAnswer([2])

      store.calculateScore()

      expect(store.score).toBe(1)
    })

    it('scores a partial set at its proportion under partial scoring', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.selectAnswer([0])
      store.nextQuestion()
      store.selectAnswer([2])

      store.calculateScore()

      expect(store.score).toBe(1.5)
    })

    it('rounds a fractional score to two decimals', () => {
      const store = startMultipleQuiz({
        multipleScoring: 'partial',
        questions: [
          {
            type: 'multiple',
            id: 'm1',
            text: 'Which are prime?',
            options: ['2', '3', '4'],
            correctAnswerIndices: [0, 1, 2],
          },
        ],
      })

      store.selectAnswer([0])

      store.calculateScore()

      expect(store.score).toBe(0.33)
    })

    it('scores a wrong selection as 0 under partial scoring', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.selectAnswer([2])
      store.nextQuestion()
      store.selectAnswer([0])

      store.calculateScore()

      expect(store.score).toBe(0)
    })

    it('scores an unanswered multiple question as 0', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.calculateScore()

      expect(store.score).toBe(0)
    })

    it('never awards credit for a skipped multiple question', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.skipQuestion()
      store.selectAnswer([2])

      expect(store.skippedQuestions['m1']).toBe(true)
      store.calculateScore()
      expect(store.score).toBe(1)
    })

    it('keeps a correct multiple answer at the whole point under partial scoring', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.selectAnswer([1, 0])
      store.nextQuestion()
      store.selectAnswer([2])
      store.completeQuiz()

      expect(store.isCompleted).toBe(true)
      expect(store.score).toBe(2)
    })

    it('reports a partial multiple answer as not fully correct', () => {
      const store = startMultipleQuiz({ multipleScoring: 'partial' })

      store.selectAnswer([0])

      const results = store.getQuestionResults

      expect(results[0]).toMatchObject({
        userAnswer: [0],
        isCorrect: false,
        isSkipped: false,
      })
    })

    it('reports a complete multiple answer as correct', () => {
      const store = startMultipleQuiz()

      store.selectAnswer([0, 1])

      const results = store.getQuestionResults

      expect(results[0]).toMatchObject({ userAnswer: [0, 1], isCorrect: true })
    })
  })

  describe('mutation survivors', () => {
    it('hasTimer should be true once a timer is set', () => {
      const store = useQuizSessionStore()
      store.timeLeft = 10

      expect(store.hasTimer).toBe(true)
    })

    it('remainingSkips should return null without a quiz', () => {
      expect(useQuizSessionStore().remainingSkips).toBeNull()
    })

    it('canReview and hasFeedbackEnabled should stay false without a quiz', () => {
      const store = useQuizSessionStore()

      expect(store.canReview).toBe(false)
      expect(store.hasFeedbackEnabled).toBe(false)
    })

    it('getQuestionResults should mark a skipped question and keep a null answer', () => {
      useQuizStore().addQuiz(createFiveQuestionQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz')
      store.skippedQuestions = { q1: true }

      const results = store.getQuestionResults

      expect(results[0]).toMatchObject({ userAnswer: null, isCorrect: false, isSkipped: true })
      expect(results[1]?.isSkipped).toBe(false)
    })

    it('goToQuestion should accept index 0 and reject the index equal to the length', () => {
      useQuizStore().addQuiz(createFiveQuestionQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz')
      store.goToQuestion(2)

      store.goToQuestion(0)
      expect(store.currentQuestionIndex).toBe(0)

      store.goToQuestion(5)
      expect(store.currentQuestionIndex).toBe(0)
    })

    it('selectQuiz should keep the seed and clear a stale shuffled quiz', () => {
      const quizStore = useQuizStore()
      quizStore.addQuiz({ ...createFiveQuestionQuiz(), shuffleQuestions: true })
      quizStore.addQuiz({ ...createFiveQuestionQuiz(), id: 'plain-quiz' })
      const store = useQuizSessionStore()

      store.selectQuiz('test-quiz', 'seed-1')
      expect(store.quizSeed).toBe('seed-1')
      expect(store.shuffledQuiz).not.toBeNull()

      store.selectQuiz('plain-quiz', 'seed-2')
      expect(store.quizSeed).toBe('seed-2')
      expect(store.shuffledQuiz).toBeNull()
    })

    it('restartQuiz should rebuild the shuffle from its seed', () => {
      const quiz = { ...createFiveQuestionQuiz(), shuffleQuestions: true }
      useQuizStore().addQuiz(quiz)
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz', 'seed-1')
      store.shuffledQuiz = null

      vi.spyOn(Math, 'random').mockReturnValue(0)
      store.restartQuiz()
      vi.restoreAllMocks()

      // The assignment above narrows the property to null; the store action
      // rebuilds it, so read it back through the declared type.
      const shuffled = store.shuffledQuiz as Quiz | null
      expect(shuffled?.questions.map((question) => question.id)).toEqual(
        shuffle(quiz.questions, 'seed-1').map((question) => question.id),
      )
    })

    it('handleTimerExpiry should report a global expiry that completes the quiz', () => {
      useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 5 })
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz')

      expect(store.handleTimerExpiry()).toBe(true)
      expect(store.isCompleted).toBe(true)
    })

    it('handleTimerExpiry should survive without a current question', () => {
      const store = useQuizSessionStore()

      expect(() => store.handleTimerExpiry()).not.toThrow()
      expect(store.isCompleted).toBe(true)
    })

    it('handleTimerExpiry should complete a global timer without a current question', () => {
      useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), questions: [], timeLimit: 5 })
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz')

      expect(store.handleTimerExpiry()).toBe(true)
      expect(store.isCompleted).toBe(true)
    })

    it('restartQuiz should survive a quiz deleted from the catalogue', () => {
      const quizStore = useQuizStore()
      quizStore.addQuiz(createFiveQuestionQuiz())
      const store = useQuizSessionStore()
      store.selectQuiz('test-quiz')
      quizStore.deleteQuiz('test-quiz')

      expect(() => store.restartQuiz()).not.toThrow()
    })

    it('restartQuiz should clear a stale shuffle when the quiz does not shuffle', () => {
      useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), id: 'plain-quiz' })
      const store = useQuizSessionStore()
      store.selectQuiz('plain-quiz')
      store.shuffledQuiz = { ...createFiveQuestionQuiz(), id: 'stale' }

      store.restartQuiz()

      expect(store.shuffledQuiz).toBeNull()
    })

    it('getAnswerForCurrentQuestion should return null without a quiz', () => {
      expect(useQuizSessionStore().getAnswerForCurrentQuestion()).toBeNull()
    })

    describe('timers', () => {
      beforeEach(() => {
        vi.useFakeTimers()
      })

      afterEach(() => {
        vi.useRealTimers()
      })

      it('should complete the attempt when the global timer expires', () => {
        useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 2 })
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')
        expect(store.timeLeft).toBe(2)

        vi.advanceTimersByTime(2000)

        expect(store.isCompleted).toBe(true)
        expect(store.timeLeft).toBeNull()
      })

      it('should move to the next question when a per-question timer expires', () => {
        const quiz = createFiveQuestionQuiz()
        quiz.questions = quiz.questions.map((question) => ({ ...question, timeLimit: 1 }))
        useQuizStore().addQuiz(quiz)
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')
        vi.advanceTimersByTime(1000)

        expect(store.currentQuestionIndex).toBe(1)
        expect(store.selectedAnswers.q1).toBeNull()
      })

      it('should not start a timer for a zero limit', () => {
        useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 0 })
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')

        expect(store.timeLeft).toBeNull()
        expect(vi.getTimerCount()).toBe(0)
      })

      it('should replace the previous timer instead of stacking one', () => {
        useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 10 })
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')
        store.startTimer(5)

        expect(vi.getTimerCount()).toBe(1)
      })

      it('should not resume a completed or empty timer', () => {
        const store = useQuizSessionStore()

        store.timeLeft = null
        store.resumeTimer()
        expect(vi.getTimerCount()).toBe(0)

        store.timeLeft = 5
        store.isCompleted = true
        store.resumeTimer()
        expect(vi.getTimerCount()).toBe(0)
      })

      it('should not resume a timer with no time left', () => {
        const store = useQuizSessionStore()
        store.timeLeft = 0

        store.resumeTimer()

        expect(vi.getTimerCount()).toBe(0)
      })

      it('should restart a per-question timer from its limit', () => {
        const quiz = createFiveQuestionQuiz()
        quiz.questions = quiz.questions.map((question) => ({ ...question, timeLimit: 3 }))
        useQuizStore().addQuiz(quiz)
        const store = useQuizSessionStore()
        store.selectQuiz('test-quiz')
        vi.advanceTimersByTime(1000)
        expect(store.timeLeft).toBe(2)

        store.restartQuiz()

        expect(store.timeLeft).toBe(3)
      })

      it('should restart the global timer from its limit', () => {
        useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 3 })
        const store = useQuizSessionStore()
        store.selectQuiz('test-quiz')
        vi.advanceTimersByTime(1000)
        expect(store.timeLeft).toBe(2)

        store.restartQuiz()

        expect(store.timeLeft).toBe(3)
      })

      it('should keep a global timer running across navigation', () => {
        useQuizStore().addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 10 })
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')
        vi.advanceTimersByTime(1000)
        expect(store.timeLeft).toBe(9)

        store.nextQuestion()
        expect(store.timeLeft).toBe(9)
      })

      it('should clear the previous timer when another quiz is selected', () => {
        const quizStore = useQuizStore()
        quizStore.addQuiz({ ...createFiveQuestionQuiz(), timeLimit: 10 })
        quizStore.addQuiz({ ...createFiveQuestionQuiz(), id: 'no-timer' })
        const store = useQuizSessionStore()

        store.selectQuiz('test-quiz')
        expect(vi.getTimerCount()).toBe(1)

        store.selectQuiz('no-timer')
        expect(store.timeLeft).toBeNull()
        expect(vi.getTimerCount()).toBe(0)
      })
    })
  })

  describe('skip limits', () => {
    function quizWithSkips(maxSkips?: number): Quiz {
      return {
        id: 'skip-quiz',
        title: 'Skip quiz',
        description: 'A quiz used to pin skip limits',
        ...(maxSkips === undefined ? {} : { maxSkips }),
        questions: Array.from({ length: 4 }, (_, index) => ({
          id: `q${index + 1}`,
          text: `Q${index + 1}`,
          options: ['A', 'B'],
          correctAnswerIndex: 0,
        })),
      }
    }

    it('treats an absent maxSkips as unlimited', () => {
      useQuizStore().addQuiz(quizWithSkips())
      const store = useQuizSessionStore()
      store.selectQuiz('skip-quiz')

      expect(store.canSkip).toBe(true)
      expect(store.remainingSkips).toBeNull()
    })

    it('treats maxSkips 0 as no skip allowed', () => {
      useQuizStore().addQuiz(quizWithSkips(0))
      const store = useQuizSessionStore()
      store.selectQuiz('skip-quiz')

      expect(store.canSkip).toBe(false)
      expect(store.remainingSkips).toBe(0)
      expect(store.skipQuestion()).toBe(false)
      expect(store.skippedQuestions).toEqual({})
      expect(store.currentQuestionIndex).toBe(0)
    })

    it('allows exactly maxSkips 2 questions to be skipped', () => {
      useQuizStore().addQuiz(quizWithSkips(2))
      const store = useQuizSessionStore()
      store.selectQuiz('skip-quiz')

      expect(store.canSkip).toBe(true)
      expect(store.remainingSkips).toBe(2)

      store.skipQuestion()
      expect(store.skippedCount).toBe(1)
      expect(store.remainingSkips).toBe(1)

      store.skipQuestion()
      expect(store.skippedCount).toBe(2)
      expect(store.canSkip).toBe(false)
      expect(store.remainingSkips).toBe(0)

      expect(store.skipQuestion()).toBe(false)
      expect(store.skippedCount).toBe(2)
    })

    it('refuses to skip a verified current question even with skips remaining', () => {
      const quiz = quizWithSkips(2)
      quiz.questions = quiz.questions.slice(0, 2)
      useQuizStore().addQuiz(quiz)
      const store = useQuizSessionStore()
      store.selectQuiz('skip-quiz')
      store.verifiedQuestions['q1'] = true

      expect(store.canSkip).toBe(true)
      expect(store.canSkipCurrentQuestion).toBe(false)
      expect(store.skipQuestion()).toBe(false)
      expect(store.skippedQuestions['q1']).not.toBe(true)
      expect(store.currentQuestionIndex).toBe(0)
    })
  })
})
