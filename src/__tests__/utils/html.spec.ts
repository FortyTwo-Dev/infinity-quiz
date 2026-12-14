import { describe, expect, it } from 'vitest'
import { escapeHtml } from '../../utils/html'

describe('escapeHtml', () => {
  it('escapes every character that can break out of text', () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;'")
  })

  it('escapes the ampersand before the entities it produces', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;')
  })

  it('leaves plain text unchanged', () => {
    expect(escapeHtml('plain text')).toBe('plain text')
  })

  it('leaves an empty string unchanged', () => {
    expect(escapeHtml('')).toBe('')
  })
})
