import { describe, it, expect } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import QuizQuestionCard from '../../../components/quiz/card/QuizQuestionCard.vue'
import { buttonNamed } from '../../support/accessibility'

type SingleQuestion = {
  type?: 'single'
  id: string
  text: string
  options: string[]
  correctAnswerIndex: number
  timeLimit?: number
  context?: string
}

type BooleanQuestion = {
  type: 'boolean'
  id: string
  text: string
  correctAnswer: boolean
  timeLimit?: number
  context?: string
}

type MultipleQuestion = {
  type: 'multiple'
  id: string
  text: string
  options: string[]
  correctAnswerIndices: number[]
  timeLimit?: number
  context?: string
}

type Question = SingleQuestion | BooleanQuestion | MultipleQuestion

type CardProps = {
  question: Question
  questionOptions: { option: string; originalIndex: number }[]
  selectedAnswer: number | number[] | boolean | null
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
  hasPreviousQuestion: boolean
  hasNextQuestion: boolean
  canSkip: boolean
  remainingSkips: number | null
  hasFeedbackEnabled: boolean
  hasTimeLimit: boolean
}

const baseQuestion: SingleQuestion = {
  id: 'q1',
  text: 'What is 2 + 2?',
  options: ['3', '4'],
  correctAnswerIndex: 1,
}

const shuffledOptions = [
  { option: '4', originalIndex: 1 },
  { option: '3', originalIndex: 0 },
]

function mountCard(overrides: Partial<CardProps> = {}) {
  return mount(QuizQuestionCard, {
    props: {
      question: baseQuestion,
      questionOptions: shuffledOptions,
      selectedAnswer: null,
      isAnswerVerified: false,
      isCurrentQuestionVerified: false,
      hasPreviousQuestion: true,
      hasNextQuestion: true,
      canSkip: false,
      remainingSkips: null,
      hasFeedbackEnabled: false,
      hasTimeLimit: false,
      ...overrides,
    },
  })
}

function radios(wrapper: VueWrapper) {
  return wrapper.findAll('input[type="radio"]')
}

function radioLabels(wrapper: VueWrapper): string[] {
  return radios(wrapper).map((radio) => {
    const element = radio.element as HTMLInputElement
    return element.labels?.[0]?.textContent?.trim() ?? ''
  })
}

function optionStates(wrapper: VueWrapper): { text: string; state: string | undefined }[] {
  return wrapper.findAll('[data-state]').map((element) => ({
    text: element.text().trim(),
    state: element.attributes('data-state'),
  }))
}

function cardTitle(wrapper: VueWrapper) {
  return wrapper
    .findAll('h1,h2,h3,h4,h5,h6')
    .find((heading) => heading.text() === baseQuestion.text)
}

