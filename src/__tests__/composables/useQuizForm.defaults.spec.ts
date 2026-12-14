import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { useQuizForm } from '../../composables/useQuizForm'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'

const route = reactive({
  params: {} as Record<string, string>,
  query: {} as Record<string, string>,
})
const router = { push: vi.fn<() => void>(), replace: vi.fn<() => void>() }

vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => router }))

type Form = ReturnType<typeof useQuizForm>

const mounted: Array<ReturnType<typeof mount>> = []

/**
 * The composable builds a VeeValidate form, and its field array needs the
 * form context a component's setup provides. The host adds nothing else.
 */
function mountForm(quizId?: string): Form {
  let form!: Form
  const Host = defineComponent({
    setup() {
      form = useQuizForm(quizId)
      return () => h('div')
    },
  })
  mounted.push(mount(Host))
  return form
}

/** Fill the form with the minimum a valid new quiz needs. */
function fillValidQuiz(form: Form): void {
  form.setFieldValue('title', 'Brand new quiz')
  form.setFieldValue('description', 'A quiz written by the delegation spec')
  form.setFieldValue('questions', [
    {
      text: 'What is two plus two?',
      options: ['Three', 'Four'],
      correctAnswerIndex: 1,
    },
  ])
}

beforeEach(() => {
  setupTestPinia()
  route.params = {}
  route.query = {}
  vi.clearAllMocks()
})

afterEach(() => {
  while (mounted.length > 0) mounted.pop()?.unmount()
})

