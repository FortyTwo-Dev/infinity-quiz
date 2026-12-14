import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import {
  oklchWithAlpha,
  useCssVariable,
  useThemeColor,
  useThemeRadius,
} from '../../composables/useTheme'

type CssRead = (property: string) => string

const mounted: VueWrapper[] = []

/**
 * Replace the computed stylesheet read with a controllable stand-in: the value
 * of a property is decided by the test, at the moment it is read.
 */
function stubComputedStyle(read: CssRead) {
  const getPropertyValue = vi.fn<CssRead>((property) => read(property))
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    getPropertyValue,
  } as unknown as CSSStyleDeclaration)
  return getPropertyValue
}

/** Mount a host that renders the ref returned by a composable as its text. */
function mountRefValue<T>(useValue: () => Ref<T>): VueWrapper {
  const Host = defineComponent({
    name: 'RefValueHost',
    setup() {
      const value = useValue()
      return () => h('div', String(value.value))
    },
  })
  const wrapper = mount(Host)
  mounted.push(wrapper)
  return wrapper
}

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount()
  vi.restoreAllMocks()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.accent
})

describe('oklchWithAlpha', () => {
  it('trims the surrounding whitespace and appends the alpha channel', () => {
    expect(oklchWithAlpha(' oklch(54% 0.245 262.881) ', 0.1)).toBe('oklch(54% 0.245 262.881 / 0.1)')
  })

  it('replaces an existing alpha channel', () => {
    expect(oklchWithAlpha('oklch(54% 0.245 262.881 / 0.5)', 0.1)).toBe(
      'oklch(54% 0.245 262.881 / 0.1)',
    )
  })

  it('drops the trailing space of the head before appending the alpha', () => {
    expect(oklchWithAlpha('oklch(54% 0.245 262.881 )', 0.1)).toBe('oklch(54% 0.245 262.881 / 0.1)')
  })

  it('leaves a value without a closing parenthesis unchanged', () => {
    expect(oklchWithAlpha('red', 0.1)).toBe('red')
  })
})

describe('useCssVariable', () => {
  it('trims the value read from the stylesheet', () => {
    stubComputedStyle(() => '  red  ')

    const wrapper = mountRefValue(() => useCssVariable('--it-bg'))

    expect(wrapper.text()).toBe('red')
  })

  it('re-reads the variable when the theme attribute changes', async () => {
    stubComputedStyle(() =>
      document.documentElement.dataset.theme === 'dark' ? ' #111111 ' : ' #ffffff ',
    )

    const wrapper = mountRefValue(() => useCssVariable('--it-bg'))
    expect(wrapper.text()).toBe('#ffffff')

    document.documentElement.dataset.theme = 'dark'
    await nextTick()
    await nextTick()

    expect(wrapper.text()).toBe('#111111')
  })

  it('re-reads the variable when the accent attribute changes', async () => {
    stubComputedStyle(() =>
      document.documentElement.dataset.accent === 'violet' ? '#7c3aed' : '#16a34a',
    )

    const wrapper = mountRefValue(() => useCssVariable('--it-accent'))
    expect(wrapper.text()).toBe('#16a34a')

    document.documentElement.dataset.accent = 'violet'
    await nextTick()
    await nextTick()

    expect(wrapper.text()).toBe('#7c3aed')
  })
})

describe('useThemeColor', () => {
  it('reads the accent custom property and exposes its value', () => {
    const getPropertyValue = stubComputedStyle(() => 'oklch(54% 0.245 262.881)')

    const wrapper = mountRefValue(() => useThemeColor('accent'))

    expect(getPropertyValue).toHaveBeenCalledWith('--it-accent')
    expect(wrapper.text()).toBe('oklch(54% 0.245 262.881)')
  })
})

describe('useThemeRadius', () => {
  const cases: Array<[string, number]> = [
    ['1rem', 16],
    ['1.5rem', 24],
    ['2rem', 32],
    [' 1.5rem ', 24],
    ['16px', 0],
    ['not-a-numberrem', 0],
  ]

  it.each(cases)('converts %s to %i pixels', (cssValue, expected) => {
    stubComputedStyle(() => cssValue)

    const wrapper = mountRefValue(() => useThemeRadius())

    expect(wrapper.text()).toBe(String(expected))
  })
})
