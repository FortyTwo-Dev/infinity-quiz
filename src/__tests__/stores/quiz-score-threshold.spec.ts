import { describe, it, expect, beforeEach } from 'vitest'
import { useQuizSessionStore } from '../../stores/quiz/quiz-session-store'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { useQuizHistoryStore } from '../../stores/quiz/quiz-history-store'
import type { Quiz } from '../../types/quiz'
import { setupTestPinia } from './setup'

/**
 * TST-1: the displayed score is rounded to two decimals, but the pass decision
 * uses the unrounded sum. The two quizzes below both display 1.2 while their
 * exact ratios sit on opposite sides of the 60% threshold.
 */
function multipleQuestion(
  id: string,
  text: string,
  optionCount: number,
): Quiz['questions'][number] {
  const options = Array.from({ length: optionCount }, (_, index) => `option ${index}`)

  return {
    type: 'multiple',
    id,
    text,
    options,
    correctAnswerIndices: options.map((_, index) => index),
  }
}

/** 5/8 (0.625) and 4/7 (0.571428...): 59.82% exact, displayed 1.2. */
function belowThresholdQuiz(): Quiz {
  return {
    id: 'below-threshold',
    title: 'Below the threshold',
    description: 'Two partial answers just under sixty percent',
    multipleScoring: 'partial',
    questions: [
      multipleQuestion('m1', 'Pick five of eight', 8),
      multipleQuestion('m2', 'Pick four of seven', 7),
    ],
  }
}

/** 3/5 and 3/5: 60% exact, displayed 1.2. */
function atThresholdQuiz(): Quiz {
  return {
    id: 'at-threshold',
    title: 'At the threshold',
    description: 'Two partial answers exactly at sixty percent',
    multipleScoring: 'partial',
    questions: [
      multipleQuestion('m1', 'Pick three of five', 5),
      multipleQuestion('m2', 'Pick three of five', 5),
    ],
  }
}

describe('pass threshold uses the exact ratio', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('fails an attempt whose exact ratio is 59.82% even though the score displays 1.2', () => {
    useQuizStore().addQuiz(belowThresholdQuiz())
    const sessionStore = useQuizSessionStore()
    const historyStore = useQuizHistoryStore()

    sessionStore.selectQuiz('below-threshold')
    sessionStore.selectAnswer([0, 1, 2, 3, 4]) // 5 of 8 correct
    sessionStore.nextQuestion()
    sessionStore.selectAnswer([0, 1, 2, 3]) // 4 of 7 correct
    sessionStore.completeQuiz()

    expect(sessionStore.score).toBe(1.2)
    expect(historyStore.results).toHaveLength(1)
    expect(historyStore.results[0]?.score).toBe(1.2)
    expect(historyStore.results[0]?.totalQuestions).toBe(2)
    expect(historyStore.results[0]?.passed).toBe(false)
  })

  it('passes an attempt whose exact ratio is exactly 60% with the same displayed score', () => {
    useQuizStore().addQuiz(atThresholdQuiz())
    const sessionStore = useQuizSessionStore()
    const historyStore = useQuizHistoryStore()

    sessionStore.selectQuiz('at-threshold')
    sessionStore.selectAnswer([0, 1, 2]) // 3 of 5 correct
    sessionStore.nextQuestion()
    sessionStore.selectAnswer([0, 1, 2]) // 3 of 5 correct
    sessionStore.completeQuiz()

    expect(sessionStore.score).toBe(1.2)
    expect(historyStore.results).toHaveLength(1)
    expect(historyStore.results[0]?.score).toBe(1.2)
    expect(historyStore.results[0]?.passed).toBe(true)
  })
})
