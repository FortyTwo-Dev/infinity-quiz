# Testing strategy

This document is the reference for how Infinity Quiz is tested. The generated
`.ai/rules/infinity-quiz/testing.md` states the binding rules; this page explains
the reasoning and the daily commands.

## Principle

A test proves a behaviour: it prepares a state, performs an action, and asserts
an outcome. A test without an assertion is not a test, it executes code.

The suite is deterministic and isolated. A test that fails must fail for a
reason that belongs to it, on every machine and at every hour.

## Levels and axes

| Level | What it crosses |
| --- | --- |
| Unit | One module, store or composable, with its dependencies controlled |
| Integration | A real boundary: store + persistence, router + view, component + form context |
| End to end | The whole application through a browser; the project keeps none today |

Functional (what the user observes) and technical (resilience, error handling)
are an independent axis. A unit test can be functional. The pyramid is a cost
heuristic, not a ratio to enforce.

## FIRST

- **Fast**: milliseconds per test; a slow test is a test that stops being run.
- **Isolated**: same result alone, in a group, in parallel; no shared state.
- **Repeatable**: no network, no real clock, no unseeded random, no shared file.
- **Self-validating**: a verdict, not a log to read.
- **Timely/Thorough**: written with the behaviour, covering nominal cases,
  boundaries and errors.

## Determinism

- Fake the clock with `vi.useFakeTimers()` for timers and intervals.
- Seed the shuffle through `useSeededRandom` / `seedrandom`; never rely on
  `Math.random` in a test.
- Use the fake `localStorage` and the Pinia harness from
  `src/__tests__/stores/setup.ts`; do not rebuild it in a spec.
- No network, no real filesystem outside a temporary directory.
- Component tests run in jsdom; a browser-only API is replaced by a
  controllable stand-in, as `virtual:pwa-register/vue` already is.

## Test doubles

Fake over mock. The project already uses a fake `localStorage`; extend that
habit instead of mocking modules.

- A stub supplies an input the test controls: a clock, a seeded random.
- A fake implements a real behaviour simply: the storage, an in-memory
  repository.
- A spy records an output at the system boundary: a download, a notification.
- Do not mock an internal module or assert the call order of internal
  collaborators; that couples the test to the implementation.
- A store is exercised through a fresh Pinia instance, not through a mock.

## Test data

- Build fixtures with the project helpers, not by hand.
- A builder has valid, neutral defaults and named overrides:
  `questionBuilder().withText('…').withOptions(['A', 'B']).build()`.
- DAMP over DRY: a test reads from top to bottom. Factor what the test does not
  care about, not what it does.
- A value visible in a test must matter to its result; remove the rest.
- One idea per test; the name states the rule, not the method.

## Property-based tests

`fast-check` covers the pure functions where an example proves little: the
seeded shuffle is a permutation and replays from its seed, the score stays in
its bounds, and a generated valid quiz validates while a missing required field
does not. Every property uses a fixed seed (`{ seed: 42 }`) and no real clock or
network. A failing property reports its counterexample; the assertion is fixed
from the behaviour, never weakened to make the run green.

The properties live beside the example tests, under
`src/__tests__/utils/*.property.spec.ts`.

## Coverage

`bun test:coverage` is the gate. The threshold is `lines: 80`, declared in
`vitest.config.ts`; it is never lowered.

Coverage counts the whole `src/` tree (`coverage.include`), not only the files a
test imports. `src/__tests__`, `.d.ts` files and the `main.ts` bootstrap are
excluded. A line covered without an assertion is not protection: the mutation
score is the real signal.

## Mutation testing

Stryker runs the mutants against the Vitest suite, first on `src/utils`,
`src/stores` and `src/composables`; components come later.

The full baseline measured on 2026-12-13 is 90.71%: 1544 killed, 144 survived,
8 timed out, 15 without coverage, in 9 minutes. The break threshold is 87; it is
raised progressively and never lowered.

- Read the report from top to bottom: summary, file, mutations.
- A survivor is a missing test or an equivalent mutant. Each one is either
  killed by a new test or documented as equivalent in this page.
