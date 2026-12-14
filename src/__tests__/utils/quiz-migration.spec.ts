import { describe, it, expect } from 'vitest'
import { migrateQuestionTypes, migrateSessionQuestionTypes } from '../../utils/quiz-migration'

/** Parse a migration result, failing on a null the test did not expect. */
function parseDocument(raw: string | null) {
  expect(raw).not.toBeNull()

  return JSON.parse(raw ?? '')
}

const legacyQuestion = {
  id: 'question-1',
  text: 'Capital of France?',
  options: ['Paris', 'Lyon'],
  correctAnswerIndex: 0,
  explanation: 'Paris is the capital.',
}

const secondLegacyQuestion = {
  id: 'question-2',
  text: '2 + 2?',
  options: ['3', '4'],
  correctAnswerIndex: 1,
}

const catalogue = {
  version: 3,
  exportedAt: '2026-01-01T00:00:00.000Z',
  quizzes: [
    {
      id: 'quiz-1',
      title: 'Capitals',
      description: 'Cities',
      category: 'geo',
      questions: [legacyQuestion, secondLegacyQuestion],
    },
    {
      id: 'quiz-2',
      title: 'Branches',
      description: 'Git',
      questions: [
        {
          id: 'question-3',
          text: 'Default branch?',
          options: ['main', 'trunk'],
          correctAnswerIndex: 0,
        },
      ],
    },
  ],
}

describe('migrateQuestionTypes', () => {
  it('should add the single type to every question and keep every other field', () => {
    const migrated = parseDocument(migrateQuestionTypes(JSON.stringify(catalogue)))

    expect(migrated).toEqual({
      version: 3,
      exportedAt: '2026-01-01T00:00:00.000Z',
      quizzes: [
        {
          id: 'quiz-1',
          title: 'Capitals',
          description: 'Cities',
          category: 'geo',
          questions: [
            { ...legacyQuestion, type: 'single' },
            { ...secondLegacyQuestion, type: 'single' },
          ],
        },
        {
          id: 'quiz-2',
          title: 'Branches',
          description: 'Git',
          questions: [
            {
              id: 'question-3',
              text: 'Default branch?',
              options: ['main', 'trunk'],
              correctAnswerIndex: 0,
              type: 'single',
            },
          ],
        },
      ],
    })
  })

  it('should preserve an existing type, including a future one', () => {
    const raw = JSON.stringify({
      quizzes: [
        {
          id: 'quiz-1',
          title: 'Mixed',
          description: 'Already typed',
          questions: [
            { ...legacyQuestion, type: 'single' },
            {
              id: 'question-2',
              text: 'Pick every correct option',
              options: ['A', 'B'],
              correctAnswerIndex: 0,
              type: 'multiple',
            },
          ],
        },
      ],
    })

    const migrated = parseDocument(migrateQuestionTypes(raw))

    expect(migrated.quizzes[0].questions[0].type).toBe('single')
    expect(migrated.quizzes[0].questions[1].type).toBe('multiple')
  })

  it('should be idempotent', () => {
    const once = migrateQuestionTypes(JSON.stringify(catalogue))
    const twice = migrateQuestionTypes(once)

    expect(parseDocument(twice)).toEqual(parseDocument(once))
  })

  it('should return null for a missing payload or malformed JSON', () => {
    expect(migrateQuestionTypes(null)).toBeNull()
    expect(migrateQuestionTypes('not json')).toBeNull()
  })

  it('should return null when the payload carries no quizzes array', () => {
    expect(migrateQuestionTypes(JSON.stringify({}))).toBeNull()
    expect(migrateQuestionTypes(JSON.stringify({ quiz: [] }))).toBeNull()
    expect(migrateQuestionTypes(JSON.stringify({ quizzes: 'nope' }))).toBeNull()
  })

  it('should leave a quiz whose questions is not an array unchanged', () => {
    const raw = JSON.stringify({
      quizzes: [
        { id: 'quiz-1', title: 'Broken', description: 'No question list', questions: 'nope' },
        { id: 'quiz-2', title: 'Sound', description: 'One question', questions: [legacyQuestion] },
      ],
    })

    const migrated = parseDocument(migrateQuestionTypes(raw))

    expect(migrated.quizzes[0]).toEqual({
      id: 'quiz-1',
      title: 'Broken',
      description: 'No question list',
      questions: 'nope',
    })
    expect(migrated.quizzes[1].questions[0].type).toBe('single')
  })
})

describe('migrateSessionQuestionTypes', () => {
  const session = {
    quizId: 'quiz-1',
    currentIndex: 1,
    answers: [0],
    remainingSeconds: 120,
    shuffledQuiz: {
      id: 'quiz-1',
      title: 'Capitals',
      description: 'Cities',
      theme: { mode: 'dark', accent: 'green' },
      questions: [legacyQuestion, secondLegacyQuestion],
    },
  }

  it('should add the single type to every question of the shuffled quiz and keep every other field', () => {
    const migrated = parseDocument(migrateSessionQuestionTypes(JSON.stringify(session)))

    expect(migrated).toEqual({
      quizId: 'quiz-1',
      currentIndex: 1,
      answers: [0],
      remainingSeconds: 120,
      shuffledQuiz: {
        id: 'quiz-1',
        title: 'Capitals',
        description: 'Cities',
        theme: { mode: 'dark', accent: 'green' },
        questions: [
          { ...legacyQuestion, type: 'single' },
          { ...secondLegacyQuestion, type: 'single' },
        ],
      },
    })
  })

  it('should preserve an existing question type', () => {
    const raw = JSON.stringify({
      ...session,
      shuffledQuiz: {
        ...session.shuffledQuiz,
        questions: [{ ...legacyQuestion, type: 'multiple' }],
      },
    })

    const migrated = parseDocument(migrateSessionQuestionTypes(raw))

    expect(migrated.shuffledQuiz.questions[0].type).toBe('multiple')
  })

  it('should be idempotent', () => {
    const once = migrateSessionQuestionTypes(JSON.stringify(session))
    const twice = migrateSessionQuestionTypes(once)

    expect(parseDocument(twice)).toEqual(parseDocument(once))
  })

  it('should return null for a missing session or malformed JSON', () => {
    expect(migrateSessionQuestionTypes(null)).toBeNull()
    expect(migrateSessionQuestionTypes('not json')).toBeNull()
  })

  it('should return null when there is no shuffled quiz', () => {
    expect(migrateSessionQuestionTypes(JSON.stringify({ quizId: 'quiz-1' }))).toBeNull()
  })

  it('should return null when the shuffled quiz carries no questions array', () => {
    const raw = JSON.stringify({
      quizId: 'quiz-1',
      shuffledQuiz: { id: 'quiz-1', title: 'Capitals', description: 'Cities' },
    })

    expect(migrateSessionQuestionTypes(raw)).toBeNull()
    expect(
      migrateSessionQuestionTypes(
        JSON.stringify({
          quizId: 'quiz-1',
          shuffledQuiz: { id: 'quiz-1', title: 'Capitals', questions: 'nope' },
        }),
      ),
    ).toBeNull()
  })
})
