import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'

// Vitest runs from the project root (`root` in vitest.config.ts).
const projectRoot = process.cwd()
const srcDir = join(projectRoot, 'src')

/** Every directory below `dir`, including nested ones. */
function directories(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => [join(dir, entry.name), ...directories(join(dir, entry.name))])
}

/** Every file below `dir`, including nested ones. */
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? files(path) : [path]
  })
}

/** `quiz-session-store` -> `useQuizSessionStore`. */
function storeHookName(fileBase: string): string {
  const pascal = fileBase
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
  return `use${pascal}`
}

describe('architecture invariants', () => {
  it('every component folder ships a barrel', () => {
    const componentRoot = join(srcDir, 'components')
    const missing = directories(componentRoot)
      .filter((dir) => dir !== componentRoot)
      .filter((dir) => !existsSync(join(dir, 'index.ts')))

    expect(missing.map((dir) => relative(projectRoot, dir))).toEqual([])
  })

  it('every store is re-exported by its barrel', () => {
    const storeRoot = join(srcDir, 'stores')
    const topBarrel = readFileSync(join(storeRoot, 'index.ts'), 'utf8')
    const quizBarrel = readFileSync(join(storeRoot, 'quiz/index.ts'), 'utf8')

    const missing = files(storeRoot)
      .filter((file) => file.endsWith('-store.ts'))
      .filter((file) => {
        const hook = storeHookName(basename(file, '.ts'))
        const barrel = file.startsWith(`${join(storeRoot, 'quiz')}/`) ? quizBarrel : topBarrel
        return !barrel.includes(hook)
      })

    expect(missing.map((file) => relative(projectRoot, file))).toEqual([])
  })

  it('every composable is re-exported by the barrel', () => {
    const composableRoot = join(srcDir, 'composables')
    const barrel = readFileSync(join(composableRoot, 'index.ts'), 'utf8')

    const missing = readdirSync(composableRoot)
      .filter((file) => file.startsWith('use') && file.endsWith('.ts'))
      .filter((file) => !barrel.includes(basename(file, '.ts')))

    expect(missing).toEqual([])
  })

  it('no component carries a style block', () => {
    const offenders = files(srcDir)
      .filter((file) => file.endsWith('.vue'))
      .filter((file) => /<style[\s>]/.test(readFileSync(file, 'utf8')))

    expect(offenders.map((file) => relative(projectRoot, file))).toEqual([])
  })
})
