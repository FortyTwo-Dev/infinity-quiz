import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import QuizAnswerBoolean from '../../../components/quiz/card/QuizAnswerBoolean.vue'

type BooleanQuestion = {
  type: 'boolean'
  id: string
  text: string
  correctAnswer: boolean
}

type AnswerProps = {
  question: BooleanQuestion
  selectedAnswer: boolean | null
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
}

const question: BooleanQuestion = {
  type: 'boolean',
  id: 'question-b',
  text: 'Is the sky blue?',
  correctAnswer: true,
}

function mountAnswer(overrides: Partial<AnswerProps> = {}) {
  return mount(QuizAnswerBoolean, {
    props: {
      question,
      selectedAnswer: null,
      isAnswerVerified: false,
      isCurrentQuestionVerified: false,
      ...overrides,
    },
  })
}

function radios(wrapper: ReturnType<typeof mountAnswer>) {
  return wrapper.findAll('input[type="radio"]')
}

function radioLabels(wrapper: ReturnType<typeof mountAnswer>): string[] {
  return radios(wrapper).map((radio) => {
    const element = radio.element as HTMLInputElement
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

describe('QuizAnswerBoolean', () => {
  it('renders two radios labelled True and False, named after the question', () => {
    const wrapper = mountAnswer()

    expect(radios(wrapper)).toHaveLength(2)
    expect(radioLabels(wrapper)).toEqual(['True', 'False'])

    const inputs = radios(wrapper).map((radio) => radio.element as HTMLInputElement)
    expect(inputs.map((input) => input.value)).toEqual(['true', 'false'])
    expect(inputs.map((input) => input.name)).toEqual(['question-b', 'question-b'])
  })

  it('emits the boolean when a radio is chosen', async () => {
    const wrapper = mountAnswer()

    await radios(wrapper)[0]!.setValue()
    await radios(wrapper)[1]!.setValue()

    expect(wrapper.emitted('select')).toEqual([[true], [false]])
  })

  it('marks the chosen boolean before verification', () => {
    const wrapper = mountAnswer({ selectedAnswer: true })

    expect(optionStates(wrapper)).toEqual([
      { text: 'True', state: 'selected' },
      { text: 'False', state: 'plain' },
    ])
  })

  it('leaves both options plain when nothing is selected', () => {
    const wrapper = mountAnswer()

    expect(optionStates(wrapper)).toEqual([
      { text: 'True', state: 'plain' },
      { text: 'False', state: 'plain' },
    ])
  })

  it('marks the correct boolean and leaves the other plain once verified', () => {
    const wrapper = mountAnswer({
      selectedAnswer: true,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: 'True', state: 'correct' },
      { text: 'False', state: 'plain' },
    ])
  })

  it('marks the correct boolean and the wrong choice once verified', () => {
    const wrapper = mountAnswer({
      selectedAnswer: false,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    expect(optionStates(wrapper)).toEqual([
      { text: 'True', state: 'correct' },
      { text: 'False', state: 'wrong' },
    ])
  })

  it('disables both radios once the answer is verified', () => {
    const wrapper = mountAnswer({
      selectedAnswer: false,
      isAnswerVerified: true,
      isCurrentQuestionVerified: true,
    })

    for (const radio of radios(wrapper)) {
      expect(radio.attributes('disabled')).toBeDefined()
    }
  })
})
