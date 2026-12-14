<script setup lang="ts">
import { computed } from 'vue'
import { PhCheckCircle, PhXCircle, PhArrowClockwise } from '@phosphor-icons/vue'
import { ItBadge, ItCard, ItCardBody } from '@/components/itheme'
import type { WidgetVariant } from '@/components/itheme'
import type { QuestionResult } from '@/types'
import { formatCorrectAnswer, formatGivenAnswer } from '../../../utils/answer'
import { MarkdownContent } from '../content'

interface Props {
  questionResult: QuestionResult
  showFeedback?: boolean
}

const props = withDefaults(defineProps<Props>(), { showFeedback: true })

const status = computed<{ variant: WidgetVariant; label: string; icon: unknown }>(() => {
  const { isSkipped, isCorrect } = props.questionResult
  if (isSkipped) return { variant: 'warning', label: 'Skipped', icon: PhArrowClockwise }
  if (isCorrect) return { variant: 'success', label: 'Correct', icon: PhCheckCircle }
  return { variant: 'danger', label: 'Incorrect', icon: PhXCircle }
})

const options = computed(() => {
  const question = props.questionResult.question
  return question.type === 'boolean' ? [] : question.options
})

function isSelected(optionIndex: number): boolean {
  const answer = props.questionResult.userAnswer
  return Array.isArray(answer) ? answer.includes(optionIndex) : answer === optionIndex
}

function isCorrectOption(optionIndex: number): boolean {
  const question = props.questionResult.question
  if (question.type === 'multiple') return question.correctAnswerIndices.includes(optionIndex)
  if (question.type === 'boolean') return false
  return optionIndex === question.correctAnswerIndex
}

/** A row is in one of four states; the state drives the styling, not a stack
 * of conditionals. */
function optionState(optionIndex: number): string {
  const { isSkipped } = props.questionResult
  if (isCorrectOption(optionIndex)) return 'correct'
  if (isSelected(optionIndex) && !isSkipped) return 'wrong'
  if (isSelected(optionIndex)) return 'skipped'
  return 'plain'
}

const correctAnswerText = computed(() => formatCorrectAnswer(props.questionResult.question))
const givenAnswerText = computed(() =>
  formatGivenAnswer(props.questionResult.question, props.questionResult.userAnswer),
)
const isBoolean = computed(() => props.questionResult.question.type === 'boolean')
</script>

<template>
  <ItCard border class="quiz-review-card" :data-state="status.variant">
    <ItCardBody>
      <div class="quiz-review-head">
        <ItBadge :variant="status.variant">
          <component :is="status.icon" :size="14" weight="fill" />
          {{ status.label }}
        </ItBadge>
        <h3 class="quiz-review-question-title">{{ questionResult.question.text }}</h3>
      </div>

      <MarkdownContent
        v-if="questionResult.question.context"
        :source="questionResult.question.context"
      />

      <ul v-if="!isBoolean" class="quiz-review-answer-list">
        <li
          v-for="(option, index) in options"
          :key="index"
          class="quiz-review-answer"
          :data-state="optionState(index)"
        >
          <span class="quiz-review-answer-letter">
            {{ String.fromCharCode(65 + index) }}
          </span>
          <span class="quiz-review-answer-text">{{ option }}</span>
        </li>
      </ul>

      <div v-else class="quiz-review-boolean">
        <p>
          Correct answer: <strong>{{ correctAnswerText }}</strong>
        </p>
        <p v-if="givenAnswerText">Your answer: {{ givenAnswerText }}</p>
      </div>

      <p
        v-if="showFeedback && !isBoolean && !questionResult.isSkipped && !questionResult.isCorrect"
        class="quiz-review-correct"
      >
        <PhCheckCircle :size="16" weight="fill" />
        The correct answer was <strong>{{ correctAnswerText }}</strong>
      </p>
    </ItCardBody>
  </ItCard>
</template>
