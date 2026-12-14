import { describe, it, expect, beforeEach } from 'vitest'
import { useQuizStore } from '../../stores/quiz/quiz-store'
import type { Quiz, SingleChoiceQuestion } from '../../types/quiz'
import { setupTestPinia } from './setup'

/**
 * TST-6: duplication is deep. A copy owns its tags, a question's options and a
 * multiple question's correct-answer indices, in both directions.
 */
function createSourceQuiz(): Quiz {
  return {
    id: 'source-quiz',
    title: 'Source',
    description: 'A quiz duplicated by a test',
    category: 'Tests',
    tags: ['alpha', 'beta'],
    questions: [
      { id: 'q1', text: 'Single choice', options: ['A', 'B'], correctAnswerIndex: 0 },
      {
        type: 'multiple',
        id: 'q2',
        text: 'Multiple choice',
        options: ['A', 'B', 'C'],
        correctAnswerIndices: [0, 1],
      },
    ],
  }
}

function storedQuiz(id: string): Quiz {
  const quiz = useQuizStore().getQuizById(id)
  if (!quiz) throw new Error(`quiz ${id} is not in the catalogue`)
  return quiz
}

function singleChoice(quiz: Quiz): SingleChoiceQuestion {
  const question = quiz.questions[0]
  if (!question || question.type === 'multiple' || question.type === 'boolean') {
    throw new Error('expected a single-choice question first')
  }
  return question
}

function multipleChoice(quiz: Quiz): Extract<Quiz['questions'][number], { type: 'multiple' }> {
  const question = quiz.questions[1]
  if (question?.type !== 'multiple') throw new Error('expected a multiple question second')
  return question
}

function duplicateSource() {
  const store = useQuizStore()
  store.addQuiz(createSourceQuiz())

  const duplicate = store.duplicateQuiz('source-quiz')
  if (!duplicate) throw new Error('duplicateQuiz returned null for a stored quiz')

  return { store, original: storedQuiz('source-quiz'), copy: storedQuiz(duplicate.id) }
}

describe('duplicateQuiz copies nested structures', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('keeps the new id and title convention', () => {
    const { store, original, copy } = duplicateSource()

    expect(copy.id).not.toBe(original.id)
    expect(copy.id).toContain('copy')
    expect(copy.title).toBe('Source (Copy)')
    expect(store.quizzes).toHaveLength(2)
  })

  it('keeps the copy tags independent of the original', () => {
    const { original, copy } = duplicateSource()

    copy.tags?.push('gamma')

    expect(copy.tags).toEqual(['alpha', 'beta', 'gamma'])
    expect(original.tags).toEqual(['alpha', 'beta'])
  })

  it('keeps the copy options independent of the original options', () => {
    const { original, copy } = duplicateSource()

    singleChoice(copy).options.push('C')

    expect(singleChoice(copy).options).toEqual(['A', 'B', 'C'])
    expect(singleChoice(original).options).toEqual(['A', 'B'])
  })

  it('keeps the copy correct-answer indices independent of the original', () => {
    const { original, copy } = duplicateSource()

    multipleChoice(copy).correctAnswerIndices.push(2)

    expect(multipleChoice(copy).correctAnswerIndices).toEqual([0, 1, 2])
    expect(multipleChoice(original).correctAnswerIndices).toEqual([0, 1])
  })

  it('keeps the original mutations out of the copy', () => {
    const { original, copy } = duplicateSource()

    original.tags?.push('original-only')
    singleChoice(original).options.push('original-only')
    multipleChoice(original).correctAnswerIndices.push(2)

    expect(copy.tags).toEqual(['alpha', 'beta'])
    expect(singleChoice(copy).options).toEqual(['A', 'B'])
    expect(multipleChoice(copy).correctAnswerIndices).toEqual([0, 1])
  })

  it('copies nested arrays by value at duplication time', () => {
    const { original, copy } = duplicateSource()

    expect(copy.tags).toEqual(original.tags)
    expect(singleChoice(copy).options).toEqual(singleChoice(original).options)
    expect(multipleChoice(copy).options).toEqual(multipleChoice(original).options)
    expect(multipleChoice(copy).correctAnswerIndices).toEqual(
      multipleChoice(original).correctAnswerIndices,
    )
  })

  it('duplicates a boolean question without choice arrays', () => {
    const store = useQuizStore()
    store.addQuiz({
      id: 'boolean-quiz',
      title: 'Boolean',
      description: 'A quiz with a boolean question',
      questions: [{ type: 'boolean', id: 'q-b', text: 'Is it true?', correctAnswer: true }],
    })

    const duplicate = store.duplicateQuiz('boolean-quiz')
    if (!duplicate) throw new Error('duplicateQuiz returned null for a stored quiz')

    const [question] = duplicate.questions
    if (question?.type !== 'boolean') throw new Error('expected a boolean question')

    expect(question.type).toBe('boolean')
    expect(question.correctAnswer).toBe(true)
    expect(question).not.toHaveProperty('options')
    expect(question).not.toHaveProperty('correctAnswerIndices')
  })
})