- Thresholds are set after a baseline and raised progressively. 100% is not a
  goal.
- The full run is nightly; a pull request runs the incremental mode.

### Equivalent mutants

A survivor that no test can kill because the mutation does not change the
observable behaviour is recorded here instead of being chased:

- `src/utils/score.ts`: the `total === 0` guard in `isPassed` - `0 / 0` is
  `NaN`, and `NaN >= threshold` is already false.
- `src/utils/random.ts`: the `typeof seed === 'number'` branch - `seedrandom`
  normalises a number and its string form to the same sequence.
- `src/utils/random.ts` and `src/utils/array-utils.ts`: the extra iteration at
  index 0 of the Fisher-Yates loop swaps an element with itself.
- `src/utils/theme.ts`: the `typeof value` and `asRecord` guards and the
  `parseJson` null/throw paths - every malformed input resolves to the same
  fallback.
- `src/utils/markdown.ts` and `src/utils/highlight.ts`: `\s+` versus `\s` for the
  first token of a fence (the string is already trimmed), the loaded-language
  cache guard (loading is idempotent), and the unknown-loader guard
  (`languageIdFor` already filters).

## Architecture tests

`bun run test:arch` turns the dependency rules into executable checks:

- `views → components → composables/stores → utils/types/constants`, no upward
  edge;
- `components/itheme` and `components/layout` import no store, composable or
  domain type;
- `utils` and `types` import no Vue, Pinia or router;
- stores import no component or composable;
- no circular dependency, no orphan module;
- every component folder ships a barrel, and no `.vue` carries a `<style>`
  block.

The architecture tests read the repository; they are the documented exception
to the no-I/O rule.

## Flaky policy

A flaky test is a defect. It is not retried, not skipped silently, not ignored.
Reproduce the non-determinism (clock, random, order, shared state), fix the
cause, and keep a control test that pins the deterministic behaviour.

## What to test

| Target | Cases |
| --- | --- |
| Score and thresholds | exact threshold, just below, just above, zero questions, all wrong |
| Attempt lifecycle | start, answer, skip, navigate, verify, complete, restart; reload restores the attempt |
| Shuffle | same seed same order, different seed other order, questions and answers independently |
| Timer | expiry completes the attempt, a paused attempt does not drain, remaining time survives a reload |
| Verification | valid quiz passes, each invalid shape reports its reason, a quiz without questions is rejected |
| Import and export | round trip, malformed JSON rejected with a message, unknown field does not crash |
| Validation | every Zod rule: missing field, empty title, out-of-range index, wrong type |
| Statistics | empty history, one attempt, several attempts: averages, distribution, pass rate |
| Theme | valid name accepted, invalid rejected, imported theme applied then removed |
| Components | empty, loading and error states, emitted events, keyboard order, the visible effect of a selection |
| Architecture | the layer rules and invariants above |

## Commands

| Command | Use |
| --- | --- |
| `bun run test:unit` | watch mode while working |
| `bun run test:unit <filter>` | one file or one name |
| `bun test:coverage` | full suite with coverage, the pre-push gate |
| `bun run test:arch` | dependency rules and architecture invariants |
| `bun run test:mutation` | Stryker, on the configured scope |
| `bun run type-check` | `vue-tsc --build` |
| `bun run lint` | oxlint then eslint |

Before pushing, run the full gate:

```bash
bunx --bun oxlint . --fix && bunx --bun eslint . --fix --cache && bun run type-check && bun test:coverage && bun run test:arch
```

## Definition of done

- The behaviour works on the happy path, on invalid input and at the boundaries.
- Tests cover the change, including negative cases, and the suite is green.
- `bun run test:arch` is green.
- No new flaky test; no retry added.
- The documentation that the change invalidates is updated in the same change.

## References

- `.ai/rules/infinity-quiz/testing.md` - the binding rules.
- `.ai/rules/global/testing.md` - the generic determinism rules.
- `vitest.config.ts`, `src/__tests__/stores/setup.ts`,
  `src/__tests__/support/`.
