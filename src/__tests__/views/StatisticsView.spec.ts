import { beforeEach, describe, expect, it } from 'vitest'
import StatisticsView from '../../views/StatisticsView.vue'
import { setupTestPinia } from '../stores/setup'
import { mountWithRouter } from '../support/app-shell'

describe('StatisticsView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('shows the empty state without an attempt', async () => {
    const { wrapper } = await mountWithRouter(StatisticsView)

    expect(wrapper.text()).toContain('No attempts recorded yet')
  })
})
