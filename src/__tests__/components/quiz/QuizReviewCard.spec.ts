import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import QuizReviewCard from '../../../components/quiz/card/QuizReviewCard.vue'
import { ItBadge } from '@/components/itheme'

type SingleQuestion = {
  type?: 'single'
  id: string
  text: string
  options: string[]
  correctAnswerIndex: number
  context?: string
}

type BooleanQuestion = {
  type: 'boolean'
  id: string
  text: string
  correctAnswer: boolean
  context?: string
}

type MultipleQuestion = {
  type: 'multiple'
  id: string
  text: string
  options: string[]
  correctAnswerIndices: number[]
  context?: string
}

type Question = SingleQuestion | BooleanQuestion | MultipleQuestion

type QuestionResult = {
  question: Question
  userAnswer: number | number[] | boolean | null
  isCorrect: boolean
  isSkipped: boolean
}

const baseResult: QuestionResult = {
  question: {
    id: 'question-1',
    text: 'What is the capital of France?',
    options: ['Paris', 'Rome', 'Oslo'],
    correctAnswerIndex: 0,
  },
  userAnswer: 1,
  isCorrect: false,
  isSkipped: false,
}

function mountCard(
  overrides: Partial<QuestionResult> = {},
  props: { showFeedback?: boolean } = {},
) {
  return mount(QuizReviewCard, {
    props: { questionResult: { ...baseResult, ...overrides }, ...props },
  })
}

function optionRows(wrapper: ReturnType<typeof mountCard>) {
  return wrapper.findAll('[data-state]').filter((node) => node.element !== wrapper.element)
}

function optionStates(wrapper: ReturnType<typeof mountCard>) {
  return optionRows(wrapper).map((row) => row.attributes('data-state'))
}

function feedback(wrapper: ReturnType<typeof mountCard>) {
  return wrapper
    .findAll('p')
    .find((paragraph) => paragraph.text().startsWith('The correct answer was'))
}

