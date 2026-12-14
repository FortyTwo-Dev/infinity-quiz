import { describe, it, expect } from 'vitest'
import {
  QuestionSchema,
  QuizSchema,
  FormQuestionSchema,
  QuizFormSchema,
  validateQuizJSON,
  parseAndValidateQuizJSON,
  type ValidationResult,
} from '../../utils/validation'

const validQuestion = {
  id: 'q-1',
  text: 'What is 2+2?',
  options: ['3', '4', '5'],
  correctAnswerIndex: 1,
}

const validQuiz = {
  id: 'quiz-1',
  title: 'Math Quiz',
  description: 'A simple math quiz',
  questions: [validQuestion],
}

const invalidQuizMissingId = {
  title: 'Math Quiz',
  description: 'A simple math quiz',
  questions: [validQuestion],
}

const invalidQuizMissingTitle = {
  id: 'quiz-1',
  description: 'A simple math quiz',
  questions: [validQuestion],
}

const invalidQuizMissingDescription = {
  id: 'quiz-1',
  title: 'Math Quiz',
  questions: [validQuestion],
}

const invalidQuizEmptyQuestions = {
  id: 'quiz-1',
  title: 'Math Quiz',
  description: 'A simple math quiz',
  questions: [],
}

const invalidQuestionMissingId = {
  text: 'What is 2+2?',
  options: ['3', '4'],
  correctAnswerIndex: 1,
}

const invalidQuestionMissingText = {
  id: 'q-1',
  options: ['3', '4'],
  correctAnswerIndex: 1,
}

const invalidQuestionInvalidCorrectAnswer = {
  id: 'q-1',
  text: 'What is 2+2?',
  options: ['3', '4', '5'],
  correctAnswerIndex: 5,
}

