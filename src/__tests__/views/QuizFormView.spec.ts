import { beforeEach, describe, expect, it } from 'vitest'
import QuizFormView from '../../views/QuizFormView.vue'
import { setupTestPinia } from '../stores/setup'
import { mountWithRouter } from '../support/app-shell'

describe('QuizFormView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('starts a new quiz on the general step', async () => {
    const { wrapper } = await mountWithRouter(QuizFormView, { route: '/create' })

    expect(wrapper.text()).toContain('Create a quiz')
    expect(wrapper.text()).toContain('Step 1 of 4')
  })
})
