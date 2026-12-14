import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, reactive, type EffectScope } from 'vue'
import { useQuiz } from '../../composables/useQuiz'
import { setupTestPinia } from '../stores/setup'
import { useQuizSessionStore, useQuizStore, useQuizVerificationStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'
import type { Quiz } from '../../types'

const route = reactive({
  params: { quizId: 'quiz-1' } as Record<string, string>,
  query: { seed: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa' } as Record<string, string>,
})

const router = { push: vi.fn<() => void>(), replace: vi.fn<() => void>() }

vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => router }))

/**
 * The composable installs route watchers; they belong to the test's scope so
 * they stop before the next Pinia instance replaces this one.
 */
let scope: EffectScope

function inScope<T>(factory: () => T): T {
  return scope.run(factory) as T
}

/** A two-question quiz that exercises the timer, the skip budget and feedback. */
function seedQuiz(overrides: Partial<Quiz> = {}): Quiz {
  const quiz = quizBuilder({
    id: 'quiz-1',
    timeLimit: 60,
    maxSkips: 2,
    feedbackEnabled: true,
    shuffleAnswers: false,
    questions: [
      questionBuilder({ id: 'q1', options: ['A', 'B', 'C'], correctAnswerIndex: 1 }),
      questionBuilder({ id: 'q2', options: ['A', 'B'], correctAnswerIndex: 0 }),
    ],
    ...overrides,
  })
  useQuizStore().addQuiz(quiz)
  return quiz
}

