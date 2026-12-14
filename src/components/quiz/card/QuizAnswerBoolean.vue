<script setup lang="ts">
import type { AnswerValue, BooleanQuestion } from '@/types'

interface Props {
  question: BooleanQuestion
  selectedAnswer: AnswerValue
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{ select: [answer: boolean] }>()

const choices = [
  { label: 'True', value: true },
  { label: 'False', value: false },
] as const

function choiceState(value: boolean): string {
  if (!props.isAnswerVerified) {
    return props.selectedAnswer === value ? 'selected' : 'plain'
  }
  if (value === props.question.correctAnswer) return 'correct'
  if (props.selectedAnswer === value) return 'wrong'
  return 'plain'
}
</script>

<template>
  <fieldset class="quiz-answer-grid">
    <legend class="it-sr-only">Answer</legend>
    <label
      v-for="choice in choices"
      :key="choice.label"
      class="quiz-answer"
      :data-state="choiceState(choice.value)"
    >
      <input
        type="radio"
        class="it-radio-primary"
        :name="question.id"
        :value="choice.value"
        :checked="selectedAnswer === choice.value"
        :disabled="
          isCurrentQuestionVerified || (isAnswerVerified && choice.value !== question.correctAnswer)
        "
        @change="!isCurrentQuestionVerified ? emit('select', choice.value) : null"
      />
      <span>{{ choice.label }}</span>
    </label>
  </fieldset>
</template>
