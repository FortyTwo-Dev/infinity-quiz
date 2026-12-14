# ADR-006 - Add question types with a discriminated question model

## Status

Accepted

## Context

### Problem encountered

A question is currently a single choice: an ordered `options` array and one
`correctAnswerIndex`. The roadmap asks for true/false, several correct answers
and open-ended questions. Those cannot be expressed by the current shape
without lying: a multiple-answer question has a set of correct indices, a
true/false question has no options to author, and an open question has no index
at all.

### Constraints

- The application is local-first: no backend, no network, every quiz in
  `localStorage`. An open-ended answer cannot be graded by a server.
- A stored quiz comes from an older build and is untrusted on read; an imported
  JSON is untrusted too.
- Every existing quiz must stay readable and every existing JSON importable.
- The score stays a ratio of correct questions for the pass threshold; the
  history and statistics read it as a number.
- The question is the accessible heading of its card; the answer control must
  stay reachable and keyboard operable.
- No Tailwind, no daisyUI, tokens only (ADR-002).

### Objectives

1. Express four question kinds without invalid states.
2. Keep every existing quiz and import working.
3. Score each kind according to its nature.
4. Keep the play screen and the review screen readable for each kind.
5. Leave the door open for per-question scoring policies later.

## Decision

### Model

```ts
type QuestionType = 'single' | 'boolean' | 'multiple' | 'open'

interface QuestionBase {
  id: string
  text: string
  context?: string
  timeLimit?: number
  shuffleAnswers?: boolean
  explanation?: string
}

interface SingleChoiceQuestion extends QuestionBase {
  type?: 'single' // absent on data written before this change
  options: string[]
  correctAnswerIndex: number
}

interface BooleanQuestion extends QuestionBase {
  type: 'boolean'
  correctAnswer: boolean
}

interface MultipleChoiceQuestion extends QuestionBase {
  type: 'multiple'
  options: string[]
  correctAnswerIndices: number[]
}

interface OpenQuestion extends QuestionBase {
  type: 'open'
  modelAnswer: string // revealed for self-assessment
}

type Question =
  | SingleChoiceQuestion
  | BooleanQuestion
  | MultipleChoiceQuestion
  | OpenQuestion
```

- `type` absent means `single`. The Zod schema accepts the absence, the
  migration adds it to stored data, and `getQuestionType` defaults it at every
  read. No migration is required to keep a legacy quiz playable.
- A quiz gains `multipleScoring?: 'strict' | 'partial'` (default `strict`), a
  quiz-level policy that applies to its multiple-answer questions.
- The stored answer widens to
  `AnswerValue = number | number[] | boolean | string | null`. The session
  persists it as JSON, as it already does.

### Scoring

Each question yields a credit in `0..1`; the score is the sum, rounded to two
decimals so floating-point noise does not leak into the display.

- `single`: 1 when the answer is the correct index, otherwise 0.
- `boolean`: 1 when the answer is `correctAnswer`, otherwise 0.
- `multiple`, `strict`: 1 only when the selected set equals the correct set.
- `multiple`, `partial`: `max(0, (correctSelected - incorrectSelected) /
  correctCount)`. The penalty prevents "select everything" from scoring 100%.
- `open`: 1 when the player declares the answer correct, otherwise 0.

The pass threshold keeps using the exact ratio. A partial score is fractional;
`formatScore` trims the trailing zeros for display.

### Open questions

An open question cannot be graded automatically without a server or a fragile
matching rule. The player writes an answer (optional), reveals the model answer
and the explanation, then declares the answer correct or incorrect. The verdict
is stored in `selfAssessedCorrect` and persisted with the attempt; a question
left unassessed counts as 0. The reveal is intrinsic to the type, so it is not
gated by `feedbackEnabled`.

### Validation

`QuestionSchema` and `FormQuestionSchema` enforce the rules per type:

- `single`: at least two non-empty options, index in range;
- `boolean`: a boolean `correctAnswer`;
- `multiple`: at least two options, at least one correct index, unique, in
  range;
- `open`: a non-empty model answer.

`QuizSchema` accepts `multipleScoring` as an optional enum defaulting to
`strict`.

### Compatibility

- The migration adds `type: 'single'` to every stored question that lacks it,
  in the catalogue and in the `shuffledQuiz` snapshot of an in-progress attempt.
  It is idempotent and preserves an existing type and every other field.
- An imported JSON without `type` stays valid: the schema accepts the absence
  and the helpers default it.
- An older build that imports a quiz carrying the new fields drops them (its
  `z.object` strips unknown keys); a multiple or open question may then fail
  its validation. The loss is silent and documented, as for the Markdown
  context (ADR-004).

### UI and form

- One answer component per type, under `src/components/quiz/card/`: radio,
  true/false radio, checkbox group, textarea with reveal and self-assessment.
  `QuizQuestionCard` keeps the heading, the context and the action row, and
  delegates the control.
- The form gains a type selector and one editor per type; the type change
  converts the existing values instead of discarding them.
- Feedback and review read the helpers, so no component re-implements the
  correctness rule.

## Consequences

### Positive

- Invalid states become unrepresentable: an open question has no options, a
  single one has no set of indices.
- Existing quizzes and imports keep working with no migration required on read.
- One place (`src/utils/answer.ts`) owns the correctness, formatting and
  scoring rules; the stores and the cards call it.
- The partial-credit formula is explicit and bounded; a multiple question can
  no longer be gamed by selecting everything.

### Negative

- The model and its validation are larger; every type-specific UI is a new
  branch to keep accessible.
- A partial score is fractional; the display needs `formatScore`.
- Open questions are self-assessed, so the score depends on the player's
  honesty.
- An older build silently drops the new fields on import.

### Trade-offs

- A discriminated union over a flat interface with optional answer fields: more
  type safety at the cost of narrowing in every consumer.
- A per-quiz `multipleScoring` over a per-question field: one policy to author
  and explain, at the cost of not mixing strict and partial in one quiz.
- Self-assessment over exact string matching: the score stays honest for a
  free-text answer, at the cost of a manual verdict.
- A dedicated boolean type over a preset two-option single: no options to
  author and a stable True/False control, at the cost of one more branch.

## Alternatives Considered

1. **True/false as a `single` question with `options: ['True', 'False']`**:
   rejected. It works without an engine change, but the author has to type the
   options, the control is an ordinary radio list, and the type is not explicit
   in the data.
2. **A flat `Question` with optional `correctAnswerIndices`/`modelAnswer`/
   `correctAnswer`**: rejected. It compiles, but every consumer must check
   which fields exist, and the schema cannot express "exactly one of these".
3. **Partial credit without the incorrect-selection penalty**: rejected.
   Selecting every option then yields 100% on a multiple question.
4. **Automatic open-ended grading by normalized exact match**: rejected for the
   first version. It is fragile for free text, and a wrong verdict is worse
   than a manual one. A future accepted-answers mode can be added to the open
   type without changing the model.
5. **A separate `Question` subtype per screen**: rejected. The screens share the
   heading, the context and the actions; only the answer control differs.

---

*Format inspired by [MADR](https://adr.github.io/madr/)*
