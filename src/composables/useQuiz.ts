import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuizSessionStore, useQuizVerificationStore } from '../stores'
import { useSeededRandom } from './useSeededRandom'
import { indexedSeededShuffle } from '../utils/random'
import type { AnswerValue } from '../types/quiz'

export interface QuestionOption {
  option: string
  originalIndex: number
}

export function useQuiz() {
  const route = useRoute()
  const router = useRouter()
  const sessionStore = useQuizSessionStore()
  const verificationStore = useQuizVerificationStore()
  const { seed, ensureSeed } = useSeededRandom()

  const quizId = computed(() => route.params.quizId as string | undefined)

  const currentQuiz = computed(() => sessionStore.currentQuiz)
  const currentQuestion = computed(() => sessionStore.currentQuestion)
  const totalQuestions = computed(() => sessionStore.totalQuestions)
  const currentQuestionIndex = computed(() => sessionStore.currentQuestionIndex)
  const score = computed(() => sessionStore.score)
  const progress = computed(() => sessionStore.progress)
  const hasNextQuestion = computed(() => sessionStore.hasNextQuestion)
  const hasPreviousQuestion = computed(() => sessionStore.hasPreviousQuestion)
  const isCompleted = computed(() => sessionStore.isCompleted)
  const timeLeft = computed(() => sessionStore.timeLeft)
  const hasTimer = computed(() => sessionStore.hasTimer)
  const canSkip = computed(() => sessionStore.canSkip)
  const remainingSkips = computed(() => sessionStore.remainingSkips)
  const hasFeedbackEnabled = computed(() => sessionStore.hasFeedbackEnabled)
  const getCurrentQuestionTimeLimit = computed(() => sessionStore.getCurrentQuestionTimeLimit)
  const isAnswerVerified = computed(() => verificationStore.isAnswerVerified)
  const verifiedAnswerCorrect = computed(() => verificationStore.verifiedAnswerCorrect)
  const shouldShowFeedback = computed(() => verificationStore.shouldShowFeedback)
  const canSkipCurrentQuestion = computed(() => verificationStore.canSkipCurrentQuestion)
  const isCurrentQuestionVerified = computed(() => verificationStore.isCurrentQuestionVerified)

  const currentQuestionOptions = computed<QuestionOption[]>(() => {
    const question = currentQuestion.value
    // A boolean question has no options to shuffle.
    if (!question || question.type === 'boolean') return []

    const options = [...question.options]
    const quiz = currentQuiz.value
    const shouldShuffle = question.shuffleAnswers ?? quiz?.shuffleAnswers ?? false

    // Shuffle the indices (not the text) so duplicate option texts can never
    // collide on the same `originalIndex` via `indexOf`.
    const indices = options.map((_, index) => index)
    const orderedIndices = shouldShuffle
      ? indexedSeededShuffle(indices, seed.value ?? quiz?.id ?? '', currentQuestionIndex.value)
      : indices

    return orderedIndices.map((index) => ({
      option: options[index]!,
      originalIndex: index,
    }))
  })

  function initializeQuiz() {
    // Always resolve the seed (from the URL or a fresh one) so answer
    // shuffling stays reproducible, including after a page reload.
    const currentSeed = ensureSeed()

    if (quizId.value && quizId.value !== sessionStore.currentQuizId) {
      sessionStore.selectQuiz(quizId.value, currentSeed)
      return
    }
    // Same quiz already in session (e.g. page reload): resume a persisted timer
    sessionStore.resumeTimer()
  }

  function selectAnswer(answer: AnswerValue) {
    sessionStore.selectAnswer(answer)
  }

  // Completion is owned by the store: QuizView watches `isCompleted` and
  // redirects to results, so these actions never navigate themselves.
  function skipQuestion() {
    sessionStore.skipQuestion()
  }

  function submitAndNext() {
    if (sessionStore.hasNextQuestion) {
      sessionStore.nextQuestion()
    } else {
      sessionStore.completeQuiz()
    }
  }

  function verifyAnswer() {
    return verificationStore.verifyAnswer()
  }

  function continueToNext() {
    verificationStore.continueToNext()
  }

  function goToPrevious() {
    sessionStore.previousQuestion()
  }

  function restartQuiz() {
    sessionStore.restartQuiz()
    if (sessionStore.currentQuizId) {
      router.push({ name: 'quiz', params: { quizId: sessionStore.currentQuizId } })
    }
  }

  function backToQuizList() {
    sessionStore.backToQuizList()
    router.push({ name: 'quiz-list' })
  }

  function getCurrentAnswer(): AnswerValue {
    return sessionStore.getAnswerForCurrentQuestion()
  }

  watch(() => quizId.value, initializeQuiz, { immediate: true })

  return {
    quizId,
    currentQuiz,
    currentQuestion,
    currentQuestionOptions,
    totalQuestions,
    currentQuestionIndex,
    score,
    progress,
    hasNextQuestion,
    hasPreviousQuestion,
    isCompleted,
    timeLeft,
    hasTimer,
    canSkip,
    remainingSkips,
    hasFeedbackEnabled,
    getCurrentQuestionTimeLimit,
    isAnswerVerified,
    verifiedAnswerCorrect,
    shouldShowFeedback,
    canSkipCurrentQuestion,
    isCurrentQuestionVerified,
    seed,
    initializeQuiz,
    selectAnswer,
    skipQuestion,
    verifyAnswer,
    continueToNext,
    submitAndNext,
    goToPrevious,
    restartQuiz,
    backToQuizList,
    getCurrentAnswer,
  }
}
