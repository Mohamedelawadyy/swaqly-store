import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { NoScriptNote } from './no-script-note'

it('says the page needs JavaScript and hides the waiting state, with scripting off only', () => {
  expect(renderToStaticMarkup(<NoScriptNote text="x" />)).toBe(
    '<noscript><style>[data-plt-waiting]{display:none}</style><p class="plt-cart__loading">x</p></noscript>',
  )
})
