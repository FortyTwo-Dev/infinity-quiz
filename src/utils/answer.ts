import type { AnswerValue, Question, QuestionType } from '../types/quiz'

/** The type of a question. Data written before question types counts as single. */
export function getQuestionType(question: Question): QuestionType {
  return question.type ?? 'single'
}

/** Whether an answer has been given for the question. */
export function hasAnswer(_question: Question, answer: AnswerValue): answer is number {
  return answer !== null && answer !== undefined
}

/** Whether the answer is the correct one for the question. */
export function isAnswerCorrect(question: Question, answer: AnswerValue): boolean {
  return hasAnswer(question, answer) && answer === question.correctAnswerIndex
}

/** The correct answer, formatted for display. */
export function formatCorrectAnswer(question: Question): string {
  return question.options[question.correctAnswerIndex] ?? ''
}

/** The given answer, formatted for display. */
export function formatGivenAnswer(question: Question, answer: AnswerValue): string {
  if (!hasAnswer(question, answer)) return ''
  return question.options[answer] ?? ''
}
