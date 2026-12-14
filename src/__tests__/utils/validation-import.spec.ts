import { describe, it, expect, beforeEach } from 'vitest'
import { validateQuizJSON, parseAndValidateQuizJSON, QuizSchema } from '../../utils/validation'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import { setupTestPinia } from '../stores/setup'

/**
 * TST-4: import validation enforces question-id uniqueness and numeric limits,
 * keeps zero as a real value, accepts unknown fields and leaves the catalogue
 * untouched when a payload is rejected.
 */
const question = {
  id: 'q-1',
  text: 'What is 2+2?',
  options: ['3', '4', '5'],
  correctAnswerIndex: 1,
}

const quiz = {
  id: 'import-quiz',
  title: 'Import quiz',
  description: 'A quiz used to pin import validation',
  questions: [question],
}

function accepts(payload: unknown): boolean {
  return validateQuizJSON(JSON.stringify(payload)).valid
}

function parses(payload: unknown): boolean {
  return parseAndValidateQuizJSON(JSON.stringify(payload)) !== null
}

describe('import validation of question ids', () => {
  it('rejects two questions sharing an id', () => {
    const payload = {
      ...quiz,
      questions: [question, { ...question, text: 'What is 2+3?' }],
    }

    expect(accepts(payload)).toBe(false)
    expect(parses(payload)).toBe(false)
  })

  it('accepts questions with distinct ids', () => {
    const payload = {
      ...quiz,
      questions: [question, { ...question, id: 'q-2', text: 'What is 2+3?' }],
    }

    expect(accepts(payload)).toBe(true)
    expect(parses(payload)).toBe(true)
  })

  it('points at the second question id with its message', () => {
    const payload = {
      ...quiz,
      questions: [question, { ...question, text: 'What is 2+3?' }],
    }

    const result = QuizSchema.safeParse(payload)

    expect(result.success).toBe(false)
    const issue = result.error?.issues[0]
    expect(issue?.path).toEqual(['questions', 1, 'id'])
    expect(issue?.message).toBe('Question ids must be unique within a quiz')
  })

  it('surfaces the duplicate id message through validateQuizJSON', () => {
    const payload = {
      ...quiz,
      questions: [question, { ...question, text: 'What is 2+3?' }],
    }

    const result = validateQuizJSON(JSON.stringify(payload))

    expect(result.valid).toBe(false)
    expect(result.errors).toContain('Question ids must be unique within a quiz')
  })
})

describe('import validation of time limits', () => {
  it.each([0, -1, -30])('rejects a quiz time limit of %i', (timeLimit) => {
    const payload = { ...quiz, timeLimit }

    expect(accepts(payload)).toBe(false)
    expect(parses(payload)).toBe(false)
  })

  it('accepts a positive quiz time limit', () => {
    expect(accepts({ ...quiz, timeLimit: 60 })).toBe(true)
    expect(parses({ ...quiz, timeLimit: 60 })).toBe(true)
  })

  it.each([0, -1, -30])('rejects a question time limit of %i', (timeLimit) => {
    const payload = { ...quiz, questions: [{ ...question, timeLimit }] }

    expect(accepts(payload)).toBe(false)
    expect(parses(payload)).toBe(false)
  })

  it('accepts a positive question time limit', () => {
    const payload = { ...quiz, questions: [{ ...question, timeLimit: 30 }] }

    expect(accepts(payload)).toBe(true)
    expect(parses(payload)).toBe(true)
  })
})

describe('import validation of maxSkips', () => {
  it.each([-1, 1.5])('rejects a maxSkips of %s', (maxSkips) => {
    const payload = { ...quiz, maxSkips }

    expect(accepts(payload)).toBe(false)
    expect(parses(payload)).toBe(false)
  })

  it('accepts zero, which means no skips rather than unlimited', () => {
    const payload = { ...quiz, maxSkips: 0 }

    expect(accepts(payload)).toBe(true)
    expect(parses(payload)).toBe(true)
  })

  it('accepts a positive integer', () => {
    const payload = { ...quiz, maxSkips: 3 }

    expect(accepts(payload)).toBe(true)
    expect(parses(payload)).toBe(true)
  })
})

