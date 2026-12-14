import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { validateQuizJSON, parseAndValidateQuizJSON } from '../../utils/validation'

// The schema treats a string as non-empty by length; a whitespace-only value is
// not a meaningful identifier, title, description, text or option.
const nonEmptyStringArb = fc
  .string({ minLength: 1, maxLength: 20 })
  .filter((value) => value.trim().length > 0)

const questionArb = fc.array(nonEmptyStringArb, { minLength: 2, maxLength: 5 }).chain((options) =>
  fc.record({
    id: nonEmptyStringArb,
    text: nonEmptyStringArb,
    options: fc.constant(options),
    correctAnswerIndex: fc.integer({ min: 0, max: options.length - 1 }),
  }),
)

const quizArb = fc.record({
  id: nonEmptyStringArb,
  title: nonEmptyStringArb,
  description: nonEmptyStringArb,
  questions: fc.array(questionArb, { minLength: 1, maxLength: 5 }),
})

const quizzesArb = fc.array(quizArb, { minLength: 1, maxLength: 3 })

function withoutKey(value: object, key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...value }
  delete copy[key]
  return copy
}

describe('validateQuizJSON (property-based)', () => {
  it('accepts a generated valid quiz without any error', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        const result = validateQuizJSON(JSON.stringify(quiz))

        expect(result).toEqual({ valid: true, errors: [] })
      }),
      { seed: 42 },
    )
  })

  it('accepts a non-empty array of generated valid quizzes', () => {
    fc.assert(
      fc.property(quizzesArb, (quizzes) => {
        const result = validateQuizJSON(JSON.stringify(quizzes))

        expect(result).toEqual({ valid: true, errors: [] })
      }),
      { seed: 42 },
    )
  })

  for (const key of ['id', 'title', 'description'] as const) {
    it(`rejects a quiz missing its ${key}`, () => {
      fc.assert(
        fc.property(quizArb, (quiz) => {
          const result = validateQuizJSON(JSON.stringify(withoutKey(quiz, key)))

          expect(result.valid).toBe(false)
          expect(result.errors.length).toBeGreaterThan(0)
        }),
        { seed: 42 },
      )
    })
  }

  it('rejects a quiz with no questions', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        const result = validateQuizJSON(JSON.stringify({ ...quiz, questions: [] }))

        expect(result.valid).toBe(false)
      }),
      { seed: 42 },
    )
  })

  it('rejects a correctAnswerIndex equal to the number of options', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        const questions = quiz.questions.map((question, index) =>
          index === 0 ? { ...question, correctAnswerIndex: question.options.length } : question,
        )
        const result = validateQuizJSON(JSON.stringify({ ...quiz, questions }))

        expect(result.valid).toBe(false)
      }),
      { seed: 42 },
    )
  })

  it('rejects malformed JSON with the Invalid JSON error', () => {
    expect(validateQuizJSON('{')).toEqual({ valid: false, errors: ['Invalid JSON'] })
  })
})

describe('parseAndValidateQuizJSON (property-based)', () => {
  it('returns a generated valid quiz unchanged', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        expect(parseAndValidateQuizJSON(JSON.stringify(quiz))).toEqual(quiz)
      }),
      { seed: 42 },
    )
  })

  it('returns a non-empty array of generated valid quizzes unchanged', () => {
    fc.assert(
      fc.property(quizzesArb, (quizzes) => {
        expect(parseAndValidateQuizJSON(JSON.stringify(quizzes))).toEqual(quizzes)
      }),
      { seed: 42 },
    )
  })

  for (const key of ['id', 'title', 'description'] as const) {
    it(`returns null for a quiz missing its ${key}`, () => {
      fc.assert(
        fc.property(quizArb, (quiz) => {
          expect(parseAndValidateQuizJSON(JSON.stringify(withoutKey(quiz, key)))).toBeNull()
        }),
        { seed: 42 },
      )
    })
  }

  it('returns null for a quiz with no questions', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        expect(parseAndValidateQuizJSON(JSON.stringify({ ...quiz, questions: [] }))).toBeNull()
      }),
      { seed: 42 },
    )
  })

  it('returns null for a correctAnswerIndex equal to the number of options', () => {
    fc.assert(
      fc.property(quizArb, (quiz) => {
        const questions = quiz.questions.map((question, index) =>
          index === 0 ? { ...question, correctAnswerIndex: question.options.length } : question,
        )

        expect(parseAndValidateQuizJSON(JSON.stringify({ ...quiz, questions }))).toBeNull()
      }),
      { seed: 42 },
    )
  })

  it('returns null for malformed JSON', () => {
    expect(parseAndValidateQuizJSON('{')).toBeNull()
  })
})
