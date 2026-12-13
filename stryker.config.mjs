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
  // Thresholds are added once the stores and composables baseline is measured.
  // They are raised progressively, never lowered to make a run pass.
  vitest: {
    configFile: 'vitest.config.ts',
    related: true,
  },
}
