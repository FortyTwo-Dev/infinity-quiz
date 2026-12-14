/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'components-do-not-import-views',
      comment:
        'Views compose components; a component importing a view would invert the dependency direction.',
      severity: 'error',
      from: { path: '^src/components/' },
      to: { path: '^src/views/' },
    },
    {
      name: 'composables-stay-below-views-and-components',
      comment: 'Composables are shared logic; they never reach up to the UI layers.',
      severity: 'error',
      from: { path: '^src/composables/' },
      to: { path: '^src/(components|views)/' },
    },
    {
      name: 'stores-stay-below-ui',
      comment: 'Stores own shared state and depend only on utils, types and constants.',
      severity: 'error',
      from: { path: '^src/stores/' },
      to: { path: '^src/(components|composables|views)/' },
    },
    {
      name: 'pure-layers-stay-pure',
      comment: 'Utils and types import no framework and no upper layer.',
      severity: 'error',
      from: { path: '^src/(utils|types)/' },
      to: {
        path: '^(src/(components|composables|stores|views)/|node_modules/(vue|@vue|pinia|vue-router)/)',
      },
    },
    {
      name: 'theme-and-layout-stay-reusable',
      comment:
        'The theme widgets and layout primitives are promotable; they know nothing of the domain.',
      severity: 'error',
      from: { path: '^src/components/(itheme|layout)/' },
      to: { path: '^src/(stores|composables|types|views)/' },
    },
    {
      name: 'no-circular',
      comment: 'A cycle hides a layer violation and makes the import order fragile.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      comment: 'An orphan module is dead code or a missing barrel.',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: ['^src/main\\.ts$', '^src/vite-env\\.d\\.ts$', '\\.d\\.ts$'],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^src/__tests__/' },
    tsConfig: { fileName: 'tsconfig.app.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
}
