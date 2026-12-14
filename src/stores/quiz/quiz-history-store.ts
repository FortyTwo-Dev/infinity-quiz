import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { QuizResult, QuizStats, GlobalStats } from '../../types/quiz'
import { QuizResultSchema } from '../../utils/validation'
import { quarantineStorage, safeStorage } from '../../utils/persistence'
import { STORAGE_KEYS } from '../../constants'
import { useNotificationStore } from '../notification-store'

/** Results for a single quiz ordered chronologically (oldest first). */
function sortByDateAsc(results: QuizResult[]): QuizResult[] {
  return [...results].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
}

function toPercentage(result: QuizResult): number {
  return result.totalQuestions > 0 ? (result.score / result.totalQuestions) * 100 : 0
}

export const useQuizHistoryStore = defineStore(
  'quizHistory',
  () => {
    // State
    const results = ref<QuizResult[]>([])

    // Getters
    const getLatestResultByQuizId = computed(() => (quizId: string) => {
      const quizResults = results.value
        .filter((r) => r.quizId === quizId)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      return quizResults[0] ?? null
    })

    /** All results for a quiz, ordered oldest → newest. */
    const getResultsByQuizId = computed(() => (quizId: string) => {
      return sortByDateAsc(results.value.filter((r) => r.quizId === quizId))
    })

    /** Aggregated stats (attempts, best, average, pass rate) for a quiz. */
    const getStatsByQuizId = computed(() => (quizId: string): QuizStats | null => {
      const quizResults = results.value.filter((r) => r.quizId === quizId)
      if (quizResults.length === 0) return null

      const percentages = quizResults.map(toPercentage)
      const bestPercentage = Math.max(...percentages)
      const averagePercentage = percentages.reduce((sum, p) => sum + p, 0) / percentages.length
      const passRate = (quizResults.filter((r) => r.passed).length / quizResults.length) * 100

      return {
        attempts: quizResults.length,
        bestPercentage,
        averagePercentage,
        passRate,
      }
    })

    /** Global stats across every recorded attempt. */
    const getGlobalStats = computed((): GlobalStats | null => {
      if (results.value.length === 0) return null

      const percentages = results.value.map(toPercentage)
      const averagePercentage = percentages.reduce((sum, p) => sum + p, 0) / percentages.length
      const passRate = (results.value.filter((r) => r.passed).length / results.value.length) * 100

      return {
        attempts: results.value.length,
        averagePercentage,
        passRate,
      }
    })

    /** Count of passed vs failed attempts across every quiz. */
    const getPassFailTotals = computed(() => {
      const passed = results.value.filter((r) => r.passed).length
      return {
        passed,
        failed: results.value.length - passed,
      }
    })

    /**
     * Distribution of attempt percentages into 20-point bins (0-20, 21-40,
     * 41-60, 61-80, 81-100).
     */
    const getScoreDistribution = computed(() => {
      const bins = [
        { label: '0-20%', min: 0, max: 20, count: 0 },
        { label: '21-40%', min: 20, max: 40, count: 0 },
        { label: '41-60%', min: 40, max: 60, count: 0 },
        { label: '61-80%', min: 60, max: 80, count: 0 },
        { label: '81-100%', min: 80, max: 100, count: 0 },
      ]
      for (const result of results.value) {
        const pct = toPercentage(result)
        for (const bin of bins) {
          if (pct >= bin.min && pct <= bin.max) {
            bin.count += 1
            break
          }
        }
      }
      return bins
    })

    /** Average percentage per quiz, ordered from highest to lowest. */
    const getAverageByQuiz = computed(() => {
      const byQuiz = new Map<string, { total: number; count: number }>()
      for (const result of results.value) {
        const entry = byQuiz.get(result.quizId) ?? { total: 0, count: 0 }
        entry.total += toPercentage(result)
        entry.count += 1
        byQuiz.set(result.quizId, entry)
      }
      return [...byQuiz.entries()]
        .map(([quizId, { total, count }]) => ({
          quizId,
          average: total / count,
        }))
        .sort((a, b) => b.average - a.average)
    })

    // Actions
    const addResult = (quizId: string, score: number, totalQuestions: number, passed: boolean) => {
      const result: QuizResult = {
        quizId,
        score,
        totalQuestions,
        date: new Date().toISOString(),
        passed,
      }
      results.value.push(result)
    }

    const clearResults = () => {
      results.value = []
    }

    const clearResultByQuizId = (quizId: string) => {
      results.value = results.value.filter((r) => r.quizId !== quizId)
    }

    /**
     * Validate the rehydrated history before the statistics screen trusts it.
     * Invalid entries are dropped and the raw payload is quarantined.
     */
    const rehydrate = () => {
      const raw = safeStorage.getItem(STORAGE_KEYS.history)

      if (!Array.isArray(results.value)) {
        quarantineStorage(STORAGE_KEYS.history, raw)
        results.value = []
        useNotificationStore().addNotification(
          'The stored attempt history could not be read and was reset.',
          'error',
        )
        return
      }

      const valid: QuizResult[] = []
      let rejected = false
      for (const candidate of results.value) {
        const result = QuizResultSchema.safeParse(candidate)
        if (result.success) valid.push(result.data)
        else rejected = true
      }

      if (rejected) {
        quarantineStorage(STORAGE_KEYS.history, raw)
        useNotificationStore().addNotification(
          'Some stored attempt results could not be read and were skipped.',
          'error',
        )
      }

      results.value = valid
    }

    return {
      // State
      results,

      // Getters
      getLatestResultByQuizId,
      getResultsByQuizId,
      getStatsByQuizId,
      getGlobalStats,
      getPassFailTotals,
      getScoreDistribution,
      getAverageByQuiz,

      // Actions
      rehydrate,
      addResult,
      clearResults,
      clearResultByQuizId,
    }
  },
  {
    persist: {
      key: STORAGE_KEYS.history,
      pick: ['results'],
      storage: safeStorage,
      afterHydrate: ({ store }) => (store as unknown as { rehydrate: () => void }).rehydrate(),
    },
  },
)
