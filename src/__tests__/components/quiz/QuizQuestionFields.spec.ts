import { normalize } from '../../support/accessibility'
import { describe, it, expect } from 'vitest'
import { nextTick } from 'vue'
import QuizQuestionFields from '../../../components/quiz/form/QuizQuestionFields.vue'
import { FormQuestionSchema } from '../../../utils/validation'
import {
  control,
  controlMatching,
  mountInForm,
  questionFixture,
  type Wrapper,
} from '../../support/form'

function questionTextControl(wrapper: Wrapper) {
  const byName = controlMatching(wrapper, /Question text/i)
  if (byName) return byName

  return wrapper
    .findAll('textarea, input')
    .find((candidate) => /^question-\d+-text$/.test(candidate.attributes('id') ?? ''))
}

function mountStep(
  props: { questionIndex?: number; totalQuestions?: number; canRemove?: boolean } = {},
  questionCount = 1,
) {
  const questions = questionFixture(questionCount)
  return mountInForm(QuizQuestionFields, {
    initialValues: { questions },
    props: {
      questionIndex: props.questionIndex ?? 0,
      totalQuestions: props.totalQuestions ?? questions.length,
      canRemove: props.canRemove ?? false,
    },
  })
}

function stepComponent(wrapper: Wrapper) {
  return wrapper.findComponent(QuizQuestionFields)
}

/** Reveal the advanced section when the step still starts it collapsed. */
async function expandAdvanced(wrapper: Wrapper) {
  const toggle = control(wrapper, 'Advanced options')
  if (toggle && toggle.attributes('aria-expanded') === 'false') {
    await toggle.trigger('click')
    await nextTick()
  }
}

const contextLabel = 'Context (optional, Markdown)'

function contextField(wrapper: Wrapper) {
  return control(wrapper, contextLabel)
}

