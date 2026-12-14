import { beforeEach, describe, expect, it } from 'vitest'
import ResultsView from '../../views/ResultsView.vue'
import { setupTestPinia } from '../stores/setup'
import { useQuizSessionStore, useQuizStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'
import { mountWithRouter } from '../support/app-shell'

describe('ResultsView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('shows an empty state without an attempt', async () => {
    const { wrapper } = await mountWithRouter(ResultsView)

    expect(wrapper.text()).toContain('No results to display')
  })

  it('shows the score of a completed attempt', async () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        title: 'Algebra',
        questions: [questionBuilder({ correctAnswerIndex: 0 })],
      }),
    )
    const session = useQuizSessionStore()
    session.selectQuiz('quiz-1')
    session.selectAnswer(0)
    session.completeQuiz()

    const { wrapper } = await mountWithRouter(ResultsView)

    expect(wrapper.text()).toContain('Algebra')
    expect(wrapper.text()).toMatch(/1\s*\/\s*1/)
  })
})
