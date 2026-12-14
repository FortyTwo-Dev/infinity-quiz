import { beforeEach, describe, expect, it } from 'vitest'
import QuizImportExportView from '../../views/QuizImportExportView.vue'
import { setupTestPinia } from '../stores/setup'
import { mountWithRouter } from '../support/app-shell'

describe('QuizImportExportView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('renders both the import and the export surfaces', async () => {
    const { wrapper } = await mountWithRouter(QuizImportExportView)

    expect(wrapper.text()).toContain('Import / Export')
    expect(wrapper.text()).toContain('Export')
    expect(wrapper.text()).toContain('Import')
  })
})
