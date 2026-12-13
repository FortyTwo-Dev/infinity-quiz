import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useQuizManagement } from '../../composables/useQuizManagement'
import { setupTestPinia } from '../stores/setup'
import { useQuizStore } from '../../stores'
import { quizBuilder } from '../support/builders'

const router = { push: vi.fn<() => void>() }

vi.mock('vue-router', () => ({
  useRouter: () => router,
}))

function seedCatalogue() {
  const store = useQuizStore()
  store.addQuiz(quizBuilder({ id: 'a', title: 'Math', category: 'Science', tags: ['algebra'] }))
  store.addQuiz(quizBuilder({ id: 'b', title: 'History', category: 'Humanities', tags: ['war'] }))
  return store
}

describe('useQuizManagement', () => {
  beforeEach(() => {
    setupTestPinia()
    vi.clearAllMocks()
  })

  it('filters by search term', () => {
    seedCatalogue()

    const { searchTerm, filteredQuizzes } = useQuizManagement()
    searchTerm.value = 'math'

    expect(filteredQuizzes.value.map((quiz) => quiz.id)).toEqual(['a'])
  })

  it('filters by category', () => {
    seedCatalogue()

    const { selectedCategory, filteredQuizzes } = useQuizManagement()
    selectedCategory.value = 'Humanities'

    expect(filteredQuizzes.value.map((quiz) => quiz.id)).toEqual(['b'])
  })

  it('filters by tag', () => {
    seedCatalogue()

    const { selectedTag, filteredQuizzes } = useQuizManagement()
    selectedTag.value = 'algebra'

    expect(filteredQuizzes.value.map((quiz) => quiz.id)).toEqual(['a'])
  })

  it('clears every filter', () => {
    seedCatalogue()

    const { searchTerm, selectedCategory, selectedTag, filteredQuizzes, clearFilters } =
      useQuizManagement()
    searchTerm.value = 'math'
    selectedCategory.value = 'Science'
    selectedTag.value = 'algebra'

    clearFilters()

    expect(searchTerm.value).toBe('')
    expect(selectedCategory.value).toBeNull()
    expect(selectedTag.value).toBeNull()
    expect(filteredQuizzes.value).toHaveLength(2)
  })

  it('exposes the categories and tags of the catalogue', () => {
    seedCatalogue()

    const { allCategories, allTags } = useQuizManagement()

    expect(allCategories).toEqual(['Humanities', 'Science'])
    expect(allTags).toEqual(['algebra', 'war'])
  })

  it('deletes and duplicates a quiz', () => {
    const store = seedCatalogue()

    const { deleteQuiz, duplicateQuiz } = useQuizManagement()
    const copy = duplicateQuiz('a')

    expect(copy?.title).toBe('Math (Copy)')
    expect(store.quizzes).toHaveLength(3)

    deleteQuiz('b')
    expect(store.quizzes.map((quiz) => quiz.id)).not.toContain('b')
  })

  it('navigates to the edit, create and import/export routes', () => {
    const { navigateToEdit, navigateToCreate, navigateToImportExport } = useQuizManagement()

    navigateToEdit('a')
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-edit', params: { quizId: 'a' } })

    navigateToCreate()
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-create' })

    navigateToImportExport()
    expect(router.push).toHaveBeenCalledWith({ name: 'quiz-import-export' })
  })
})
