import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import QuizAnswerMultiple from '../../../components/quiz/card/QuizAnswerMultiple.vue'

type MultipleQuestion = {
  type: 'multiple'
  id: string
  text: string
  options: string[]
  correctAnswerIndices: number[]
}

type AnswerProps = {
  question: MultipleQuestion
  questionOptions: { option: string; originalIndex: number }[]
  selectedAnswer: number[] | null
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
}

const question: MultipleQuestion = {
  type: 'multiple',
  id: 'question-m',
  text: 'Which of these are prime?',
  options: ['2', '3', '4'],
  correctAnswerIndices: [0, 1],
}

const questionOptions = [
  { option: '2', originalIndex: 0 },
  { option: '3', originalIndex: 1 },
  { option: '4', originalIndex: 2 },
]

function mountAnswer(overrides: Partial<AnswerProps> = {}) {
  return mount(QuizAnswerMultiple, {
    props: {
      question,
      questionOptions,
      selectedAnswer: null,
      isAnswerVerified: false,
      isCurrentQuestionVerified: false,
      ...overrides,
    },
  })
}

function checkboxes(wrapper: ReturnType<typeof mountAnswer>) {
  return wrapper.findAll('input[type="checkbox"]')
}

function checkboxLabels(wrapper: ReturnType<typeof mountAnswer>): string[] {
  return checkboxes(wrapper).map((checkbox) => {
    const element = checkbox.element as HTMLInputElement
    return element.labels?.[0]?.textContent?.trim() ?? ''
  })
}

function optionStates(
  wrapper: ReturnType<typeof mountAnswer>,
): { text: string; state: string | undefined }[] {
  return wrapper.findAll('[data-state]').map((element) => ({
    text: element.text().trim(),
    state: element.attributes('data-state'),
  }))
}

describe('QuizAnswerMultiple', () => {
  it('renders one checkbox per option, in the given order, with the option as its label', () => {
    const wrapper = mountAnswer()

    expect(checkboxes(wrapper)).toHaveLength(3)
    expect(checkboxLabels(wrapper)).toEqual(['2', '3', '4'])
  })

  it('gives each checkbox the original index as its value', () => {
    const wrapper = mountAnswer()

    const inputs = checkboxes(wrapper).map((checkbox) => checkbox.element as HTMLInputElement)
    expect(inputs.map((input) => input.value)).toEqual(['0', '1', '2'])
  })

  it('keeps the shuffled order and the original index of each option', () => {
    const wrapper = mountAnswer({
      questionOptions: [
        { option: '4', originalIndex: 2 },
        { option: '2', originalIndex: 0 },
        { option: '3', originalIndex: 1 },
      ],
    })

    expect(checkboxLabels(wrapper)).toEqual(['4', '2', '3'])
    const inputs = checkboxes(wrapper).map((checkbox) => checkbox.element as HTMLInputElement)
    expect(inputs.map((input) => input.value)).toEqual(['2', '0', '1'])
  })

  it('emits the whole selection as a sorted array when an option is checked', async () => {
    const wrapper = mountAnswer({ selectedAnswer: [2] })

    await checkboxes(wrapper)[1]!.setValue(true)

    expect(wrapper.emitted('select')).toEqual([[[1, 2]]])
  })

  it('emits the remaining selection when an option is unchecked', async () => {
    const wrapper = mountAnswer({ selectedAnswer: [0, 2] })

    await checkboxes(wrapper)[2]!.setValue(false)

    expect(wrapper.emitted('select')).toEqual([[[0]]])
  })

  it('emits an empty array when the last selected option is unchecked', async () => {
    const wrapper = mountAnswer({ selectedAnswer: [1] })

    await checkboxes(wrapper)[1]!.setValue(false)

    expect(wrapper.emitted('select')).toEqual([[[]]])
  })

  it('marks the chosen options before verification and leaves the others plain', () => {
    const wrapper = mountAnswer({ selectedAnswer: [0, 2] })

    expect(optionStates(wrapper)).toEqual([
      { text: '2', state: 'selected' },
      { text: '3', state: 'plain' },
      { text: '4', state: 'selected' },
    ])
  })

  it('reflects the selected state in the checkboxes themselves', () => {
    const wrapper = mountAnswer({ selectedAnswer: [0, 2] })

    expect(checkboxes(wrapper).map((box) => (box.element as HTMLInputElement).checked)).toEqual([
      true,
      false,
      true,
    ])
  })

  it('leaves every option plain when nothing is selected', () => {
    const wrapper = mountAnswer()

    expect(optionStates(wrapper)).toEqual([
      { text: '2', state: 'plain' },
      { text: '3', state: 'plain' },
      { text: '4', state: 'plain' },
    ])
  })

  it('marks every correct option and the selected wrong one once verified', () => {
    const wrapper = mountAnswer({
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

  it('shows every correct option even when the selection misses one', () => {
    const wrapper = mountAnswer({
      selectedAnswer: [0],
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: '2', state: 'correct' },
      { text: '3', state: 'correct' },
      { text: '4', state: 'plain' },
    ])
  })

  it('marks nothing selected as wrong on a verified empty answer', () => {
    const wrapper = mountAnswer({
      selectedAnswer: null,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: '2', state: 'correct' },
      { text: '3', state: 'correct' },
      { text: '4', state: 'plain' },
    ])
  })

  it('disables every checkbox once the current question is verified', () => {
    const wrapper = mountAnswer({
      selectedAnswer: [0],
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    for (const checkbox of checkboxes(wrapper)) {
      expect(checkbox.attributes('disabled')).toBeDefined()
    }
  })

  it('leaves every checkbox enabled before verification', () => {
    const wrapper = mountAnswer({ selectedAnswer: [0] })

    for (const checkbox of checkboxes(wrapper)) {
      expect(checkbox.attributes('disabled')).toBeUndefined()
    }
  })
})
