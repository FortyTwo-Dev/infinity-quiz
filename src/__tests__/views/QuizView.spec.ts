import { beforeEach, describe, expect, it } from 'vitest'
import QuizView from '../../views/QuizView.vue'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { questionBuilder, quizBuilder } from '../support/builders'
import { mountWithRouter } from '../support/app-shell'

describe('QuizView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('renders the current question of the quiz named in the route', async () => {
    useQuizStore().addQuiz(
      quizBuilder({
        id: 'quiz-1',
        questions: [questionBuilder({ text: 'Capital of France?' })],
      }),
    )

    const { wrapper } = await mountWithRouter(QuizView, { route: '/quiz/quiz-1' })

    expect(wrapper.text()).toContain('Capital of France?')
    expect(wrapper.text()).toContain('Question 1 / 1')
  })
})
