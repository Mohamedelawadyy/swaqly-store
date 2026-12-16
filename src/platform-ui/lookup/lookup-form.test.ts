import { describe, expect, it } from 'vitest'
import { readLookup } from './lookup-form'

describe('readLookup', () => {
  it('takes the number without # or spaces, and the phone as checkout sends it', () => {
    expect(readLookup({ number: ' #10482 ', phone: '0100 123-4567' })).toEqual({ ok: true, number: 10482, phone: '01001234567' })
  })

  it('Arabic digits count', () => {
    expect(readLookup({ number: '١٠٤٨٢', phone: '٠١٠٠١٢٣٤٥٦٧' })).toEqual({ ok: true, number: 10482, phone: '01001234567' })
  })

  it('both are needed, and the number is digits only', () => {
    expect(readLookup({ number: '', phone: '' })).toEqual({ ok: false, errors: { number: 'required', phone: 'required' } })
    expect(readLookup({ number: '10a82', phone: '01001234567' })).toEqual({ ok: false, errors: { number: 'invalid' } })
    expect(readLookup({ number: '0', phone: '01001234567' })).toEqual({ ok: false, errors: { number: 'invalid' } })
    expect(readLookup({ number: '10482', phone: '12' })).toEqual({ ok: false, errors: { phone: 'invalid' } })
  })
})
