import { describe, expect, it } from 'vitest'
import router from '../../router'

describe('router', () => {
  it('registers every route by its stable name and path', () => {
    const byName = new Map(router.getRoutes().map((route) => [route.name, route.path]))

    expect(byName.get('quiz-list')).toBe('/')
    expect(byName.get('quiz')).toBe('/quiz/:quizId')
    expect(byName.get('results')).toBe('/results')
    expect(byName.get('statistics')).toBe('/statistics')
    expect(byName.get('quiz-management')).toBe('/manage')
    expect(byName.get('quiz-create')).toBe('/create')
    expect(byName.get('quiz-edit')).toBe('/edit/:quizId')
    expect(byName.get('quiz-import-export')).toBe('/import-export')
    expect(byName.get('settings')).toBe('/settings')
    expect(byName.get('not-found')).toBe('/:pathMatch(.*)*')
    expect(router.getRoutes()).toHaveLength(10)
  })
})
