import { describe, it, expect } from 'vitest'
import {
  formatCorrectAnswer,
  formatGivenAnswer,
  getQuestionScore,
  getQuestionType,
  hasAnswer,
  isAnswerCorrect,
} from '../../utils/answer'
import { questionBuilder } from '../support/builders'

describe('getQuestionType', () => {
  it('should default a question without a type to single', () => {
    expect(getQuestionType(questionBuilder())).toBe('single')
  })

  it('should keep an explicit single type', () => {
    expect(getQuestionType(questionBuilder({ type: 'single' }))).toBe('single')
  })
})

describe('hasAnswer', () => {
  const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: 1 })

  it('should accept index 0, which is a valid choice', () => {
    expect(hasAnswer(question, 0)).toBe(true)
  })

  it('should accept any other index', () => {
    expect(hasAnswer(question, 2)).toBe(true)
  })

  it('should reject a missing answer', () => {
    expect(hasAnswer(question, null)).toBe(false)
  })

  it('should reject an undefined answer coming from untrusted persisted data', () => {
    expect(hasAnswer(question, undefined as unknown as number)).toBe(false)
  })
})

describe('isAnswerCorrect', () => {
  const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: 1 })

  it('should be correct when the answer is the correct index', () => {
    expect(isAnswerCorrect(question, 1)).toBe(true)
  })

  it('should be wrong when the answer is another index', () => {
    expect(isAnswerCorrect(question, 0)).toBe(false)
    expect(isAnswerCorrect(question, 2)).toBe(false)
  })

  it('should be wrong when there is no answer', () => {
    expect(isAnswerCorrect(question, null)).toBe(false)
  })
})

describe('formatCorrectAnswer', () => {
  it('should return the option at the correct index', () => {
    const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: 1 })

    expect(formatCorrectAnswer(question)).toBe('B')
  })

  it('should return an empty string when the correct index is past the end', () => {
    const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: 3 })

    expect(formatCorrectAnswer(question)).toBe('')
  })

  it('should return an empty string when the correct index is negative', () => {
    const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: -1 })

    expect(formatCorrectAnswer(question)).toBe('')
  })
})

describe('formatGivenAnswer', () => {
  const question = questionBuilder({ options: ['A', 'B', 'C'], correctAnswerIndex: 1 })

  it('should return the option at the given index', () => {
    expect(formatGivenAnswer(question, 2)).toBe('C')
  })

  it('should return an empty string when there is no answer', () => {
    expect(formatGivenAnswer(question, null)).toBe('')
  })

  it('should return an empty string when the given index is past the end', () => {
    expect(formatGivenAnswer(question, 99)).toBe('')
  })

  it('should return an empty string when the given index is negative', () => {
    expect(formatGivenAnswer(question, -1)).toBe('')
  })
})

/** A boolean question carrying only the fields the helpers read. */
function booleanQuestion(overrides: { correctAnswer?: boolean } = {}) {
  return {
    type: 'boolean' as const,
    id: 'boolean-1',
    text: 'Is the sky blue?',
    correctAnswer: overrides.correctAnswer ?? true,
  }
}

describe('boolean questions', () => {
  it('should report the boolean type', () => {
    expect(getQuestionType(booleanQuestion())).toBe('boolean')
  })

  it('should accept true and false as answers', () => {
    const question = booleanQuestion()

    expect(hasAnswer(question, true)).toBe(true)
    expect(hasAnswer(question, false)).toBe(true)
  })

  it('should reject a missing answer or another type', () => {
    const question = booleanQuestion()

    expect(hasAnswer(question, null)).toBe(false)
    expect(hasAnswer(question, 0)).toBe(false)
  })

  it('should be correct when the boolean matches the correct answer', () => {
    expect(isAnswerCorrect(booleanQuestion({ correctAnswer: true }), true)).toBe(true)
    expect(isAnswerCorrect(booleanQuestion({ correctAnswer: false }), false)).toBe(true)
  })

  it('should be wrong when the boolean is the other value', () => {
    expect(isAnswerCorrect(booleanQuestion({ correctAnswer: true }), false)).toBe(false)
    expect(isAnswerCorrect(booleanQuestion({ correctAnswer: false }), true)).toBe(false)
  })

  it('should be wrong when there is no answer or another type', () => {
    const question = booleanQuestion()

    expect(isAnswerCorrect(question, null)).toBe(false)
    expect(isAnswerCorrect(question, 1)).toBe(false)
  })

  it('should format the correct answer as True or False', () => {
    expect(formatCorrectAnswer(booleanQuestion({ correctAnswer: true }))).toBe('True')
    expect(formatCorrectAnswer(booleanQuestion({ correctAnswer: false }))).toBe('False')
  })

  it('should format a boolean answer as True or False', () => {
    const question = booleanQuestion()

    expect(formatGivenAnswer(question, true)).toBe('True')
    expect(formatGivenAnswer(question, false)).toBe('False')
  })

  it('should format a missing or cross-type answer as an empty string', () => {
    const question = booleanQuestion()

    expect(formatGivenAnswer(question, null)).toBe('')
    expect(formatGivenAnswer(question, 1)).toBe('')
  })
})

/** A multiple question whose correct set is the two first options. */
function multipleQuestion(overrides: { correctAnswerIndices?: number[] } = {}) {
  return {
    type: 'multiple' as const,
    id: 'multiple-1',
    text: 'Which of these are colours?',
    options: ['Red', 'Green', 'Seven'],
    correctAnswerIndices: overrides.correctAnswerIndices ?? [0, 1],
  }
}