describe('useQuizForm defaults', () => {
  it('starts a new form with the documented defaults', () => {
    const { values } = mountForm()

    expect(values).toEqual({
      title: '',
      description: '',
      category: undefined,
      tags: [],
      timeLimit: undefined,
      shuffleQuestions: false,
      shuffleAnswers: false,
      maxSkips: undefined,
      enableReviewMode: false,
      feedbackEnabled: false,
      multipleScoring: 'strict',
      theme: undefined,
      questions: [
        {
          type: 'single',
          text: '',
          options: ['', ''],
          correctAnswerIndex: 0,
        },
      ],
    })
  })

  it('maps a stored quiz into the form in edit mode', () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        title: 'Saved quiz',
        description: 'The stored description',
        category: 'Science',
        tags: ['alpha', 'beta'],
        timeLimit: 45,
        enableReviewMode: true,
        feedbackEnabled: true,
        questions: [
          questionBuilder({
            id: 'question-7',
            text: 'Stored question?',
            options: ['Yes', 'No', 'Maybe'],
            correctAnswerIndex: 2,
          }),
        ],
      }),
    )

    const { values, isEditing } = mountForm('quiz-1')

    expect(isEditing.value).toBe(true)
    expect(values.title).toBe('Saved quiz')
    expect(values.description).toBe('The stored description')
    expect(values.category).toBe('Science')
    expect(values.tags).toEqual(['alpha', 'beta'])
    expect(values.timeLimit).toBe(45)
    expect(values.enableReviewMode).toBe(true)
    expect(values.feedbackEnabled).toBe(true)
    expect(values.questions).toHaveLength(1)
    expect(values.questions[0]?.id).toBe('question-7')
    expect(values.questions[0]?.text).toBe('Stored question?')
    expect(values.questions[0]?.options).toEqual(['Yes', 'No', 'Maybe'])
    expect(values.questions[0]?.correctAnswerIndex).toBe(2)
  })

  it('maps a stored boolean question into the form without options', () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        questions: [
          { type: 'boolean', id: 'boolean-7', text: 'Is the sky blue?', correctAnswer: false },
        ],
      }),
    )

    const { values } = mountForm('quiz-1')

    expect(values.questions).toHaveLength(1)
    expect(values.questions[0]?.type).toBe('boolean')
    expect(values.questions[0]?.text).toBe('Is the sky blue?')
    expect(values.questions[0]?.correctAnswer).toBe(false)
    expect(values.questions[0]).not.toHaveProperty('options')
    expect(values.questions[0]).not.toHaveProperty('correctAnswerIndex')
  })

  it('maps a stored multiple question into the form with its correct indices', () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        questions: [
          {
            type: 'multiple',
            id: 'multiple-7',
            text: 'Which are prime?',
            options: ['2', '3', '4'],
            correctAnswerIndices: [0, 1],
          },
        ],
      }),
    )

    const { values } = mountForm('quiz-1')

    expect(values.questions).toHaveLength(1)
    expect(values.questions[0]?.type).toBe('multiple')
    expect(values.questions[0]?.text).toBe('Which are prime?')
    expect(values.questions[0]?.options).toEqual(['2', '3', '4'])
    expect(values.questions[0]?.correctAnswerIndices).toEqual([0, 1])
    expect(values.questions[0]).not.toHaveProperty('correctAnswerIndex')
    expect(values.questions[0]).not.toHaveProperty('correctAnswer')
  })

  it('maps the stored multiple scoring mode into the form', () => {
    useQuizStore().addQuiz(quizBuilder({ id: 'quiz-1', multipleScoring: 'partial' }))

    const { values } = mountForm('quiz-1')

    expect(values.multipleScoring).toBe('partial')
  })

  it('defaults the multiple scoring mode to strict for a stored quiz without one', () => {
    useQuizStore().addQuiz(quizBuilder({ id: 'quiz-1' }))

    const { values } = mountForm('quiz-1')

    expect(values.multipleScoring).toBe('strict')
  })

  it('maps the stored theme selection to the form value', () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        theme: { mode: 'dark', accent: 'green' },
      }),
    )

    const { values } = mountForm('quiz-1')

    expect(values.theme).toBe('dark-green')
  })

  it('defaults the optional quiz fields when the stored quiz omits them', () => {
    useQuizStore().addQuiz(quizBuilder({ id: 'quiz-1' }))

    const { values } = mountForm('quiz-1')

    expect(values.category).toBeUndefined()
    expect(values.tags).toEqual([])
    expect(values.timeLimit).toBeUndefined()
    expect(values.maxSkips).toBeUndefined()
    expect(values.shuffleQuestions).toBe(false)
    expect(values.shuffleAnswers).toBe(false)
    expect(values.enableReviewMode).toBe(false)
    expect(values.feedbackEnabled).toBe(false)
    expect(values.theme).toBeUndefined()
  })

  it('reports the step position and refuses out-of-range steps', () => {
    const { currentStep, currentStepIndex, stepCount, isFirstStep, isLastStep, goToStep } =
      mountForm()

    expect(currentStep.value).toBe('general')
    expect(currentStepIndex.value).toBe(0)
    expect(stepCount).toBe(4)
    expect(isFirstStep.value).toBe(true)
    expect(isLastStep.value).toBe(false)

    goToStep(1)
    expect(currentStepIndex.value).toBe(1)
    expect(isFirstStep.value).toBe(false)

    goToStep(3)
    expect(isLastStep.value).toBe(true)

    goToStep(2)
    expect(isLastStep.value).toBe(false)

    goToStep(-1)
    expect(currentStepIndex.value).toBe(2)

    goToStep(4)
    expect(currentStepIndex.value).toBe(2)
  })

  it('advances only once the general step validates', async () => {
    const { currentStepIndex, setFieldValue, goToNextStep } = mountForm()

    await goToNextStep()
    expect(currentStepIndex.value).toBe(0)

    setFieldValue('title', 'Brand new quiz')
    setFieldValue('description', 'A quiz written by the delegation spec')
    await goToNextStep()

    expect(currentStepIndex.value).toBe(1)
  })

  it('validates a boolean question without requiring options', async () => {
    const form = mountForm()

    form.setFieldValue('title', 'Boolean quiz')
    form.setFieldValue('description', 'A quiz with a true or false question')
    form.setFieldValue('questions', [{ type: 'boolean', text: 'Is the sky blue?' }])
    form.goToStep(1)

    await form.goToNextStep()

    expect(form.currentStepIndex.value).toBe(2)
    expect(form.currentStep.value).toBe('settings')
  })

  it('appends and removes questions, keeping the last one', async () => {
    const { values, addQuestion, removeQuestionAt } = mountForm()

    expect(values.questions).toHaveLength(1)

    addQuestion()
    expect(values.questions).toHaveLength(2)
    expect(values.questions[1]).toEqual({
      type: 'single',
      text: '',
      options: ['', ''],
      correctAnswerIndex: 0,
    })

    removeQuestionAt(0)
    expect(values.questions).toHaveLength(1)

    removeQuestionAt(0)
    expect(values.questions).toHaveLength(1)
  })

  it('suggests the tags that are not selected and normalises new tags', () => {
    useQuizStore().addQuiz(quizBuilder({ id: 'quiz-1', tags: ['alpha', 'beta'] }))
    const { values, tagSuggestions, addTag, removeTag } = mountForm()

    expect(tagSuggestions.value).toEqual(expect.arrayContaining(['alpha', 'beta']))

    addTag('  alpha  ')
    expect(values.tags).toEqual(['alpha'])
    expect(tagSuggestions.value).not.toContain('alpha')

    addTag('   ')
    expect(values.tags).toEqual(['alpha'])

    addTag('alpha')
    expect(values.tags).toEqual(['alpha'])

    removeTag('alpha')
    expect(values.tags).toEqual([])
    expect(tagSuggestions.value).toContain('alpha')
  })

  it('submits a new quiz and normalises the empty optional fields', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    fillValidQuiz(form)
    form.setFieldValue('category', '')
    form.setFieldValue('questions', [
      {
        text: 'What is two plus two?',
        options: ['Three', 'Four'],
        correctAnswerIndex: 1,
        context: '   ',
      },
    ])

    await form.submit()

    expect(quizStore.quizzes).toHaveLength(1)
    const stored = quizStore.quizzes[0]
    expect(stored?.title).toBe('Brand new quiz')
    expect(stored?.description).toBe('A quiz written by the delegation spec')
    expect(stored?.category).toBeUndefined()
    expect(stored?.tags).toBeUndefined()
    expect(stored?.questions).toHaveLength(1)
    expect(stored?.questions[0]?.context).toBeUndefined()
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-management' })
  })

  it('submits a boolean question with its boolean answer', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    form.setFieldValue('title', 'Boolean quiz')
    form.setFieldValue('description', 'A quiz with a true or false question')
    form.setFieldValue('questions', [
      { type: 'boolean', text: 'Is the sky blue?', correctAnswer: false },
    ])

    await form.submit()

    expect(quizStore.quizzes).toHaveLength(1)
    const stored = quizStore.quizzes[0]?.questions[0]
    expect(stored).toMatchObject({
      type: 'boolean',
      text: 'Is the sky blue?',
      correctAnswer: false,
    })
    expect(stored).not.toHaveProperty('options')
    expect(stored).not.toHaveProperty('correctAnswerIndex')
  })

  it('defaults a boolean answer to True when the form carries none', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    form.setFieldValue('title', 'Boolean quiz')
    form.setFieldValue('description', 'A quiz with a true or false question')
    form.setFieldValue('questions', [{ type: 'boolean', text: 'Is the sky blue?' }])

    await form.submit()

    const stored = quizStore.quizzes[0]?.questions[0]
    expect(stored).toMatchObject({ type: 'boolean', correctAnswer: true })
  })

  it('submits a multiple question with its correct indices', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    form.setFieldValue('title', 'Multiple quiz')
    form.setFieldValue('description', 'A quiz with a multiple-answer question')
    form.setFieldValue('questions', [
      {
        type: 'multiple',
        text: 'Which are prime?',
        options: ['2', '3', '4'],
        correctAnswerIndices: [0, 1],
      },
    ])

    await form.submit()

    expect(quizStore.quizzes).toHaveLength(1)
    const stored = quizStore.quizzes[0]?.questions[0]
    expect(stored).toMatchObject({
      type: 'multiple',
      text: 'Which are prime?',
      options: ['2', '3', '4'],
      correctAnswerIndices: [0, 1],
    })
    expect(stored).not.toHaveProperty('correctAnswerIndex')
  })

  it('submits the partial multiple scoring mode', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    fillValidQuiz(form)
    form.setFieldValue('multipleScoring', 'partial')

    await form.submit()

    expect(quizStore.quizzes[0]?.multipleScoring).toBe('partial')
  })

  it('submits the strict multiple scoring mode by default', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    fillValidQuiz(form)

    await form.submit()

    expect(quizStore.quizzes[0]?.multipleScoring).toBe('strict')
  })

  it('validates a multiple question with options and at least one correct index', async () => {
    const form = mountForm()

    form.setFieldValue('title', 'Multiple quiz')
    form.setFieldValue('description', 'A quiz with a multiple-answer question')
    form.setFieldValue('questions', [
      {
        type: 'multiple',
        text: 'Which are prime?',
        options: ['2', '3', '4'],
        correctAnswerIndices: [0, 1],
      },
    ])
    form.goToStep(1)

    await form.goToNextStep()

    expect(form.currentStepIndex.value).toBe(2)
    expect(form.currentStep.value).toBe('settings')
  })

  it('refuses the questions step for a multiple question without a correct index', async () => {
    const form = mountForm()

    form.setFieldValue('title', 'Multiple quiz')
    form.setFieldValue('description', 'A quiz with a multiple-answer question')
    form.setFieldValue('questions', [
      {
        type: 'multiple',
        text: 'Which are prime?',
        options: ['2', '3', '4'],
        correctAnswerIndices: [],
      },
    ])
    form.goToStep(1)

    await form.goToNextStep()

    expect(form.currentStepIndex.value).toBe(1)
  })

  it('refuses the questions step for a multiple question without options', async () => {
    const form = mountForm()

    form.setFieldValue('title', 'Multiple quiz')
    form.setFieldValue('description', 'A quiz with a multiple-answer question')
    form.setFieldValue('questions', [
      { type: 'multiple', text: 'Which are prime?', correctAnswerIndices: [0] },
    ])
    form.goToStep(1)

    await form.goToNextStep()

    expect(form.currentStepIndex.value).toBe(1)
  })

  it('submits the selected theme as a theme selection', async () => {
    const quizStore = useQuizStore()
    const form = mountForm()

    fillValidQuiz(form)
    form.setFieldValue('theme', 'dark-green')

    await form.submit()

    expect(quizStore.quizzes).toHaveLength(1)
    expect(quizStore.quizzes[0]?.theme).toEqual({ mode: 'dark', accent: 'green' })
  })

  it('reloads the form from the stored quiz and returns to the first step', () => {
    useQuizStore().addQuiz(
      quizBuilder({ id: 'quiz-1', title: 'Stored title', description: 'Stored description' }),
    )
    const form = mountForm('quiz-1')

    form.setFieldValue('title', 'Draft title')
    form.goToStep(2)

    form.reloadQuizFromStore('quiz-1')

    expect(form.values.title).toBe('Stored title')
    expect(form.currentStepIndex.value).toBe(0)
  })

  it('keeps the entered values across a step change', async () => {
    const form = mountForm()

    form.setFieldValue('title', 'Kept title')
    form.setFieldValue('description', 'A quiz written by the delegation spec')
    await form.goToNextStep()
    form.goToStep(0)

    expect(form.values.title).toBe('Kept title')
  })
})
