import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import type { DOMWrapper, VueWrapper } from '@vue/test-utils'
import QuizManagementView from '../../views/QuizManagementView.vue'
import { setupTestPinia } from '../stores/setup'
import { useNotificationStore, useQuizStore } from '../../stores'
import { quizBuilder } from '../support/builders'
import { mountWithRouter } from '../support/app-shell'
import { installDialogSupport } from '../support/dialog'
import { accessibleName, buttonNamed } from '../support/accessibility'

// jsdom implements neither `showModal` nor `close`; the view opens its
// confirmation dialogs through them.
installDialogSupport()

let view: VueWrapper | null = null

/**
 * Mount the real view and put its root in the document: a keyboard user
 * reaches Cancel only in a rendered tree, and `focus()` on a detached element
 * leaves `document.activeElement` on `body`.
 */
async function mountView() {
  const { wrapper } = await mountWithRouter(QuizManagementView, { route: '/manage' })
  document.body.appendChild(wrapper.element)
  view = wrapper
  return wrapper
}

afterEach(() => {
  view?.unmount()
  view?.element.remove()
  view = null
})

/** Two quizzes, so a destructive action can hit one and spare the other. */
function seedCatalogue() {
  const store = useQuizStore()
  store.addQuiz(quizBuilder({ id: 'quiz-algebra', title: 'Algebra' }))
  store.addQuiz(quizBuilder({ id: 'quiz-biology', title: 'Biology' }))
  return store
}

/** The dialogs the platform currently presents as open. */
function openDialogs(wrapper: VueWrapper) {
  return wrapper.findAll('dialog').filter((dialog) => (dialog.element as HTMLDialogElement).open)
}

/** The single open confirmation dialog; two are always rendered, one per action. */
function openDialog(wrapper: VueWrapper) {
  const open = openDialogs(wrapper)
  if (open.length !== 1) throw new Error(`Expected one open dialog, got ${open.length}`)
  return open[0]!
}

/** A button of the open dialog, by the name a screen reader announces. */
function dialogButtonNamed(dialog: DOMWrapper<Element>, name: string) {
  const match = dialog
    .findAll('button')
    .find((candidate) => accessibleName(candidate.element) === name)
  if (!match) throw new Error(`No button named "${name}" in the open dialog`)
  return match
}

function successNotifications() {
  return useNotificationStore().notifications.filter(
    (notification) => notification.variant === 'success',
  )
}

type ConfirmationAction = 'Delete' | 'Duplicate'

/** Seed the catalogue, mount the view and open one action's confirmation. */
async function openAction(action: ConfirmationAction) {
  const store = seedCatalogue()
  const wrapper = await mountView()

  await buttonNamed(wrapper, `${action} Algebra`).trigger('click')
  await nextTick()

  return { store, wrapper }
}

/** Cancel the open dialog with the keyboard, the path QUA-1 broke. */
async function pressEnterOnCancel(wrapper: VueWrapper) {
  const cancel = dialogButtonNamed(openDialog(wrapper), 'Cancel')
  ;(cancel.element as HTMLButtonElement).focus()
  await nextTick()

  await cancel.trigger('keydown', { key: 'Enter' })
  await nextTick()

  return cancel
}

function expectCatalogueKept(store: ReturnType<typeof useQuizStore>, wrapper: VueWrapper) {
  expect(store.quizzes.map((quiz) => quiz.title)).toEqual(['Algebra', 'Biology'])
  expect(openDialogs(wrapper)).toHaveLength(1)
  expect(successNotifications()).toHaveLength(0)
}