describe('QuizQuestionFields', () => {
  it('titles the card after the question index', () => {
    expect(normalize(mountStep({ questionIndex: 0 }).wrapper.text())).toContain('Question 1')
  })

  it('titles the third question card accordingly', () => {
    expect(normalize(mountStep({ questionIndex: 2 }, 3).wrapper.text())).toContain('Question 3')
  })

  it('hides the remove control when the question cannot be removed', () => {
    const { wrapper } = mountStep({ canRemove: false })

    expect(control(wrapper, 'Remove question 1')).toBeUndefined()
  })

  it('emits remove when the remove control is activated', async () => {
    const { wrapper } = mountStep({ canRemove: true })

    const remove = control(wrapper, 'Remove question 1')
    expect(remove).toBeDefined()
    await remove!.trigger('click')
    await nextTick()

    expect(stepComponent(wrapper).emitted('remove')).toHaveLength(1)
  })

  it('stores the question text in the form', async () => {
    const { wrapper, form } = mountStep()

    const text = questionTextControl(wrapper)
    expect(text).toBeDefined()
    await text!.setValue('What is the capital of France?')
    await nextTick()

    expect(form.values.questions[0].text).toBe('What is the capital of France?')
  })

  it('renders one row per option with an input, a radio and a remove control', () => {
    const { wrapper } = mountStep()

    expect(control(wrapper, 'Option 1')).toBeDefined()
    expect(control(wrapper, 'Option 2')).toBeDefined()
    expect(control(wrapper, 'Mark option 1 as correct')).toBeDefined()
    expect(control(wrapper, 'Mark option 2 as correct')).toBeDefined()
    expect(control(wrapper, 'Remove option 1')).toBeDefined()
    expect(control(wrapper, 'Remove option 2')).toBeDefined()
  })

  it('disables both remove-option controls while only two options remain', () => {
    const { wrapper } = mountStep()

    expect(control(wrapper, 'Remove option 1')!.attributes('disabled')).toBeDefined()
    expect(control(wrapper, 'Remove option 2')!.attributes('disabled')).toBeDefined()
  })

  it('appends an option and enables the remove controls', async () => {
    const { wrapper } = mountStep()

    const add = control(wrapper, 'Add option')
    expect(add).toBeDefined()
    await add!.trigger('click')
    await nextTick()

    expect(control(wrapper, 'Option 3')).toBeDefined()
    expect(control(wrapper, 'Mark option 3 as correct')).toBeDefined()
    expect(control(wrapper, 'Remove option 1')!.attributes('disabled')).toBeUndefined()
    expect(control(wrapper, 'Remove option 2')!.attributes('disabled')).toBeUndefined()
    expect(control(wrapper, 'Remove option 3')!.attributes('disabled')).toBeUndefined()
  })

  it('stores the index of the option whose radio is chosen', async () => {
    const { wrapper, form } = mountStep()

    await control(wrapper, 'Add option')!.trigger('click')
    await nextTick()

    await control(wrapper, 'Mark option 3 as correct')!.setValue()
    await nextTick()

    expect(form.values.questions[0].correctAnswerIndex).toBe(2)
  })

  it('starts with the advanced options collapsed', () => {
    const { wrapper } = mountStep()

    const toggle = control(wrapper, 'Advanced options')
    expect(toggle).toBeDefined()
    expect(toggle!.attributes('aria-expanded')).toBe('false')
    expect(controlMatching(wrapper, /explanation/i)).toBeUndefined()
  })

  it('reveals the explanation, the time limit and the shuffle checkbox once expanded', async () => {
    const { wrapper } = mountStep()

    await control(wrapper, 'Advanced options')!.trigger('click')
    await nextTick()

    expect(control(wrapper, 'Advanced options')!.attributes('aria-expanded')).toBe('true')
    expect(controlMatching(wrapper, /explanation/i)).toBeDefined()
    expect(controlMatching(wrapper, /time limit/i)).toBeDefined()
    expect(controlMatching(wrapper, /shuffle/i)).toBeDefined()
  })

  it('renders a Markdown context textarea keyed to the question index', async () => {
    const { wrapper } = mountStep()
    await expandAdvanced(wrapper)

    const field = contextField(wrapper)
    expect(field).toBeDefined()
    expect(field!.element.tagName).toBe('TEXTAREA')
    expect(field!.attributes('id')).toBe('question-0-context')
  })

  it('indexes the context textarea after the questionIndex prop', async () => {
    const { wrapper } = mountStep({ questionIndex: 1 }, 2)
    await expandAdvanced(wrapper)

    expect(contextField(wrapper)?.attributes('id')).toBe('question-1-context')
  })

  it('stores the context in the form', async () => {
    const { wrapper, form } = mountStep()
    await expandAdvanced(wrapper)

    await contextField(wrapper)!.setValue('Use **markdown**')
    await nextTick()

    expect(form.values.questions[0].context).toBe('Use **markdown**')
  })

  it('starts in Write mode with both context toggles exposed', async () => {
    const { wrapper } = mountStep()
    await expandAdvanced(wrapper)

    expect(control(wrapper, 'Write')?.attributes('aria-pressed')).toBe('true')
    expect(control(wrapper, 'Preview')?.attributes('aria-pressed')).toBe('false')
  })

  it('previews the context as rendered HTML and returns to the textarea', async () => {
    const { wrapper } = mountStep()
    await expandAdvanced(wrapper)
    await contextField(wrapper)!.setValue('Use **markdown**')
    await nextTick()

    await control(wrapper, 'Preview')!.trigger('click')
    await nextTick()

    const preview = wrapper.find('.quiz-context-preview')
    expect(preview.exists()).toBe(true)
    expect(preview.find('strong').text()).toBe('markdown')

    await control(wrapper, 'Write')!.trigger('click')
    await nextTick()

    expect(contextField(wrapper)?.element.tagName).toBe('TEXTAREA')
  })

  it('says there is nothing to preview for an empty context', async () => {
    const { wrapper } = mountStep()
    await expandAdvanced(wrapper)

    await control(wrapper, 'Preview')!.trigger('click')
    await nextTick()

    expect(normalize(wrapper.find('.quiz-context-preview').text())).toContain(
      'Nothing to preview yet.',
    )
  })

  it('labelled the explanation as Markdown', async () => {
    const { wrapper } = mountStep()
    await expandAdvanced(wrapper)

    expect(controlMatching(wrapper, /explanation[\s\S]*markdown/i)).toBeDefined()
  })

  describe('question type', () => {
    it('offers a question-type selector with every question type', () => {
      const { wrapper } = mountStep()

      const typeSelect = control(wrapper, 'Question type')
      expect(typeSelect).toBeDefined()
      expect(typeSelect!.element.tagName).toBe('SELECT')
      expect(typeSelect!.findAll('option').map((option) => option.text())).toEqual([
        'Single choice',
        'True / False',
        'Multiple choice',
      ])
    })

    it('switches to the True/False editor and hides the options editor', async () => {
      const { wrapper } = mountStep()
      expect(control(wrapper, 'Add option')).toBeDefined()

      await control(wrapper, 'Question type')!.setValue('boolean')
      await nextTick()

      expect(control(wrapper, 'True')).toBeDefined()
      expect(control(wrapper, 'False')).toBeDefined()
      expect(control(wrapper, 'Add option')).toBeUndefined()
      expect(control(wrapper, 'Mark option 1 as correct')).toBeUndefined()
    })

    it('stores the True/False choice as the correct answer', async () => {
      const { wrapper, form } = mountStep()
      await control(wrapper, 'Question type')!.setValue('boolean')
      await nextTick()

      await control(wrapper, 'False')!.setValue()
      await nextTick()

      expect(form.values.questions[0].correctAnswer).toBe(false)
    })

    it('keeps a stored boolean question in the True/False editor', async () => {
      const { wrapper, form } = mountInForm(QuizQuestionFields, {
        initialValues: {
          questions: [{ type: 'boolean', text: 'Q?', correctAnswer: false }],
        },
        props: { questionIndex: 0, totalQuestions: 1, canRemove: false },
      })
      await nextTick()

      expect(form.values.questions[0]?.type).toBe('boolean')
      expect(control(wrapper, 'True')).toBeDefined()
      expect(control(wrapper, 'False')).toBeDefined()
      expect((control(wrapper, 'False')!.element as HTMLInputElement).checked).toBe(true)
      expect(control(wrapper, 'Add option')).toBeUndefined()
      expect(control(wrapper, 'Mark option 1 as correct')).toBeUndefined()
    })

    describe('multiple question', () => {
      function mountMultiple() {
        return mountInForm(QuizQuestionFields, {
          initialValues: {
            questions: [
              {
                type: 'multiple',
                text: 'Which are prime?',
                options: ['2', '3', '4'],
                correctAnswerIndices: [0],
              },
            ],
          },
          props: { questionIndex: 0, totalQuestions: 1, canRemove: false },
        })
      }

      function correctnessControls(wrapper: Wrapper) {
        return wrapper.findAll('input[type="checkbox"]')
      }

      it('stores the multiple type when the selector is switched', async () => {
        const { wrapper, form } = mountStep()

        await control(wrapper, 'Question type')!.setValue('multiple')
        await nextTick()

        expect(form.values.questions[0]?.type).toBe('multiple')
      })

      it('shows the options editor with one checkbox per option and no correct-answer radio', async () => {
        const { wrapper } = mountStep()

        await control(wrapper, 'Question type')!.setValue('multiple')
        await nextTick()

        expect(control(wrapper, 'Option 1')).toBeDefined()
        expect(control(wrapper, 'Option 2')).toBeDefined()
        expect(control(wrapper, 'Add option')).toBeDefined()
        expect(control(wrapper, 'Mark option 1 as correct')!.element.tagName).toBe('INPUT')
        expect(
          (control(wrapper, 'Mark option 1 as correct')!.element as HTMLInputElement).type,
        ).toBe('checkbox')
        expect(correctnessControls(wrapper)).toHaveLength(2)
        expect(wrapper.findAll('input[type="radio"]')).toHaveLength(0)
      })

      it('stores the index of a checked option in the correct-index set', async () => {
        const { wrapper, form } = mountStep()
        await control(wrapper, 'Question type')!.setValue('multiple')
        await nextTick()

        await control(wrapper, 'Mark option 2 as correct')!.setValue(true)
        await nextTick()

        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([1])
      })

      it('keeps every checked index, sorted', async () => {
        const { wrapper, form } = mountMultiple()

        await control(wrapper, 'Mark option 3 as correct')!.setValue(true)
        await nextTick()

        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([0, 2])
      })

      it('removes the index when an option is unchecked', async () => {
        const { wrapper, form } = mountMultiple()

        await control(wrapper, 'Mark option 1 as correct')!.setValue(false)
        await nextTick()

        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([])
      })

      it('reflects a stored multiple question in the editor', () => {
        const { wrapper } = mountMultiple()

        expect(
          (control(wrapper, 'Mark option 1 as correct')!.element as HTMLInputElement).checked,
        ).toBe(true)
        expect(
          (control(wrapper, 'Mark option 2 as correct')!.element as HTMLInputElement).checked,
        ).toBe(false)
        expect(
          (control(wrapper, 'Mark option 3 as correct')!.element as HTMLInputElement).checked,
        ).toBe(false)
        expect((control(wrapper, 'Option 1')!.element as HTMLInputElement).value).toBe('2')
      })

      it('keeps the options and the correct indices across a type switch', async () => {
        const { wrapper, form } = mountMultiple()

        await control(wrapper, 'Question type')!.setValue('single')
        await nextTick()
        await control(wrapper, 'Question type')!.setValue('multiple')
        await nextTick()

        expect(form.values.questions[0]?.options).toEqual(['2', '3', '4'])
        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([0])
      })
    })

    describe('removing an option keeps the correct answer', () => {
      function mountSingle(options: string[], correctAnswerIndex: number) {
        return mountInForm(QuizQuestionFields, {
          initialValues: {
            questions: [{ type: 'single', text: 'Q?', options, correctAnswerIndex }],
          },
          props: { questionIndex: 0, totalQuestions: 1, canRemove: false },
        })
      }

      function mountMultiple(options: string[], correctAnswerIndices: number[]) {
        return mountInForm(QuizQuestionFields, {
          initialValues: {
            questions: [{ type: 'multiple', text: 'Which?', options, correctAnswerIndices }],
          },
          props: { questionIndex: 0, totalQuestions: 1, canRemove: false },
        })
      }

      async function removeOption(wrapper: Wrapper, optionNumber: number) {
        await control(wrapper, `Remove option ${optionNumber}`)!.trigger('click')
        await nextTick()
      }

      it('decrements a single correct answer when an earlier option is removed', async () => {
        const { wrapper, form } = mountSingle(['A', 'B', 'C'], 2)

        await removeOption(wrapper, 1)

        expect(form.values.questions[0]?.options).toEqual(['B', 'C'])
        expect(form.values.questions[0]?.correctAnswerIndex).toBe(1)
      })

      it('leaves a single correct answer unchanged when a later option is removed', async () => {
        const { wrapper, form } = mountSingle(['A', 'B', 'C'], 0)

        await removeOption(wrapper, 3)

        expect(form.values.questions[0]?.options).toEqual(['A', 'B'])
        expect(form.values.questions[0]?.correctAnswerIndex).toBe(0)
      })

      it('leaves no correct single answer when the correct option itself is removed', async () => {
        const { wrapper, form } = mountSingle(['A', 'B', 'C'], 1)

        await removeOption(wrapper, 2)

        expect(form.values.questions[0]?.options).toEqual(['A', 'C'])

        const parsed = FormQuestionSchema.safeParse(form.values.questions[0])
        expect(parsed.success).toBe(false)
        expect(parsed.error?.issues.map((issue) => issue.message)).toContain(
          'Select one of the available options',
        )
      })

      it('drops a removed correct index from a multiple answer', async () => {
        const { wrapper, form } = mountMultiple(['2', '3', '4'], [0, 1])

        await removeOption(wrapper, 1)

        expect(form.values.questions[0]?.options).toEqual(['3', '4'])
        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([0])
      })

      it('decrements every later multiple index when an earlier option is removed', async () => {
        const { wrapper, form } = mountMultiple(['2', '3', '4'], [1, 2])

        await removeOption(wrapper, 1)

        expect(form.values.questions[0]?.options).toEqual(['3', '4'])
        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([0, 1])
      })

      it('leaves earlier multiple indices unchanged when a later option is removed', async () => {
        const { wrapper, form } = mountMultiple(['2', '3', '4'], [0])

        await removeOption(wrapper, 3)

        expect(form.values.questions[0]?.options).toEqual(['2', '3'])
        expect(form.values.questions[0]?.correctAnswerIndices).toEqual([0])
      })
    })
  })
})
