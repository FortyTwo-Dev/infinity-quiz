import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { createRandom, seededShuffle, indexedSeededShuffle } from '../../utils/random'

const seedArb = fc.oneof(fc.string({ maxLength: 40 }), fc.integer())
const valuesArb = fc.array(fc.integer({ min: -1000, max: 1000 }), { maxLength: 10 })
const indexArb = fc.integer({ min: 0, max: 50 })

const ascending = (a: number, b: number): number => a - b

describe('createRandom (property-based)', () => {
  it('always yields a number in [0, 1)', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const random = createRandom(seed)

        for (let draw = 0; draw < 20; draw++) {
          const value = random()
          expect(value).toBeGreaterThanOrEqual(0)
          expect(value).toBeLessThan(1)
        }
      }),
      { seed: 42 },
    )
  })

  it('replays the same sequence for the same seed', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const first = createRandom(seed)
        const second = createRandom(seed)
        const firstSequence = Array.from({ length: 20 }, () => first())
        const secondSequence = Array.from({ length: 20 }, () => second())

        expect(firstSequence).toEqual(secondSequence)
      }),
      { seed: 42 },
    )
  })

  it('produces a different first value for distinct seeds', () => {
    const seeds = [
      'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
      'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',
      12345,
      67890,
    ]
    const firstValues = seeds.map((seed) => createRandom(seed)())

    expect(new Set(firstValues).size).toBe(seeds.length)
  })
})

describe('seededShuffle (property-based)', () => {
  it('returns a permutation of the input', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, (values, seed) => {
        const result = seededShuffle(values, seed)

        expect(result).toHaveLength(values.length)
        expect([...result].sort(ascending)).toEqual([...values].sort(ascending))
      }),
      { seed: 42 },
    )
  })

  it('returns the same order for the same seed', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, (values, seed) => {
        expect(seededShuffle(values, seed)).toEqual(seededShuffle(values, seed))
      }),
      { seed: 42 },
    )
  })

  it('does not mutate the input array', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, (values, seed) => {
        const snapshot = [...values]

        seededShuffle(values, seed)

        expect(values).toEqual(snapshot)
      }),
      { seed: 42 },
    )
  })
})

describe('indexedSeededShuffle (property-based)', () => {
  it('returns a permutation of the input', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, indexArb, (values, baseSeed, index) => {
        const result = indexedSeededShuffle(values, baseSeed, index)

        expect(result).toHaveLength(values.length)
        expect([...result].sort(ascending)).toEqual([...values].sort(ascending))
      }),
      { seed: 42 },
    )
  })

  it('returns the same order for the same base seed and index', () => {
    fc.assert(
      fc.property(valuesArb, seedArb, indexArb, (values, baseSeed, index) => {
        expect(indexedSeededShuffle(values, baseSeed, index)).toEqual(
          indexedSeededShuffle(values, baseSeed, index),
        )
      }),
      { seed: 42 },
    )
  })
})
