import { beforeEach, describe, expect, it } from 'vitest'
import QuizListView from '../../views/QuizListView.vue'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { quizBuilder } from '../support/builders'
import { mountWithRouter } from '../support/app-shell'

describe('QuizListView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('invites the user to create a quiz when the catalogue is empty', async () => {
    const { wrapper } = await mountWithRouter(QuizListView)

    expect(wrapper.text()).toContain('No quizzes yet')
  })

  it('lists the quizzes of the catalogue', async () => {
    useQuizStore().addQuiz(quizBuilder({ title: 'Algebra' }))

    const { wrapper } = await mountWithRouter(QuizListView)

    expect(wrapper.text()).toContain('Algebra')
  })
})
