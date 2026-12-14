import type { AnswerValue, Question, QuestionType } from '../types/quiz'

/** The type of a question. Data written before question types counts as single. */
export function getQuestionType(question: Question): QuestionType {
  return question.type ?? 'single'
}

/** Whether an answer has been given for the question. */
export function hasAnswer(question: Question, answer: AnswerValue): boolean {
  if (question.type === 'boolean') return typeof answer === 'boolean'
  return typeof answer === 'number'
}

/** Whether the answer is the correct one for the question. */
export function isAnswerCorrect(question: Question, answer: AnswerValue): boolean {
  if (question.type === 'boolean') {
    return typeof answer === 'boolean' && answer === question.correctAnswer
  }
  return typeof answer === 'number' && answer === question.correctAnswerIndex
}

/** The correct answer, formatted for display. */
export function formatCorrectAnswer(question: Question): string {
  if (question.type === 'boolean') return question.correctAnswer ? 'True' : 'False'
  return question.options[question.correctAnswerIndex] ?? ''
}

/** The given answer, formatted for display. */
export function formatGivenAnswer(question: Question, answer: AnswerValue): string {
  if (question.type === 'boolean') {
    return typeof answer === 'boolean' ? (answer ? 'True' : 'False') : ''
  }
  return typeof answer === 'number' ? (question.options[answer] ?? '') : ''
}
