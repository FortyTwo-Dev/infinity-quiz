import { beforeEach, describe, expect, it } from 'vitest'
import NotFoundView from '../../views/NotFoundView.vue'
import { setupTestPinia } from '../stores/setup'
import { mountWithRouter } from '../support/app-shell'

describe('NotFoundView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('renders the 404 message and a way back', async () => {
    const { wrapper } = await mountWithRouter(NotFoundView)

    expect(wrapper.text()).toContain('404')
    expect(wrapper.text()).toContain('Back to quiz list')
  })
})
