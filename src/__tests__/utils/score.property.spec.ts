import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { getPercentage, isPassed } from '../../utils/score'

// A score that is achievable: 0 <= score <= total, total > 0.
const scoreWithinTotalArb = fc
  .integer({ min: 1, max: 1000 })
  .chain((total) => fc.tuple(fc.constant(total), fc.integer({ min: 0, max: total })))

describe('getPercentage (property-based)', () => {
  it('stays within [0, 100] for a score between 0 and total', () => {
    fc.assert(
      fc.property(scoreWithinTotalArb, ([total, score]) => {
        const percentage = getPercentage(score, total)

        expect(percentage).toBeGreaterThanOrEqual(0)
        expect(percentage).toBeLessThanOrEqual(100)
      }),
      { seed: 42 },
    )
  })

  it('returns 0 when there is no question', () => {
    expect(getPercentage(0, 0)).toBe(0)
  })

  it('returns 100 for a full score', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (total) => {
        expect(getPercentage(total, total)).toBe(100)
      }),
      { seed: 42 },
    )
  })
})

describe('isPassed (property-based)', () => {
  it('passes exactly when the exact ratio reaches 60%', () => {
    fc.assert(
      fc.property(scoreWithinTotalArb, ([total, score]) => {
        expect(isPassed(score, total)).toBe(score / total >= 0.6)
      }),
      { seed: 42 },
    )
  })

  it('fails when there is no question', () => {
    expect(isPassed(0, 0)).toBe(false)
  })
})
