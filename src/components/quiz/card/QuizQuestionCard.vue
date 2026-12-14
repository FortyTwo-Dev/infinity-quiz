<script setup lang="ts">
import { ItCard, ItCardBody, ItCardTitle } from '@/components/itheme'
import type { AnswerValue, Question } from '@/types'
import type { QuestionOption } from '@/composables'
import { hasAnswer } from '../../../utils/answer'
import { MarkdownContent } from '../content'
import QuizAnswerBoolean from './QuizAnswerBoolean.vue'
import QuizAnswerMultiple from './QuizAnswerMultiple.vue'
import QuizAnswerSingle from './QuizAnswerSingle.vue'
import QuizQuestionActions from './QuizQuestionActions.vue'

interface Props {
  question: Question
  questionOptions: QuestionOption[]
  selectedAnswer: AnswerValue
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
  hasPreviousQuestion: boolean
  hasNextQuestion: boolean
  canSkip: boolean
  remainingSkips: number | null
  hasFeedbackEnabled: boolean
  hasTimeLimit: boolean
}

defineProps<Props>()

const emit = defineEmits<{
  select: [answer: AnswerValue]
  previous: []
  skip: []
  verify: []
  continue: []
  submit: []
}>()
</script>

<template>
  <ItCard border class="quiz-question-card">
    <ItCardBody size="lg">
      <ItCardTitle as="h2" size="lg">{{ question.text }}</ItCardTitle>

      <MarkdownContent
        v-if="question.context"
        class="quiz-question-context"
        role="group"
        aria-label="Question context"
        tabindex="0"
        :source="question.context"
      />

      <QuizAnswerBoolean
        v-if="question.type === 'boolean'"
        :question="question"
        :selected-answer="selectedAnswer"
        :is-answer-verified="isAnswerVerified"
        :is-current-question-verified="isCurrentQuestionVerified"
        @select="emit('select', $event)"
      />
      <QuizAnswerMultiple
        v-else-if="question.type === 'multiple'"
        :question="question"
        :question-options="questionOptions"
        :selected-answer="selectedAnswer"
        :is-answer-verified="isAnswerVerified"
        :is-current-question-verified="isCurrentQuestionVerified"
        @select="emit('select', $event)"
      />
      <QuizAnswerSingle
        v-else
        :question="question"
        :question-options="questionOptions"
        :selected-answer="selectedAnswer"
        :is-answer-verified="isAnswerVerified"
        :is-current-question-verified="isCurrentQuestionVerified"
        @select="emit('select', $event)"
      />

      <QuizQuestionActions
        :has-previous-question="hasPreviousQuestion"
        :has-next-question="hasNextQuestion"
        :can-skip="canSkip"
        :remaining-skips="remainingSkips"
        :has-feedback-enabled="hasFeedbackEnabled"
        :is-current-question-verified="isCurrentQuestionVerified"
        :has-answer="hasAnswer(question, selectedAnswer)"
        :has-time-limit="hasTimeLimit"
        @previous="emit('previous')"
        @skip="emit('skip')"
        @verify="emit('verify')"
        @continue="emit('continue')"
        @submit="emit('submit')"
      />
    </ItCardBody>
  </ItCard>
</template>
