import { describe, it, expect } from 'vitest'
import {
  formatCorrectAnswer,
  formatGivenAnswer,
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
