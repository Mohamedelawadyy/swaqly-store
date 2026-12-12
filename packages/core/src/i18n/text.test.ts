import { describe, expect, it } from 'vitest'
import { pickText } from './text'

describe('pickText', () => {
  it('takes the asked language', () => expect(pickText({ ar: 'أهلًا', en: 'Hi' }, 'en')).toBe('Hi'))
  it('falls back to the other language', () => expect(pickText({ ar: 'أهلًا', en: '' }, 'en')).toBe('أهلًا'))
  it('both empty is null', () => expect(pickText({ ar: '', en: '' }, 'ar')).toBeNull())
  it('blank string is null', () => expect(pickText('   ', 'ar')).toBeNull())
  it('plain string passes', () => expect(pickText('قميص', 'en')).toBe('قميص'))
  it('nothing is null', () => {
    expect(pickText(null, 'ar')).toBeNull()
    expect(pickText(undefined, 'ar')).toBeNull()
  })
})

describe('pickText with partial translations', () => {
  it('a missing language falls back', () => expect(pickText({ en: 'Hi' }, 'ar')).toBe('Hi'))
  it('null entries are empty', () => expect(pickText({ ar: null, en: null }, 'ar')).toBeNull())
})