describe('QuizQuestionCard', () => {
  it('renders the question text as the card title', () => {
    const wrapper = mountCard()

    expect(cardTitle(wrapper)).toBeDefined()
  })

  it('renders one radio per option, in the given order, with the option as its label', () => {
    const wrapper = mountCard()

    expect(radios(wrapper)).toHaveLength(2)
    expect(radioLabels(wrapper)).toEqual(['4', '3'])
  })

  it('gives each radio the original index as its value and the question id as its name', () => {
    const wrapper = mountCard()

    const inputs = radios(wrapper).map((radio) => radio.element as HTMLInputElement)
    expect(inputs.map((input) => input.value)).toEqual(['1', '0'])
    expect(inputs.map((input) => input.name)).toEqual(['q1', 'q1'])
  })

  it.each([
    [0, 1],
    [1, 0],
  ])(
    'emits select with the original index when radio %s is checked',
    async (position, expected) => {
      const wrapper = mountCard()

      await radios(wrapper)[position]!.setValue()

      expect(wrapper.emitted('select')?.[0]).toEqual([expected])
    },
  )

  it('marks the selected option while the answer is not verified', () => {
    const wrapper = mountCard({ selectedAnswer: 1 })

    expect(optionStates(wrapper)).toEqual([
      { text: '4', state: 'selected' },
      { text: '3', state: 'plain' },
    ])
  })

  it('marks every option plain when nothing is selected', () => {
    const wrapper = mountCard()

    expect(optionStates(wrapper)).toEqual([
      { text: '4', state: 'plain' },
      { text: '3', state: 'plain' },
    ])
  })

  it('marks the correct option and the wrongly selected one once verified', () => {
    const wrapper = mountCard({
      selectedAnswer: 0,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: '4', state: 'correct' },
      { text: '3', state: 'wrong' },
    ])
  })

  it('leaves the unselected, incorrect options plain once verified', () => {
    const wrapper = mountCard({
      question: {
        id: 'q2',
        text: 'Pick C',
        options: ['A', 'B', 'C'],
        correctAnswerIndex: 2,
      },
      questionOptions: [
        { option: 'A', originalIndex: 0 },
        { option: 'C', originalIndex: 2 },
        { option: 'B', originalIndex: 1 },
      ],
      selectedAnswer: 0,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: 'A', state: 'wrong' },
      { text: 'C', state: 'correct' },
      { text: 'B', state: 'plain' },
    ])
  })

  it('disables the radios once verified', () => {
    const wrapper = mountCard({
      selectedAnswer: 1,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    for (const radio of radios(wrapper)) {
      expect(radio.attributes('disabled')).toBeDefined()
    }
  })

  it('renders the context as Markdown after the heading and before the options', () => {
    const wrapper = mountCard({
      question: {
        ...baseQuestion,
        context: '```ts\nconst answer = 42\n```',
      },
    })

    const html = wrapper.html()
    const heading = html.indexOf(baseQuestion.text)
    const prose = html.indexOf('quiz-prose')
    const firstOption = html.indexOf('type="radio"')

    expect(prose).toBeGreaterThan(heading)
    expect(prose).toBeLessThan(firstOption)
    expect(wrapper.find('.quiz-prose pre').exists()).toBe(true)
    expect(wrapper.find('.quiz-prose').text()).toContain('const answer = 42')
  })

  it('keeps the question text as the heading when a context is present', () => {
    const wrapper = mountCard({ question: { ...baseQuestion, context: 'Some context.' } })

    expect(cardTitle(wrapper)).toBeDefined()
  })

  it('renders no prose block without a context', () => {
    const wrapper = mountCard()

    expect(wrapper.find('.quiz-prose').exists()).toBe(false)
  })

  it('renders the options after the heading', () => {
    const wrapper = mountCard()
    const html = wrapper.html()

    expect(html.indexOf('type="radio"')).toBeGreaterThan(html.indexOf(baseQuestion.text))
  })

  it('wraps its content in no scrolling area', () => {
    const wrapper = mountCard({ question: { ...baseQuestion, context: 'Some context.' } })

    expect(wrapper.find('.quiz-question-scroll').exists()).toBe(false)
  })

  it('renders its action controls inside the card, after the options', () => {
    const wrapper = mountCard({ canSkip: true, remainingSkips: 2 })

    const previous = buttonNamed(wrapper, 'Previous')
    const skip = buttonNamed(wrapper, 'Skip (2)')
    const next = buttonNamed(wrapper, 'Next')

    for (const control of [previous, skip, next]) {
      expect(wrapper.element.contains(control.element)).toBe(true)
    }

    const lastOption = radios(wrapper)[radios(wrapper).length - 1]!
    expect(
      lastOption.element.compareDocumentPosition(previous.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('forwards the events of its action controls', async () => {
    const wrapper = mountCard({ selectedAnswer: 1, canSkip: true, remainingSkips: 2 })

    await buttonNamed(wrapper, 'Previous').trigger('click')
    await buttonNamed(wrapper, 'Skip (2)').trigger('click')
    await buttonNamed(wrapper, 'Next').trigger('click')

    expect(wrapper.emitted('previous')).toHaveLength(1)
    expect(wrapper.emitted('skip')).toHaveLength(1)
    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  describe('boolean question', () => {
    const booleanQuestion: BooleanQuestion = {
      type: 'boolean',
      id: 'q-b',
      text: 'Is the sky blue?',
      correctAnswer: true,
    }

    it('renders a True/False control instead of the option list', () => {
      const wrapper = mountCard({ question: booleanQuestion, questionOptions: [] })

      expect(radios(wrapper)).toHaveLength(2)
      expect(radioLabels(wrapper)).toEqual(['True', 'False'])
      const inputs = radios(wrapper).map((radio) => radio.element as HTMLInputElement)
      expect(inputs.map((input) => input.value)).toEqual(['true', 'false'])
      expect(inputs.map((input) => input.name)).toEqual(['q-b', 'q-b'])
    })

    it('emits the boolean when a True/False option is chosen', async () => {
      const wrapper = mountCard({ question: booleanQuestion, questionOptions: [] })

      await radios(wrapper)[0]!.setValue()
      await radios(wrapper)[1]!.setValue()

      expect(wrapper.emitted('select')).toEqual([[true], [false]])
    })

    it('marks the chosen boolean before verification', () => {
      const wrapper = mountCard({
        question: booleanQuestion,
        questionOptions: [],
        selectedAnswer: false,
      })

      expect(optionStates(wrapper)).toEqual([
        { text: 'True', state: 'plain' },
        { text: 'False', state: 'selected' },
      ])
    })

    it('marks the correct value and the wrong choice once verified', () => {
      const wrapper = mountCard({
        question: booleanQuestion,
        questionOptions: [],
        selectedAnswer: false,
        isAnswerVerified: true,
        isCurrentQuestionVerified: true,
      })

      expect(optionStates(wrapper)).toEqual([
        { text: 'True', state: 'correct' },
        { text: 'False', state: 'wrong' },
      ])
    })
  })

  describe('multiple question', () => {
    const multipleQuestion: MultipleQuestion = {
      type: 'multiple',
      id: 'q-m',
      text: 'Which are prime?',
      options: ['2', '3', '4'],
      correctAnswerIndices: [0, 1],
    }

    const multipleOptions = [
      { option: '2', originalIndex: 0 },
      { option: '3', originalIndex: 1 },
      { option: '4', originalIndex: 2 },
    ]

    function checkboxes(wrapper: VueWrapper) {
      return wrapper.findAll('input[type="checkbox"]')
    }

    function checkboxLabels(wrapper: VueWrapper): string[] {
      return checkboxes(wrapper).map((checkbox) => {
        const element = checkbox.element as HTMLInputElement
        return element.labels?.[0]?.textContent?.trim() ?? ''
      })
    }

    it('renders a checkbox per option instead of the single-choice radios', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
      })

      expect(checkboxes(wrapper)).toHaveLength(3)
      expect(checkboxLabels(wrapper)).toEqual(['2', '3', '4'])
      expect(radios(wrapper)).toHaveLength(0)
    })

    it('gives each checkbox the original index as its value', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: [
          { option: '4', originalIndex: 2 },
          { option: '2', originalIndex: 0 },
          { option: '3', originalIndex: 1 },
        ],
      })

      const inputs = checkboxes(wrapper).map((box) => box.element as HTMLInputElement)
      expect(inputs.map((input) => input.value)).toEqual(['2', '0', '1'])
    })

    it('emits a number array carrying the original index when an option is checked', async () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
      })

      await checkboxes(wrapper)[2]!.setValue(true)

      expect(wrapper.emitted('select')?.[0]).toEqual([[2]])
    })

    it('marks the selected options before verification', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
        selectedAnswer: [0, 2],
      })

      expect(optionStates(wrapper)).toEqual([
        { text: '2', state: 'selected' },
        { text: '3', state: 'plain' },
        { text: '4', state: 'selected' },
      ])
    })

    it('marks the correct options and the selected wrong one once verified', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
        selectedAnswer: [0, 2],
        isAnswerVerified: true,
        isCurrentQuestionVerified: true,
      })

      expect(optionStates(wrapper)).toEqual([
        { text: '2', state: 'correct' },
        { text: '3', state: 'correct' },
        { text: '4', state: 'wrong' },
      ])
    })

    it('disables the checkboxes once verified', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
        selectedAnswer: [0],
        isAnswerVerified: true,
        isCurrentQuestionVerified: true,
      })

      for (const checkbox of checkboxes(wrapper)) {
        expect(checkbox.attributes('disabled')).toBeDefined()
      }
    })

    it('keeps the question text as the heading above the checkbox group', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        questionOptions: multipleOptions,
      })

      expect(
        wrapper
          .findAll('h1,h2,h3,h4,h5,h6')
          .some((heading) => heading.text() === multipleQuestion.text),
      ).toBe(true)
      expect(wrapper.html().indexOf('type="checkbox"')).toBeGreaterThan(
        wrapper.html().indexOf(multipleQuestion.text),
      )
    })
  })
})