describe('QuizReviewCard', () => {
  it.each([
    {
      state: 'skipped',
      overrides: { isSkipped: true, userAnswer: null },
      label: 'Skipped',
      variant: 'warning',
    },
    {
      state: 'correct',
      overrides: { isCorrect: true, userAnswer: 0 },
      label: 'Correct',
      variant: 'success',
    },
    {
      state: 'incorrect',
      overrides: { isCorrect: false, isSkipped: false, userAnswer: 1 },
      label: 'Incorrect',
      variant: 'danger',
    },
  ])('shows the $state state with variant $variant', ({ overrides, label, variant }) => {
    const wrapper = mountCard(overrides)

    expect(wrapper.findComponent(ItBadge).text()).toBe(label)
    expect(wrapper.findComponent(ItBadge).props('variant')).toBe(variant)
    expect(wrapper.attributes('data-state')).toBe(variant)
  })

  it('renders the question text', () => {
    const wrapper = mountCard()

    expect(wrapper.text()).toContain('What is the capital of France?')
  })

  it('renders every option in order, prefixed by its letter', () => {
    const wrapper = mountCard()
    const rows = optionRows(wrapper)

    expect(rows).toHaveLength(3)
    expect(rows[0]?.text()).toMatch(/^A\s*Paris$/)
    expect(rows[1]?.text()).toMatch(/^B\s*Rome$/)
    expect(rows[2]?.text()).toMatch(/^C\s*Oslo$/)
  })

  it('marks the correct option as correct even when the user picked it', () => {
    const wrapper = mountCard({ userAnswer: 0, isCorrect: true })

    expect(optionStates(wrapper)).toEqual(['correct', 'plain', 'plain'])
  })

  it('marks a wrong selection as wrong and the correct option as correct', () => {
    const wrapper = mountCard({ userAnswer: 1, isCorrect: false, isSkipped: false })

    expect(optionStates(wrapper)).toEqual(['correct', 'wrong', 'plain'])
  })

  it('marks a selection on a skipped question as skipped', () => {
    const wrapper = mountCard({ userAnswer: 1, isSkipped: true })

    expect(optionStates(wrapper)).toEqual(['correct', 'skipped', 'plain'])
  })

  it('renders the correct answer sentence by default', () => {
    const wrapper = mountCard()

    expect(feedback(wrapper)?.text()).toBe('The correct answer was Paris')
  })

  it('renders the correct answer sentence when feedback is explicitly shown', () => {
    const wrapper = mountCard({}, { showFeedback: true })

    expect(feedback(wrapper)?.text()).toBe('The correct answer was Paris')
  })

  it('hides the correct answer sentence when feedback is turned off', () => {
    const wrapper = mountCard({}, { showFeedback: false })

    expect(feedback(wrapper)).toBeUndefined()
    expect(wrapper.text()).not.toContain('The correct answer was')
  })

  it('hides the correct answer sentence on a skipped question', () => {
    const wrapper = mountCard({ isSkipped: true, userAnswer: null }, { showFeedback: true })

    expect(feedback(wrapper)).toBeUndefined()
    expect(wrapper.text()).not.toContain('The correct answer was')
  })

  it('hides the correct answer sentence on a correct answer', () => {
    const wrapper = mountCard({ isCorrect: true, userAnswer: 0 }, { showFeedback: true })

    expect(feedback(wrapper)).toBeUndefined()
    expect(wrapper.text()).not.toContain('The correct answer was')
  })

  it('renders the sentence with an empty answer when the correct index is out of range', () => {
    const wrapper = mountCard(
      {
        question: {
          id: 'question-1',
          text: 'What is the capital of France?',
          options: ['Paris', 'Rome'],
          correctAnswerIndex: 9,
        },
      },
      { showFeedback: true },
    )

    expect(feedback(wrapper)?.text()).toBe('The correct answer was')
    expect(optionStates(wrapper)).toEqual(['plain', 'wrong'])
  })

  it('renders the question context as Markdown between the title and the options', () => {
    const wrapper = mountCard({
      question: { ...baseResult.question, context: 'Remember **this** first.' },
    })

    const prose = wrapper.find('.quiz-prose')
    expect(prose.exists()).toBe(true)
    expect(prose.find('strong').text()).toBe('this')
    expect(wrapper.html().indexOf('quiz-prose')).toBeGreaterThan(
      wrapper.html().indexOf(baseResult.question.text),
    )
    expect(
      prose.element.compareDocumentPosition(optionRows(wrapper)[0]!.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(prose.text()).not.toContain('**this**')
  })

  it('renders no prose block without a context', () => {
    const wrapper = mountCard()

    expect(wrapper.find('.quiz-prose').exists()).toBe(false)
  })

  describe('boolean question', () => {
    const booleanQuestion: BooleanQuestion = {
      type: 'boolean',
      id: 'question-b',
      text: 'Is the sky blue?',
      correctAnswer: true,
    }

    it('shows the correct answer and the given answer for a wrong boolean', () => {
      const wrapper = mountCard({
        question: booleanQuestion,
        userAnswer: false,
        isCorrect: false,
        isSkipped: false,
      })

      const answers = wrapper.find('.quiz-review-boolean').findAll('p')
      expect(answers.map((paragraph) => paragraph.text())).toEqual([
        'Correct answer: True',
        'Your answer: False',
      ])
      expect(wrapper.findComponent(ItBadge).text()).toBe('Incorrect')
      expect(wrapper.findComponent(ItBadge).props('variant')).toBe('danger')
      expect(wrapper.attributes('data-state')).toBe('danger')
      expect(optionRows(wrapper)).toHaveLength(0)
    })

    it('shows a correct boolean answer with its badge', () => {
      const wrapper = mountCard({
        question: { ...booleanQuestion, correctAnswer: false },
        userAnswer: false,
        isCorrect: true,
        isSkipped: false,
      })

      const answers = wrapper.find('.quiz-review-boolean').findAll('p')
      expect(answers.map((paragraph) => paragraph.text())).toEqual([
        'Correct answer: False',
        'Your answer: False',
      ])
      expect(wrapper.findComponent(ItBadge).text()).toBe('Correct')
      expect(wrapper.findComponent(ItBadge).props('variant')).toBe('success')
    })

    it('shows only the correct answer for a skipped boolean', () => {
      const wrapper = mountCard({
        question: booleanQuestion,
        userAnswer: null,
        isCorrect: false,
        isSkipped: true,
      })

      const answers = wrapper.find('.quiz-review-boolean').findAll('p')
      expect(answers.map((paragraph) => paragraph.text())).toEqual(['Correct answer: True'])
      expect(wrapper.findComponent(ItBadge).text()).toBe('Skipped')
      expect(wrapper.findComponent(ItBadge).props('variant')).toBe('warning')
    })
  })

  describe('multiple question', () => {
    const multipleQuestion: MultipleQuestion = {
      type: 'multiple',
      id: 'question-m',
      text: 'Which are prime?',
      options: ['2', '3', '4'],
      correctAnswerIndices: [0, 1],
    }

    it('lists every option and marks the correct set and the selected wrong option', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        userAnswer: [0, 2],
        isCorrect: false,
        isSkipped: false,
      })

      const rows = optionRows(wrapper)
      expect(rows).toHaveLength(3)
      expect(optionStates(wrapper)).toEqual(['correct', 'correct', 'wrong'])
      expect(rows[0]?.text()).toMatch(/^A\s*2$/)
      expect(rows[1]?.text()).toMatch(/^B\s*3$/)
      expect(rows[2]?.text()).toMatch(/^C\s*4$/)
    })

    it('shows the correct options joined by a comma when the answer is wrong', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        userAnswer: [2],
        isCorrect: false,
        isSkipped: false,
      })

      expect(feedback(wrapper)?.text()).toBe('The correct answer was 2, 3')
    })

    it('marks a complete selection as all correct and shows no correction', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        userAnswer: [1, 0],
        isCorrect: true,
        isSkipped: false,
      })

      expect(optionStates(wrapper)).toEqual(['correct', 'correct', 'plain'])
      expect(feedback(wrapper)).toBeUndefined()
      expect(wrapper.findComponent(ItBadge).text()).toBe('Correct')
      expect(wrapper.findComponent(ItBadge).props('variant')).toBe('success')
    })

    it('lists the options of a skipped multiple question with only the correct set marked', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        userAnswer: null,
        isCorrect: false,
        isSkipped: true,
      })

      expect(optionStates(wrapper)).toEqual(['correct', 'correct', 'plain'])
      expect(wrapper.findComponent(ItBadge).text()).toBe('Skipped')
      expect(feedback(wrapper)).toBeUndefined()
    })

    it('shows the correct options even when the selection is empty', () => {
      const wrapper = mountCard({
        question: multipleQuestion,
        userAnswer: [],
        isCorrect: false,
        isSkipped: false,
      })

      expect(optionStates(wrapper)).toEqual(['correct', 'correct', 'plain'])
      expect(feedback(wrapper)?.text()).toBe('The correct answer was 2, 3')
    })
  })
})