describe('multiple questions', () => {
  it('should report the multiple type', () => {
    expect(getQuestionType(multipleQuestion())).toBe('multiple')
  })

  it('should accept a non-empty array of indices', () => {
    const question = multipleQuestion()

    expect(hasAnswer(question, [0])).toBe(true)
    expect(hasAnswer(question, [0, 1])).toBe(true)
  })

  it('should accept a single empty selection as an unanswered question', () => {
    const question = multipleQuestion()

    expect(hasAnswer(question, [])).toBe(false)
  })

  it('should reject a missing answer or a single-choice answer', () => {
    const question = multipleQuestion()

    expect(hasAnswer(question, null)).toBe(false)
    expect(hasAnswer(question, 0)).toBe(false)
    expect(hasAnswer(question, true)).toBe(false)
  })

  it('should require an array, not a comma separated string', () => {
    const question = multipleQuestion()

    expect(hasAnswer(question, '0,1' as unknown as number[])).toBe(false)
  })

  it('should be correct for the complete set in any order', () => {
    const question = multipleQuestion()

    expect(isAnswerCorrect(question, [0, 1])).toBe(true)
    expect(isAnswerCorrect(question, [1, 0])).toBe(true)
  })

  it('should be wrong for a partial selection', () => {
    const question = multipleQuestion()

    expect(isAnswerCorrect(question, [0])).toBe(false)
    expect(isAnswerCorrect(question, [1])).toBe(false)
  })

  it('should be wrong for an extra selection', () => {
    const question = multipleQuestion()

    expect(isAnswerCorrect(question, [0, 1, 2])).toBe(false)
  })

  it('should be wrong for a duplicated selection', () => {
    const question = multipleQuestion()

    expect(isAnswerCorrect(question, [0, 1, 1])).toBe(false)
  })

  it('should be wrong without an answer or with a cross-type answer', () => {
    const question = multipleQuestion()

    expect(isAnswerCorrect(question, null)).toBe(false)
    expect(isAnswerCorrect(question, [])).toBe(false)
    expect(isAnswerCorrect(question, 0)).toBe(false)
  })

  it('should format the correct options joined by a comma and a space', () => {
    expect(formatCorrectAnswer(multipleQuestion())).toBe('Red, Green')
  })

  it('should format the selected options joined by a comma and a space', () => {
    const question = multipleQuestion()

    expect(formatGivenAnswer(question, [2, 0])).toBe('Seven, Red')
  })

  it('should format a missing, empty or cross-type answer as an empty string', () => {
    const question = multipleQuestion()

    expect(formatGivenAnswer(question, [])).toBe('')
    expect(formatGivenAnswer(question, null)).toBe('')
    expect(formatGivenAnswer(question, 0)).toBe('')
  })
})

describe('getQuestionScore for multiple questions', () => {
  const question = multipleQuestion()

  it.each([
    ['the complete set', [0, 1]],
    ['the complete set in another order', [1, 0]],
  ])('should award the whole point for %s under strict scoring', (_label, answer) => {
    expect(getQuestionScore(question, answer, 'strict')).toBe(1)
  })

  it('should award nothing for a partial selection under strict scoring', () => {
    expect(getQuestionScore(question, [0], 'strict')).toBe(0)
  })

  it('should award nothing for an extra or duplicated selection under strict scoring', () => {
    expect(getQuestionScore(question, [0, 1, 2], 'strict')).toBe(0)
    expect(getQuestionScore(question, [0, 1, 1], 'strict')).toBe(0)
  })

  it('should award nothing for an empty or missing answer under strict scoring', () => {
    expect(getQuestionScore(question, [], 'strict')).toBe(0)
    expect(getQuestionScore(question, null, 'strict')).toBe(0)
  })

  it.each([
    ['the complete set', [0, 1], 1],
    ['the first correct option only', [0], 0.5],
    ['one correct and one incorrect option', [0, 2], 0],
    ['every option', [0, 1, 2], 0.5],
    ['an empty selection', [], 0],
    ['a missing answer', null, 0],
    ['a wrong option only', [2], 0],
  ])('should score %s as %s under partial scoring', (_label, answer, expected) => {
    expect(getQuestionScore(question, answer, 'partial')).toBe(expected)
  })

  it('should never go below zero when the incorrect selections outnumber the correct ones', () => {
    const wide = {
      type: 'multiple' as const,
      id: 'multiple-2',
      text: 'Pick one',
      options: ['A', 'B', 'C', 'D'],
      correctAnswerIndices: [0],
    }

    expect(getQuestionScore(wide, [1, 2, 3], 'partial')).toBe(0)
  })

  it('should count a repeated correct index once', () => {
    expect(getQuestionScore(question, [0, 0], 'partial')).toBe(0.5)
  })

  it('should score a single-choice answer as zero', () => {
    expect(getQuestionScore(question, 0, 'strict')).toBe(0)
    expect(getQuestionScore(question, 0, 'partial')).toBe(0)
  })

  it('should award the whole point for a single correct option answered exactly', () => {
    const single = { ...question, correctAnswerIndices: [2] }

    expect(getQuestionScore(single, [2], 'partial')).toBe(1)
    expect(getQuestionScore(single, [2], 'strict')).toBe(1)
  })
})
