<script setup lang="ts">
import { computed } from 'vue'
import type { AnswerValue, MultipleChoiceQuestion } from '@/types'
import type { QuestionOption } from '@/composables'

interface Props {
  question: MultipleChoiceQuestion
  questionOptions: QuestionOption[]
  selectedAnswer: AnswerValue
  isAnswerVerified: boolean
  isCurrentQuestionVerified: boolean
}

const props = defineProps<Props>()

const emit = defineEmits<{ select: [answer: number[]] }>()

const selected = computed<number[]>(() =>
  Array.isArray(props.selectedAnswer) ? props.selectedAnswer : [],
)

function optionState(originalIndex: number): string {
  if (!props.isAnswerVerified) {
    return selected.value.includes(originalIndex) ? 'selected' : 'plain'
  }
  if (props.question.correctAnswerIndices.includes(originalIndex)) return 'correct'
  if (selected.value.includes(originalIndex)) return 'wrong'
  return 'plain'
}

function toggle(originalIndex: number, checked: boolean) {
  if (props.isCurrentQuestionVerified) return

  const next = new Set(selected.value)
  if (checked) next.add(originalIndex)
  else next.delete(originalIndex)
  emit(
    'select',
    [...next].sort((a, b) => a - b),
  )
}
</script>

<template>
  <fieldset class="quiz-answer-grid">
    <legend class="it-sr-only">Answers</legend>
    <label
      v-for="item in questionOptions"
      :key="item.originalIndex"
      class="quiz-answer"
      :data-state="optionState(item.originalIndex)"
    >
      <input
        type="checkbox"
        class="it-checkbox-primary"
        :value="item.originalIndex"
        :checked="selected.includes(item.originalIndex)"
        :disabled="
          isCurrentQuestionVerified ||
          (isAnswerVerified && !question.correctAnswerIndices.includes(item.originalIndex))
        "
        @change="toggle(item.originalIndex, ($event.target as HTMLInputElement).checked)"
      />
      <span>{{ item.option }}</span>
    </label>
  </fieldset>
</template>