describe('Zod validation utils', () => {
  describe('Schemas', () => {
    it('QuestionSchema should validate correct question', () => {
      const data = QuestionSchema.parse(validQuestion)
      if (data.type === 'boolean') throw new Error('expected a single-choice question')
      expect(data.id).toBe('q-1')
      expect(data.text).toBe('What is 2+2?')
      expect(data.options).toEqual(['3', '4', '5'])
      expect(data.correctAnswerIndex).toBe(1)
    })

    it('QuestionSchema should accept an option longer than one character', () => {
      const result = QuestionSchema.safeParse({
        ...validQuestion,
        options: ['Paris', 'Lyon'],
        correctAnswerIndex: 0,
      })

      expect(result.success).toBe(true)
    })

    it('QuestionSchema should reject missing id', () => {
      const result = QuestionSchema.safeParse(invalidQuestionMissingId)
      expect(result.success).toBe(false)
    })

    it('QuestionSchema should reject missing text', () => {
      const result = QuestionSchema.safeParse(invalidQuestionMissingText)
      expect(result.success).toBe(false)
    })

    it('QuestionSchema should reject invalid correctAnswerIndex', () => {
      const result = QuestionSchema.safeParse(invalidQuestionInvalidCorrectAnswer)
      expect(result.success).toBe(false)
    })

    it('QuestionSchema should reject a correctAnswerIndex equal to the options length', () => {
      const result = QuestionSchema.safeParse({
        ...validQuestion,
        options: ['A', 'B'],
        correctAnswerIndex: 2,
      })

      expect(result.success).toBe(false)
      const issue = result.error?.issues[0]
      expect(issue?.code).toBe('custom')
      expect(issue?.message).toBe('correctAnswerIndex must be less than options length')
      expect(issue?.path).toEqual(['correctAnswerIndex'])
    })

    it('QuizSchema should validate correct quiz', () => {
      const result = QuizSchema.safeParse(validQuiz)
      expect(result.success).toBe(true)
    })

    it('QuizSchema should reject missing id', () => {
      const result = QuizSchema.safeParse(invalidQuizMissingId)
      expect(result.success).toBe(false)
    })

    it('QuizSchema should reject missing title', () => {
      const result = QuizSchema.safeParse(invalidQuizMissingTitle)
      expect(result.success).toBe(false)
    })

    it('QuizSchema should reject missing description', () => {
      const result = QuizSchema.safeParse(invalidQuizMissingDescription)
      expect(result.success).toBe(false)
    })

    it('QuizSchema should convert a legacy theme name into a selection', () => {
      const result = QuizSchema.parse({ ...validQuiz, theme: 'infinity-red-dark' })

      expect(result.theme).toEqual({ mode: 'dark', accent: 'green' })
    })

    it('QuizSchema should drop an unknown theme instead of rejecting the quiz', () => {
      const result = QuizSchema.safeParse({ ...validQuiz, theme: 'removed-theme' })

      expect(result.success).toBe(true)
      expect(result.data?.theme).toBeUndefined()
    })

    it('QuizSchema should keep an already normalized theme', () => {
      const result = QuizSchema.parse({ ...validQuiz, theme: { mode: 'light', accent: 'green' } })

      expect(result.theme).toEqual({ mode: 'light', accent: 'green' })
    })

    it('QuizSchema should reject empty questions', () => {
      const result = QuizSchema.safeParse(invalidQuizEmptyQuestions)
      expect(result.success).toBe(false)
    })

    it('QuestionSchema should keep a Markdown context', () => {
      const result = QuestionSchema.safeParse({
        ...validQuestion,
        context: 'Some **context**',
      })

      expect(result.success).toBe(true)
      expect(result.data?.context).toBe('Some **context**')
    })

    it('QuestionSchema should drop a whitespace-only context', () => {
      const result = QuestionSchema.safeParse({ ...validQuestion, context: '   ' })

      expect(result.success).toBe(true)
      expect(result.data?.context).toBeUndefined()
    })

    it('QuestionSchema should reject a non-string context', () => {
      const result = QuestionSchema.safeParse({ ...validQuestion, context: 42 })

      expect(result.success).toBe(false)
    })

    it('QuizSchema should keep the context of a question', () => {
      const result = QuizSchema.safeParse({
        ...validQuiz,
        questions: [{ ...validQuestion, context: 'Some **context**' }],
      })

      expect(result.success).toBe(true)
      expect(result.data?.questions[0]?.context).toBe('Some **context**')
    })

    it('QuizSchema should leave a quiz without a context unchanged', () => {
      const result = QuizSchema.safeParse(validQuiz)

      expect(result.success).toBe(true)
      expect(result.data?.questions[0]).not.toHaveProperty('context')
    })

    it('QuestionSchema should validate a boolean question', () => {
      const result = QuestionSchema.safeParse({
        type: 'boolean',
        id: 'q-b',
        text: 'Is the sky blue?',
        correctAnswer: true,
      })

      expect(result.success).toBe(true)
      if (!result.success || result.data.type !== 'boolean') {
        throw new Error('expected a boolean question')
      }
      expect(result.data.correctAnswer).toBe(true)
    })

    it('QuestionSchema should reject a boolean question without a boolean correctAnswer', () => {
      const withoutAnswer = QuestionSchema.safeParse({
        type: 'boolean',
        id: 'q-b',
        text: 'Is the sky blue?',
      })
      const stringAnswer = QuestionSchema.safeParse({
        type: 'boolean',
        id: 'q-b',
        text: 'Is the sky blue?',
        correctAnswer: 'true',
      })

      expect(withoutAnswer.success).toBe(false)
      expect(stringAnswer.success).toBe(false)
    })

    it('QuizSchema should validate a quiz mixing a single and a boolean question', () => {
      const result = QuizSchema.safeParse({
        ...validQuiz,
        questions: [
          validQuestion,
          { type: 'boolean', id: 'q-b', text: 'Is the sky blue?', correctAnswer: false },
        ],
      })

      expect(result.success).toBe(true)
      expect(result.data?.questions).toHaveLength(2)
    })
  })

  describe('validateQuizJSON', () => {
    it('should return valid: true for a valid single quiz', () => {
      const result: ValidationResult = validateQuizJSON(JSON.stringify(validQuiz))
      expect(result.valid).toBe(true)
      expect(result.errors).toEqual([])
    })

    it('should return valid: true for a valid quiz array', () => {
      const json = JSON.stringify([validQuiz, { ...validQuiz, id: 'quiz-2' }])
      const result = validateQuizJSON(json)

      expect(result.valid).toBe(true)
      expect(result.errors).toEqual([])
    })

    it('should report a non-empty reason for an invalid quiz', () => {
      const result = validateQuizJSON(JSON.stringify(invalidQuizMissingId))

      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.errors.every((message) => message.length > 0)).toBe(true)
    })

    it('should report a non-empty reason for an invalid quiz array', () => {
      const result = validateQuizJSON(JSON.stringify([validQuiz, invalidQuizMissingId]))

      expect(result.valid).toBe(false)
      expect(result.errors.length).toBeGreaterThan(0)
      expect(result.errors.every((message) => message.length > 0)).toBe(true)
    })

    it('should return valid: false for invalid JSON', () => {
      const result = validateQuizJSON('not valid json')
      expect(result.valid).toBe(false)
      expect(result.errors).toContain('Invalid JSON')
    })

    it('should return valid: false for an empty array', () => {
      expect(validateQuizJSON('[]').valid).toBe(false)
    })

    it('should return valid: false for a quiz missing required fields', () => {
      expect(validateQuizJSON(JSON.stringify(invalidQuizMissingId)).valid).toBe(false)
    })
  })

  describe('parseAndValidateQuizJSON', () => {
    it('should return the parsed quiz for a valid single quiz', () => {
      expect(parseAndValidateQuizJSON(JSON.stringify(validQuiz))).toEqual(validQuiz)
    })

    it('should return the parsed quizzes for a valid array', () => {
      const quizzes = [validQuiz, { ...validQuiz, id: 'quiz-2' }]
      expect(parseAndValidateQuizJSON(JSON.stringify(quizzes))).toEqual(quizzes)
    })

    it('should return null for invalid JSON', () => {
      expect(parseAndValidateQuizJSON('not valid json')).toBeNull()
    })

    it('should return null for an invalid quiz structure', () => {
      expect(parseAndValidateQuizJSON(JSON.stringify(invalidQuizMissingId))).toBeNull()
    })

    it('should return null when a quiz has no questions', () => {
      expect(parseAndValidateQuizJSON(JSON.stringify(invalidQuizEmptyQuestions))).toBeNull()
    })

    it('should return null when a quiz is missing a description', () => {
      expect(parseAndValidateQuizJSON(JSON.stringify(invalidQuizMissingDescription))).toBeNull()
    })

    it('should return null when a question is malformed', () => {
      const json = JSON.stringify({
        ...validQuiz,
        questions: [{ id: 'q-1', text: 'Q?', options: 'not-an-array', correctAnswerIndex: 0 }],
      })
      expect(parseAndValidateQuizJSON(json)).toBeNull()
    })

    it('should return null when a question correctAnswerIndex is out of range', () => {
      const json = JSON.stringify({
        ...validQuiz,
        questions: [invalidQuestionInvalidCorrectAnswer],
      })
      expect(parseAndValidateQuizJSON(json)).toBeNull()
    })

    it('should return null when one quiz of an array is invalid', () => {
      expect(parseAndValidateQuizJSON(JSON.stringify([validQuiz, invalidQuizMissingId]))).toBeNull()
    })
  })

  describe('FormQuestionSchema', () => {
    it('should accept a valid form question', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should reject an empty question text with its message', () => {
      const result = FormQuestionSchema.safeParse({
        text: '',
        options: ['A', 'B'],
        correctAnswerIndex: 0,
      })
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.message)).toContain(
        'Question text is required',
      )
    })

    it('should accept an option longer than one character', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['Paris', 'Lyon'],
        correctAnswerIndex: 0,
      })
      expect(result.success).toBe(true)
    })

    it('should reject an empty option with its message', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['Paris', ''],
        correctAnswerIndex: 0,
      })
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.message)).toContain('Option cannot be empty')
    })

    it('should reject fewer than two options with its message', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A'],
        correctAnswerIndex: 0,
      })
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.message)).toContain(
        'At least 2 options are required',
      )
    })

    it('should reject a correctAnswerIndex equal to the options length', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 2,
      })
      expect(result.success).toBe(false)
      const issue = result.error?.issues[0]
      expect(issue?.code).toBe('custom')
      expect(issue?.message).toBe('Select one of the available options')
      expect(issue?.path).toEqual(['correctAnswerIndex'])
    })

    it('should reject a non-positive time limit with its message', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 0,
        timeLimit: 0,
      })
      expect(result.success).toBe(false)
      expect(result.error?.issues.map((issue) => issue.message)).toContain(
        'Time limit must be positive',
      )
    })

    it('should reject a correctAnswerIndex out of range', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 5,
      })
      expect(result.success).toBe(false)
    })

    it('should accept an optional Markdown context', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 1,
        context: 'Some **context**',
      })

      expect(result.success).toBe(true)
      expect(result.data?.context).toBe('Some **context**')
    })

    it('should reject a non-string context', () => {
      const result = FormQuestionSchema.safeParse({
        text: 'Q?',
        options: ['A', 'B'],
        correctAnswerIndex: 1,
        context: 42,
      })

      expect(result.success).toBe(false)
    })

    it('should accept a boolean question without options or a correct answer index', () => {
      const result = FormQuestionSchema.safeParse({ type: 'boolean', text: 'Q?' })

      expect(result.success).toBe(true)
    })

    it('should accept a boolean question while ignoring the single-choice options', () => {
      const result = FormQuestionSchema.safeParse({
        type: 'boolean',
        text: 'Q?',
        correctAnswer: false,
        options: ['', ''],
        correctAnswerIndex: 0,
      })

      expect(result.success).toBe(true)
    })

    it('should reject a single-choice question without options', () => {
      const result = FormQuestionSchema.safeParse({ text: 'Q?' })

      expect(result.success).toBe(false)
    })

    it('should reject a single-choice question without a correct answer index', () => {
      const result = FormQuestionSchema.safeParse({ text: 'Q?', options: ['A', 'B'] })

      expect(result.success).toBe(false)
    })
  })

  describe('QuizFormSchema', () => {
    const validForm = {
      title: 'Title',
      description: 'Description',
      tags: [],
      shuffleQuestions: false,
      shuffleAnswers: false,
      enableReviewMode: false,
      feedbackEnabled: false,
      questions: [{ text: 'Q?', options: ['A', 'B'], correctAnswerIndex: 0 }],
    }

    it('should accept a valid form', () => {
      expect(QuizFormSchema.safeParse(validForm).success).toBe(true)
    })

    it('should accept a valid form whose question is a boolean', () => {
      const result = QuizFormSchema.safeParse({
        ...validForm,
        questions: [{ type: 'boolean', text: 'Is the sky blue?' }],
      })

      expect(result.success).toBe(true)
    })

    function messagesFor(values: unknown): string[] {
      const result = QuizFormSchema.safeParse(values)
      return result.error?.issues.map((issue) => issue.message) ?? []
    }

    it('should reject an empty title with its message', () => {
      expect(messagesFor({ ...validForm, title: '' })).toContain('Title is required')
    })

    it('should reject an empty description with its message', () => {
      expect(messagesFor({ ...validForm, description: '' })).toContain('Description is required')
    })

    it('should reject no questions with its message', () => {
      expect(messagesFor({ ...validForm, questions: [] })).toContain(
        'At least one question is required',
      )
    })

    it('should reject a negative maxSkips with its message', () => {
      expect(messagesFor({ ...validForm, maxSkips: -1 })).toContain('Must be 0 or more')
    })

    it('should reject a non-positive timeLimit with its message', () => {
      expect(messagesFor({ ...validForm, timeLimit: 0 })).toContain('Time limit must be positive')
    })
  })
})
