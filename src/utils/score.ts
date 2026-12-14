import { PASS_THRESHOLD } from '../constants'

/**
 * Percentage of correct answers, rounded for display only.
 */
export function getPercentage(score: number, total: number): number {
  if (total === 0) return 0
  return Math.round((score / total) * 100)
}

/**
 * Whether the score reaches the pass threshold. Uses the exact ratio
 * (no rounding) so a rounded 60% below the threshold is never a false pass.
 */
export function isPassed(score: number, total: number): boolean {
  // Stryker disable next-line ConditionalExpression: score / 0 is NaN, which is never >= the threshold.
  if (total === 0) return false
  return score / total >= PASS_THRESHOLD / 100
}

/** A score for display: at most two decimals, without trailing zeros. */
export function formatScore(score: number): string {
  return Number.parseFloat(score.toFixed(2)).toString()
}