describe('QuizManagementView', () => {
  beforeEach(() => {
    setupTestPinia()
  })

  it('shows the empty state when the catalogue is empty', async () => {
    const { wrapper } = await mountWithRouter(QuizManagementView)

    expect(wrapper.text()).toContain('No quizzes found')
  })

  it('lists the quiz titles of the catalogue', async () => {
    useQuizStore().addQuiz(quizBuilder({ title: 'Algebra' }))

    const { wrapper } = await mountWithRouter(QuizManagementView)

    expect(wrapper.text()).toContain('Algebra')
  })

  it('opens the confirmation dialog on the requested quiz and keeps it when cancelled', async () => {
    const store = seedCatalogue()
    const wrapper = await mountView()

    await buttonNamed(wrapper, 'Delete Algebra').trigger('click')
    await nextTick()

    const dialog = openDialog(wrapper)
    expect(dialog.text()).toContain('Delete Algebra')

    await dialogButtonNamed(dialog, 'Cancel').trigger('click')
    await nextTick()

    expect(openDialogs(wrapper)).toHaveLength(0)
    expect(store.quizzes.map((quiz) => quiz.title)).toEqual(['Algebra', 'Biology'])
    expect(wrapper.text()).toContain('Algebra')
    expect(successNotifications()).toHaveLength(0)
  })

  // QUA-1: Enter used to confirm through the dialog, so a keyboard user who
  // focused Cancel to back out deleted the quiz instead.
  it('keeps the quiz when Enter is pressed on the focused cancel button', async () => {
    expect.hasAssertions()
    const { store, wrapper } = await openAction('Delete')

    const cancel = await pressEnterOnCancel(wrapper)

    expect(document.activeElement).toBe(cancel.element)
    expectCatalogueKept(store, wrapper)
  })

  it('deletes only the requested quiz when the confirmation is confirmed', async () => {
    const store = seedCatalogue()
    const wrapper = await mountView()

    await buttonNamed(wrapper, 'Delete Algebra').trigger('click')
    await nextTick()

    await dialogButtonNamed(openDialog(wrapper), 'Delete').trigger('click')
    await nextTick()

    expect(store.quizzes.map((quiz) => quiz.title)).toEqual(['Biology'])
    expect(wrapper.text()).not.toContain('Algebra')
    expect(openDialogs(wrapper)).toHaveLength(0)

    const success = successNotifications()
    expect(success).toHaveLength(1)
    expect(success[0]!.message).toContain('Algebra')
  })

  it('keeps the catalogue unchanged when the duplication is cancelled', async () => {
    const store = seedCatalogue()
    const wrapper = await mountView()

    await buttonNamed(wrapper, 'Duplicate Algebra').trigger('click')
    await nextTick()

    const dialog = openDialog(wrapper)
    await dialogButtonNamed(dialog, 'Cancel').trigger('click')
    await nextTick()

    expect(openDialogs(wrapper)).toHaveLength(0)
    expect(store.quizzes.map((quiz) => quiz.title)).toEqual(['Algebra', 'Biology'])
    expect(successNotifications()).toHaveLength(0)
  })

  it('keeps the catalogue unchanged when Enter is pressed on the duplication cancel button', async () => {
    expect.hasAssertions()
    const { store, wrapper } = await openAction('Duplicate')

    await pressEnterOnCancel(wrapper)

    expectCatalogueKept(store, wrapper)
  })

  it('duplicates exactly one quiz when the duplication is confirmed', async () => {
    const store = seedCatalogue()
    const wrapper = await mountView()

    await buttonNamed(wrapper, 'Duplicate Algebra').trigger('click')
    await nextTick()

    await dialogButtonNamed(openDialog(wrapper), 'Duplicate').trigger('click')
    await nextTick()

    expect(store.quizzes.map((quiz) => quiz.title)).toEqual([
      'Algebra',
      'Biology',
      'Algebra (Copy)',
    ])
    expect(openDialogs(wrapper)).toHaveLength(0)

    const success = successNotifications()
    expect(success).toHaveLength(1)
    expect(success[0]!.message).toContain('Algebra')
  })

  it('shows the requested quiz in the dialog when several exist', async () => {
    seedCatalogue()
    const wrapper = await mountView()

    await buttonNamed(wrapper, 'Delete Biology').trigger('click')
    await nextTick()

    const dialog = openDialog(wrapper)
    expect(dialog.find('h2').text()).toBe('Delete Biology')
    expect(dialog.text()).not.toContain('Algebra')
  })
})