describe('import validation of unknown fields', () => {
  it('does not reject a quiz carrying extra fields and strips them', () => {
    const payload = {
      ...quiz,
      unknownQuizField: 'kept out of the model',
      questions: [{ ...question, unknownQuestionField: 42 }],
    }

    expect(accepts(payload)).toBe(true)

    const parsed = parseAndValidateQuizJSON(JSON.stringify(payload))
    if (!parsed || Array.isArray(parsed)) throw new Error('expected a single parsed quiz')

    expect(parsed).not.toHaveProperty('unknownQuizField')
    expect(parsed.questions[0]).not.toHaveProperty('unknownQuestionField')
  })
})

describe('rejected imports leave the catalogue untouched', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('does not add anything when question ids are duplicated', () => {
    const store = useQuizStore()
    store.addQuiz({ ...quiz, id: 'existing-quiz' })

    const payload = JSON.stringify({
      ...quiz,
      id: 'fresh-quiz',
      questions: [question, { ...question, text: 'What is 2+3?' }],
    })

    expect(store.importQuiz(payload)).toBe(false)
    expect(store.quizzes.map((stored) => stored.id)).toEqual(['existing-quiz'])
  })

  it('does not add anything when a time limit is zero', () => {
    const store = useQuizStore()
    store.addQuiz({ ...quiz, id: 'existing-quiz' })

    const payload = JSON.stringify({ ...quiz, id: 'fresh-quiz', timeLimit: 0 })

    expect(store.importQuiz(payload)).toBe(false)
    expect(store.quizzes.map((stored) => stored.id)).toEqual(['existing-quiz'])
  })

  it('adds a payload that carries an unknown field', () => {
    const store = useQuizStore()
    const payload = JSON.stringify({ ...quiz, id: 'fresh-quiz', unknownQuizField: true })

    expect(store.importQuiz(payload)).toBe(true)
    expect(store.quizzes.map((stored) => stored.id)).toEqual(['fresh-quiz'])
  })
})

describe('import validation resource limits', () => {
  const maxQuestions = 500
  const maxOptions = 12
  const maxTextLength = 50_000

  function questions(count: number) {
    return Array.from({ length: count }, (_, index) => ({
      ...question,
      id: `q-${index}`,
    }))
  }

  function options(count: number) {
    return Array.from({ length: count }, (_, index) => `Option ${index}`)
  }

  describe('questions per quiz', () => {
    it('rejects 501 questions', () => {
      const payload = { ...quiz, questions: questions(maxQuestions + 1) }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts exactly 500 questions', () => {
      const payload = { ...quiz, questions: questions(maxQuestions) }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })
  })

  describe('options per question', () => {
    it('rejects 13 options', () => {
      const payload = {
        ...quiz,
        questions: [{ ...question, options: options(maxOptions + 1), correctAnswerIndex: 0 }],
      }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts exactly 12 options', () => {
      const payload = {
        ...quiz,
        questions: [{ ...question, options: options(maxOptions), correctAnswerIndex: 0 }],
      }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })
  })

  describe('text length', () => {
    const longestAccepted = 'a'.repeat(maxTextLength)
    const tooLong = 'a'.repeat(maxTextLength + 1)

    it('rejects a question text of 50 001 characters', () => {
      const payload = { ...quiz, questions: [{ ...question, text: tooLong }] }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts a question text of 50 000 characters', () => {
      const payload = { ...quiz, questions: [{ ...question, text: longestAccepted }] }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })

    it('rejects a title of 50 001 characters', () => {
      const payload = { ...quiz, title: tooLong }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts a title of 50 000 characters', () => {
      const payload = { ...quiz, title: longestAccepted }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })

    it('rejects an option of 50 001 characters', () => {
      const payload = {
        ...quiz,
        questions: [{ ...question, options: [tooLong, 'B'], correctAnswerIndex: 0 }],
      }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts an option of 50 000 characters', () => {
      const payload = {
        ...quiz,
        questions: [{ ...question, options: [longestAccepted, 'B'], correctAnswerIndex: 0 }],
      }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })
  })

  describe('tag length', () => {
    const maxTagLength = 50_000
    const longestTag = 't'.repeat(maxTagLength)
    const tooLongTag = 't'.repeat(maxTagLength + 1)

    it('rejects a tag of 50 001 characters', () => {
      const payload = { ...quiz, tags: [tooLongTag] }

      expect(accepts(payload)).toBe(false)
      expect(parses(payload)).toBe(false)
    })

    it('accepts a tag of 50 000 characters', () => {
      const payload = { ...quiz, tags: [longestTag] }

      expect(accepts(payload)).toBe(true)
      expect(parses(payload)).toBe(true)
    })
  })
})
