function parseJson(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

/**
 * Add `type: 'single'` to a question written before question types existed.
 * A question that already carries a type keeps it.
 */
function withQuestionType(question: unknown): unknown {
  const entry = asRecord(question)
  if (Object.keys(entry).length === 0) return question
  return { type: 'single', ...entry }
}

function withQuestionTypes(quiz: unknown): unknown {
  const entry = asRecord(quiz)
  if (!Array.isArray(entry.questions)) return quiz
  return { ...entry, questions: entry.questions.map(withQuestionType) }
}

/**
 * Rewrite the stored catalogue so every question names its type. Leaves every
 * other property untouched and is idempotent. Returns `null` when the payload
 * is not a catalogue.
 */
export function migrateQuestionTypes(raw: string | null): string | null {
  const payload = asRecord(parseJson(raw))
  if (!Array.isArray(payload.quizzes)) return null

  return JSON.stringify({ ...payload, quizzes: payload.quizzes.map(withQuestionTypes) })
}

/**
 * Rewrite the quiz snapshot of a persisted attempt the same way. Returns
 * `null` when the payload carries no snapshot to migrate.
 */
export function migrateSessionQuestionTypes(raw: string | null): string | null {
  const payload = asRecord(parseJson(raw))
  const shuffled = asRecord(payload.shuffledQuiz)
  if (!Array.isArray(shuffled.questions)) return null

  return JSON.stringify({
    ...payload,
    shuffledQuiz: { ...shuffled, questions: shuffled.questions.map(withQuestionType) },
  })
}
