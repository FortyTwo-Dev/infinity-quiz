import { describe, it, expect } from 'vitest'
import { getPercentage, isPassed } from '../../utils/score'

describe('getPercentage', () => {
  it('should return 0 when total is 0', () => {
    expect(getPercentage(0, 0)).toBe(0)
  })

  it('should return 0 when score is 0', () => {
    expect(getPercentage(0, 10)).toBe(0)
  })

  it('should return 50 when score is half of total', () => {
    expect(getPercentage(5, 10)).toBe(50)
  })

  it('should return 100 when score equals total', () => {
    expect(getPercentage(10, 10)).toBe(100)
  })

  it('should round the result', () => {
    expect(getPercentage(1, 3)).toBe(33)
    expect(getPercentage(2, 3)).toBe(67)
  })
})

describe('isPassed', () => {
  it('should return false when total is 0', () => {
    expect(isPassed(0, 0)).toBe(false)
  })

  it('should return true at exactly the pass threshold', () => {
    expect(isPassed(6, 10)).toBe(true)
  })

  it('should return false just below the pass threshold', () => {
    expect(isPassed(5, 10)).toBe(false)
  })

  it('should use the exact ratio, not the rounded percentage', () => {
    // 59.6% rounds to 60 but must not pass
    expect(getPercentage(56, 94)).toBe(60)
    expect(isPassed(56, 94)).toBe(false)
  })

  it('should return true when all answers are correct', () => {
    expect(isPassed(10, 10)).toBe(true)
  })
})
