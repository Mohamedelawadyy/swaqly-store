import { render as draw, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PreviewBar } from './preview-bar'

afterEach(() => vi.restoreAllMocks())

const fetchSpy = () => vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }))

describe('PreviewBar', () => {
  it("a library theme's drafts", () => {
    fetchSpy()
    draw(<PreviewBar state={{ kind: 'store_theme' }} locale="ar" />)
    expect(screen.getByText('معاينة: مش منشور')).toBeTruthy()
  })

  it('a catalogue version, by name and version, in both languages', () => {
    fetchSpy()
    const { unmount } = draw(
      <PreviewBar state={{ kind: 'catalog_version', name: 'سوقلي الأساسي', version: '2.0.0' }} locale="ar" />,
    )
    expect(screen.getByText('بتعاين قالب سوقلي الأساسي 2.0.0: لسه ماتضافش')).toBeTruthy()
    unmount()
    draw(<PreviewBar state={{ kind: 'catalog_version', name: 'Souqly Basic', version: '2.0.0' }} locale="en" />)
    expect(screen.getByText('Previewing the template Souqly Basic 2.0.0: not added yet')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Leave preview' })).toBeTruthy()
  })

  it('the leave button is a plain form, so it works without JavaScript', () => {
    fetchSpy()
    draw(<PreviewBar state={{ kind: 'store_theme' }} locale="ar" />)
    const button = screen.getByRole('button', { name: 'اخرج من المعاينة' })
    const form = button.closest('form')!
    expect(form.getAttribute('method')).toBe('post')
    expect(form.getAttribute('action')).toBe('/api/preview')
  })

  it('an expired link says so, and drops the cookie once, quietly', () => {
    const spy = fetchSpy()
    draw(<PreviewBar state={{ kind: 'invalid' }} locale="ar" />)
    expect(screen.getByText('رابط المعاينة خلص: افتحه تاني من لوحة التحكم')).toBeTruthy()
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith('/api/preview?quiet=1', { method: 'POST' })
  })

  it('a preview that failed to load keeps the cookie', () => {
    const spy = fetchSpy()
    draw(<PreviewBar state={{ kind: 'failed' }} locale="en" />)
    expect(screen.getByText("Couldn't load the preview, try again")).toBeTruthy()
    expect(spy).not.toHaveBeenCalled()
  })
})
