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
