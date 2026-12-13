// @ts-check
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  // The Vitest runner always uses per-test coverage analysis; the option is
  // declared for clarity and for the next runner.
  coverageAnalysis: 'perTest',
  mutate: ['src/utils/**/*.ts', 'src/stores/**/*.ts', 'src/composables/**/*.ts'],
  reporters: ['html', 'clear-text', 'progress'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json',
  // Final baseline: 90.71% on 2026-12-13 across utils, stores and
  // composables. The break threshold sits below it and is raised
  // progressively; it is never lowered to make a run pass.
  thresholds: { high: 94, low: 90, break: 87 },
  vitest: {
    configFile: 'vitest.config.ts',
    related: true,
  },
}
