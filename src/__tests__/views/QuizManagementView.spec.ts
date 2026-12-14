import { beforeEach, describe, expect, it } from 'vitest'
import QuizManagementView from '../../views/QuizManagementView.vue'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { quizBuilder } from '../support/builders'
import { mountWithRouter } from '../support/app-shell'

describe('QuizManagementView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('shows the empty state when the catalogue is empty', async () => {
    const { wrapper } = await mountWithRouter(QuizManagementView)

    expect(wrapper.text()).toContain('No quizzes found')
  })

  it('lists the quiz titles of the catalogue', async () => {
    useQuizStore().addQuiz(quizBuilder({ title: 'Algebra' }))

    const { wrapper } = await mountWithRouter(QuizManagementView)

    expect(wrapper.text()).toContain('Algebra')
  })
})
