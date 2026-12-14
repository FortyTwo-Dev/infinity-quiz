import { computed, unref, type Ref, type ComputedRef } from 'vue'
import { formatScore, getPercentage, isPassed } from '../utils/score'

export type ScoreSource = number | Ref<number> | ComputedRef<number>

export function useScore(total: ScoreSource, current: ScoreSource) {
  const percentage = computed(() => getPercentage(unref(current), unref(total)))

  const passed = computed(() => isPassed(unref(current), unref(total)))

  const formattedScore = computed(() => {
    return `${formatScore(unref(current))} / ${formatScore(unref(total))}`
  })

  return {
    percentage,
    passed,
    formattedScore,
  }
}
