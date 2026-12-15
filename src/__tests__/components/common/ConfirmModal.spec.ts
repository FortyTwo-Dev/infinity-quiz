import { afterEach, describe, it, expect } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ConfirmModal from '../../../components/common/modal/ConfirmModal.vue'
import { installDialogSupport } from '../../support/dialog'
import { buttonNamed } from '../../support/accessibility'

installDialogSupport()

function mountModal(props: Record<string, unknown> = {}) {
  return mount(ConfirmModal, {
    props: { modelValue: true, title: 'Delete quiz', message: 'Really?', ...props },
  })
}

/**
 * A keyboard user reaches a button only when it is in the document, so the
 * focus assertions below need a mounted tree: `focus()` on a detached element
 * leaves `document.activeElement` on `body`.
 */
const attached: VueWrapper[] = []

function mountAttachedModal(props: Record<string, unknown> = {}) {
  const wrapper = mount(ConfirmModal, {
    props: { modelValue: true, title: 'Delete quiz', message: 'Really?', ...props },
    attachTo: document.body,
  })
  attached.push(wrapper)
  return wrapper
}

afterEach(() => {
  for (const wrapper of attached.splice(0)) wrapper.unmount()
})

function dialogOf(wrapper: VueWrapper) {
  return wrapper.get('dialog').element as HTMLDialogElement
}

/** Put the keyboard focus on a button, the way Tab then Enter would. */
async function focusNamed(wrapper: VueWrapper, name: string) {
  const button = buttonNamed(wrapper, name)
  ;(button.element as HTMLButtonElement).focus()
  await nextTick()
  return button
}

describe('ConfirmModal', () => {
  it('shows its title and message in an open dialog', () => {
    const wrapper = mountModal()
    const dialog = dialogOf(wrapper)

    expect(dialog.open).toBe(true)
    expect(wrapper.text()).toContain('Delete quiz')
    expect(wrapper.text()).toContain('Really?')
  })

  it('emits confirm and closes when the confirm button is pressed', async () => {
    const wrapper = mountModal({ confirmText: 'Delete' })

    const confirm = buttonNamed(wrapper, 'Delete')
    await confirm.trigger('click')

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('emits cancel and closes when the cancel button is pressed', async () => {
    const wrapper = mountModal({ cancelText: 'Cancel' })

    const cancel = buttonNamed(wrapper, 'Cancel')
    await cancel.trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('ignores cancel while persistent', async () => {
    const wrapper = mountModal({ cancelText: 'Cancel', persistent: true })

    const cancel = buttonNamed(wrapper, 'Cancel')
    await cancel.trigger('click')

    expect(wrapper.emitted('cancel')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(cancel.attributes('disabled')).toBeDefined()
  })

  it('emits cancel when the platform closes the dialog', async () => {
    const wrapper = mountModal()
    const dialog = dialogOf(wrapper)

    dialog.close()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('falls back to the item name sentence when no message is given', () => {
    const wrapper = mountModal({ message: undefined, itemName: 'Capitals' })

    expect(wrapper.text()).toContain('Are you sure you want to delete "Capitals"?')
    expect(wrapper.text()).toContain('This action cannot be undone.')
  })

  // QUA-1: a dialog-wide Enter handler used to confirm on any bubbled Enter,
  // so Enter while Cancel had the focus deleted the item instead of cancelling.
  it('does not confirm when Enter is pressed on the dialog', async () => {
    const wrapper = mountModal()
    const dialog = wrapper.get('dialog')

    await dialog.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(dialogOf(wrapper).open).toBe(true)
  })

  it('does not confirm when Enter is pressed on the focused cancel button', async () => {
    const wrapper = mountAttachedModal({ cancelText: 'Cancel', confirmText: 'Delete' })
    const cancel = await focusNamed(wrapper, 'Cancel')

    expect(document.activeElement).toBe(cancel.element)

    await cancel.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(dialogOf(wrapper).open).toBe(true)
  })

  it('does not confirm when Space is pressed on the focused cancel button', async () => {
    const wrapper = mountAttachedModal({ cancelText: 'Cancel', confirmText: 'Delete' })
    const cancel = await focusNamed(wrapper, 'Cancel')

    expect(document.activeElement).toBe(cancel.element)

    await cancel.trigger('keydown', { key: ' ', code: 'Space' })

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(dialogOf(wrapper).open).toBe(true)
  })

  it('does not confirm from Enter on the dialog while persistent', async () => {
    const wrapper = mountModal({ persistent: true })
    const dialog = wrapper.get('dialog')

    await dialog.trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(dialogOf(wrapper).open).toBe(true)
  })

  it('does not confirm from Enter or Space on cancel while persistent', async () => {
    const wrapper = mountModal({ cancelText: 'Cancel', persistent: true })
    const cancel = buttonNamed(wrapper, 'Cancel')

    // The persistent dialog disables Cancel, so a browser cannot focus it; the
    // keydown is still dispatched from the button to prove the dialog itself
    // carries no shortcut.
    await cancel.trigger('keydown', { key: 'Enter' })
    await cancel.trigger('keydown', { key: ' ', code: 'Space' })

    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(dialogOf(wrapper).open).toBe(true)
  })
})
