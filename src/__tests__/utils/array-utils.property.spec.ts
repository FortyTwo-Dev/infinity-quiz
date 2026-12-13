import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { shuffle } from '../../utils/array-utils'
import { seededShuffle } from '../../utils/random'

const valuesArb = fc.uniqueArray(fc.integer(), { maxLength: 8 })
const seedArb = fc.oneof(fc.string({ maxLength: 40 }), fc.integer())

const ascending = (a: number, b: number): number => a - b

describe('shuffle (property-based)', () => {
  it('matches seededShuffle when a seed is given', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, (values, seed) => {
        expect(shuffle(values, seed)).toEqual(seededShuffle(values, seed))
      }),
      { seed: 42 },
    )
  })

  it('returns a permutation of the input when no seed is given', () => {
    fc.assert(
      fc.property(valuesArb, (values) => {
        const result = shuffle(values)

        expect(result).toHaveLength(values.length)
        expect([...result].sort(ascending)).toEqual([...values].sort(ascending))
      }),
      { seed: 42 },
    )
  })
})
