import { fileURLToPath } from 'node:url'
import { defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default defineConfig({
  ...viteConfig,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The real module is produced by the service-worker build; the suite
      // drives a controllable stand-in instead.
      'virtual:pwa-register/vue': fileURLToPath(
        new URL('./src/__tests__/support/pwa-register.ts', import.meta.url),
      ),
    },
  },
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'e2e/**', '**/App.spec.ts'],
    root: fileURLToPath(new URL('./', import.meta.url)),
    // Bun's runtime exposes a phantom `__esModule` annotation, which breaks
    // Vitest's ESM/CJS interop for packages like zod (named imports resolve to
    // undefined). Inlining zod keeps it inside Vitest's pipeline instead.
    // See https://github.com/oven-sh/bun/issues/3393
    server: {
      deps: {
        inline: ['zod'],
      },
    },
    coverage: {
      // Count the whole source tree, not only the files a test happens to
      // import. The bootstrap, the declarations and the tests are excluded.
      include: ['src/**/*.{ts,vue}'],
      exclude: [
        ...(configDefaults.coverage.exclude ?? []),
        'src/__tests__/**',
        'src/**/*.d.ts',
        'src/vite-env.d.ts',
        'src/main.ts',
      ],
      // `lcov` is required by the SonarQube analysis; `text` for local feedback.
      reporter: ['text', 'lcov'],
      thresholds: {
        lines: 80,
        branches: 80,
        functions: 80,
      },
    },
  },
})
