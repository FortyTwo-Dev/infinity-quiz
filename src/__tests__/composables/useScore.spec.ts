import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { useScore } from '../../composables/useScore'

describe('useScore', () => {
  describe('percentage', () => {
    it('should return 0 when total is 0', () => {
      const { percentage } = useScore(0, 0)
      expect(percentage.value).toBe(0)
    })

    it('should return rounded value', () => {
      const { percentage } = useScore(3, 1)
      expect(percentage.value).toBe(33)
    })

    it('should be reactive to refs', () => {
      const { percentage } = useScore(ref(10), ref(5))
      expect(percentage.value).toBe(50)
    })
  })

  describe('passed', () => {
    it('should reflect the pass threshold', () => {
      const { passed } = useScore(10, 6)
      expect(passed.value).toBe(true)
    })

    it('should be false below the threshold', () => {
      const { passed } = useScore(10, 5)
      expect(passed.value).toBe(false)
    })
  })

  describe('formattedScore', () => {
    it('should return formatted string', () => {
      const { formattedScore } = useScore(10, 5)
      expect(formattedScore.value).toBe('5 / 10')
    })

    it('should handle 0 total', () => {
      const { formattedScore } = useScore(0, 0)
      expect(formattedScore.value).toBe('0 / 0')
    })

    it('should keep a fractional score as is', () => {
      const { formattedScore } = useScore(2, 1.5)
      expect(formattedScore.value).toBe('1.5 / 2')
    })

    it('should drop the trailing zeros of a whole score', () => {
      const { formattedScore } = useScore(2, 2)
      expect(formattedScore.value).toBe('2 / 2')
    })

    it('should show a third of a question rounded to two decimals', () => {
      const { formattedScore } = useScore(3, 0.33)
      expect(formattedScore.value).toBe('0.33 / 3')
    })
  })

  describe('fractional percentage', () => {
    it('should round a fractional score to a whole percentage', () => {
      const { percentage } = useScore(2, 1.5)
      expect(percentage.value).toBe(75)
    })

    it('should keep the pass threshold on the exact ratio', () => {
      expect(useScore(10, 6).passed.value).toBe(true)
      expect(useScore(10, 5.9).passed.value).toBe(false)
    })
  })
})
