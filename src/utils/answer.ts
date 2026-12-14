import type {
  AnswerValue,
  MultipleChoiceQuestion,
  MultipleScoring,
  Question,
  QuestionType,
} from '../types/quiz'

/** The type of a question. Data written before question types counts as single. */
export function getQuestionType(question: Question): QuestionType {
  return question.type ?? 'single'
}

function isMultipleCorrect(question: MultipleChoiceQuestion, answer: AnswerValue): boolean {
  if (!Array.isArray(answer)) return false
  const selected = new Set(answer)
  // A duplicated index is a malformed answer, not the complete set.
  if (selected.size !== answer.length) return false
  if (selected.size !== question.correctAnswerIndices.length) return false
  return question.correctAnswerIndices.every((index) => selected.has(index))
}

/** Whether an answer has been given for the question. */
export function hasAnswer(question: Question, answer: AnswerValue): boolean {
  if (question.type === 'multiple') return Array.isArray(answer) && answer.length > 0
  if (question.type === 'boolean') return typeof answer === 'boolean'
  return typeof answer === 'number'
}

/** Whether the answer is the complete correct one for the question. */
export function isAnswerCorrect(question: Question, answer: AnswerValue): boolean {
  if (question.type === 'multiple') return isMultipleCorrect(question, answer)
  if (question.type === 'boolean') {
    return typeof answer === 'boolean' && answer === question.correctAnswer
  }
  return typeof answer === 'number' && answer === question.correctAnswerIndex
}

/**
 * The credit a question earns, in `0..1`. A multiple-answer question is either
 * all-or-nothing or proportional, with a penalty for incorrect selections so
 * selecting everything cannot score full marks.
 */
export function getQuestionScore(
  question: Question,
  answer: AnswerValue,
  multipleScoring: MultipleScoring = 'strict',
): number {
  if (question.type === 'multiple') {
    if (!Array.isArray(answer) || answer.length === 0) return 0
    const selected = new Set(answer)
    const correct = new Set(question.correctAnswerIndices)
    if (correct.size === 0) return 0
    const correctSelected = [...selected].filter((index) => correct.has(index)).length
    const incorrectSelected = selected.size - correctSelected
    if (multipleScoring === 'strict') {
      return isMultipleCorrect(question, answer) ? 1 : 0
    }
    return Math.max(0, (correctSelected - incorrectSelected) / correct.size)
  }
  return isAnswerCorrect(question, answer) ? 1 : 0
}

/** The correct answer, formatted for display. */
export function formatCorrectAnswer(question: Question): string {
  if (question.type === 'multiple') {
    return question.correctAnswerIndices
      .map((index) => question.options[index] ?? '')
      .filter(Boolean)
      .join(', ')
  }
  if (question.type === 'boolean') return question.correctAnswer ? 'True' : 'False'
  return question.options[question.correctAnswerIndex] ?? ''
}

/** The given answer, formatted for display. */
export function formatGivenAnswer(question: Question, answer: AnswerValue): string {
  if (question.type === 'multiple') {
    if (!Array.isArray(answer)) return ''
    return answer
      .map((index) => question.options[index] ?? '')
      .filter(Boolean)
      .join(', ')
  }
  if (question.type === 'boolean') {
    return typeof answer === 'boolean' ? (answer ? 'True' : 'False') : ''
  }
  return typeof answer === 'number' ? (question.options[answer] ?? '') : ''
}