beforeEach(() => {
  setupTestPinia()
  route.params = { quizId: 'quiz-1' }
  route.query = { seed: 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa' }
  scope = effectScope()
  vi.clearAllMocks()
})

afterEach(() => {
  scope.stop()
})

describe('useQuiz delegation', () => {
  it('exposes the session and verification getters without altering them', () => {
    seedQuiz()
    const session = useQuizSessionStore()
    const verification = useQuizVerificationStore()

    const subject = inScope(() => useQuiz())
    session.selectAnswer(1)
    verification.verifyAnswer()

    expect(subject.score.value).toBe(session.score)
    expect(subject.progress.value).toBe(session.progress)
    expect(subject.hasNextQuestion.value).toBe(session.hasNextQuestion)
    expect(subject.hasPreviousQuestion.value).toBe(session.hasPreviousQuestion)
    expect(subject.timeLeft.value).toBe(session.timeLeft)
    expect(subject.hasTimer.value).toBe(session.hasTimer)
    expect(subject.canSkip.value).toBe(session.canSkip)
    expect(subject.remainingSkips.value).toBe(session.remainingSkips)
    expect(subject.hasFeedbackEnabled.value).toBe(session.hasFeedbackEnabled)
    expect(subject.getCurrentQuestionTimeLimit.value).toBe(session.getCurrentQuestionTimeLimit)
    expect(subject.verifiedAnswerCorrect.value).toBe(verification.verifiedAnswerCorrect)
    expect(subject.shouldShowFeedback.value).toBe(verification.shouldShowFeedback)
    expect(subject.canSkipCurrentQuestion.value).toBe(verification.canSkipCurrentQuestion)
    expect(subject.isCurrentQuestionVerified.value).toBe(verification.isCurrentQuestionVerified)
  })

  it('reflects a state change made on the session store', () => {
    seedQuiz()
    const session = useQuizSessionStore()

    const subject = inScope(() => useQuiz())
    expect(subject.timeLeft.value).toBe(60)

    session.$patch({ timeLeft: 12 })

    expect(subject.timeLeft.value).toBe(12)
  })

  it('returns no options when no quiz is selected', () => {
    const subject = inScope(() => useQuiz())

    expect(subject.currentQuiz.value).toBeNull()
    expect(subject.currentQuestionOptions.value).toEqual([])
  })

  it('returns no options for a boolean question even when answers are shuffled', () => {
    seedQuiz({
      shuffleAnswers: true,
      questions: [
        {
          type: 'boolean',
          id: 'b1',
          text: 'Is the sky blue?',
          correctAnswer: true,
        },
      ],
    })
    const subject = inScope(() => useQuiz())

    expect(subject.currentQuestionOptions.value).toEqual([])
  })

  it('keeps the original order when shuffling is disabled everywhere', () => {
    const quiz = seedQuiz()
    const subject = inScope(() => useQuiz())

    const options = subject.currentQuestionOptions.value
    const first = quiz.questions[0]
    const original = first && first.type !== 'boolean' ? first.options : []

    expect(options.map((entry) => entry.option)).toEqual(original)
    expect(options.map((entry) => entry.originalIndex)).toEqual([0, 1, 2])
  })

  it('shuffles the options and preserves the original index mapping when enabled', () => {
    const quiz = seedQuiz({
      questions: [
        questionBuilder({
          id: 'q1',
          options: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'],
          correctAnswerIndex: 0,
          shuffleAnswers: true,
        }),
      ],
    })
    const subject = inScope(() => useQuiz())

    const options = subject.currentQuestionOptions.value
    const first = quiz.questions[0]
    const original = first && first.type !== 'boolean' ? first.options : []

    expect(options).toHaveLength(original.length)
    expect(options.map((entry) => entry.option).sort()).toEqual([...original].sort())
    for (const entry of options) {
      expect(entry.option).toBe(original[entry.originalIndex])
    }
    expect(options.map((entry) => entry.option)).not.toEqual(original)
  })

  it('returns the options of a multiple question in their original order', () => {
    seedQuiz({
      shuffleAnswers: false,
      questions: [
        {
          type: 'multiple',
          id: 'm1',
          text: 'Which are prime?',
          options: ['2', '3', '4'],
          correctAnswerIndices: [0, 1],
        },
      ],
    })
    const subject = inScope(() => useQuiz())

    const options = subject.currentQuestionOptions.value

    expect(options).toEqual([
      { option: '2', originalIndex: 0 },
      { option: '3', originalIndex: 1 },
      { option: '4', originalIndex: 2 },
    ])
  })

  it('shuffles the options of a multiple question and preserves the mapping', () => {
    seedQuiz({
      shuffleAnswers: true,
      questions: [
        {
          type: 'multiple',
          id: 'm1',
          text: 'Which are prime?',
          options: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'],
          correctAnswerIndices: [0, 4],
        },
      ],
    })
    const subject = inScope(() => useQuiz())

    const options = subject.currentQuestionOptions.value
    const labels = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']

    expect(options).not.toHaveLength(0)
    expect(options.map((entry) => entry.option).sort()).toEqual([...labels].sort())
    for (const entry of options) {
      expect(entry.option).toBe(labels[entry.originalIndex])
    }
    expect(options.map((entry) => entry.option)).not.toEqual(labels)
  })

  it('does not reset an attempt already in progress for the same quiz', () => {
    seedQuiz()
    const session = useQuizSessionStore()
    session.selectQuiz('quiz-1')
    session.selectAnswer(1)

    inScope(() => useQuiz())

    expect(session.currentQuizId).toBe('quiz-1')
    expect(session.selectedAnswers).toEqual({ q1: 1 })
  })

  it('selects the quiz named in the route when the route changes', async () => {
    seedQuiz()
    const other = seedQuiz({ id: 'quiz-2', title: 'Other quiz' })
    const session = useQuizSessionStore()

    inScope(() => useQuiz())
    expect(session.currentQuizId).toBe('quiz-1')

    route.params.quizId = other.id
    await nextTick()

    expect(session.currentQuizId).toBe('quiz-2')
  })

  it('restarts the attempt and navigates back to the quiz route', () => {
    seedQuiz()
    const session = useQuizSessionStore()
    const subject = inScope(() => useQuiz())
    session.selectAnswer(1)
    vi.clearAllMocks()

    subject.restartQuiz()

    expect(session.selectedAnswers).toEqual({})
    expect(session.score).toBe(0)
    expect(session.currentQuestionIndex).toBe(0)
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz', params: { quizId: 'quiz-1' } })
  })

  it('restarts without navigating when no quiz is selected', () => {
    route.params.quizId = 'unknown-quiz'
    const session = useQuizSessionStore()

    const subject = inScope(() => useQuiz())
    vi.clearAllMocks()

    subject.restartQuiz()

    expect(session.currentQuizId).toBeNull()
    expect(router.push).not.toHaveBeenCalled()
  })
})
