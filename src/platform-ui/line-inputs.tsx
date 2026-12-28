import type { QuoteLive } from '@/core/contract'
import type { ProductInputProblem } from '@/core/contract/curated'
import type { Locale } from '@/core/shared/i18n'

/*
 * The shopper's answers to a product's questions on the cart and checkout lines (backend reply 2026-12-25 §1.1): the quote
 * gives each line its answers as kept (label_text, value_text) and what they add to the piece; a refused answer
 * (422 product_inputs_invalid) holds its line back with the reason.
 */

export interface InputWords {
  /** {amount}: what the answer adds to each piece. */
  inputExtra: string
  /** By reason; {field} the question, {max}/{min} the limits. */
  inputProblem: Record<ProductInputProblem['reason'], string>
  inputFix: string
}

export const INPUT_WORDS: Record<Locale, InputWords> = {
  ar: {
    inputExtra: '+{amount} للقطعة',
    inputProblem: {
      required: 'لازم تجاوب على «{field}».',
      too_long: '«{field}» أطول من {max} حرف.',
      not_a_number: '«{field}» لازم تكون رقم صحيح.',
      out_of_range: '«{field}» لازم تكون من {min} لـ {max}.',
      not_a_choice: 'الاختيار في «{field}» مبقاش موجود.',
      unknown_field: 'السؤال «{field}» اتشال من المنتج.',
      invalid: 'الإجابة في «{field}» مش مقبولة.',
    },
    inputFix: 'شيل السطر ده وضيفه تاني من صفحة المنتج بالإجابات الصح.',
  },
  en: {
    inputExtra: '+{amount} per piece',
    inputProblem: {
      required: '«{field}» needs an answer.',
      too_long: '«{field}» is longer than {max} characters.',
      not_a_number: '«{field}» must be a whole number.',
      out_of_range: '«{field}» must be between {min} and {max}.',
      not_a_choice: 'The choice for «{field}» is no longer offered.',
      unknown_field: 'The question «{field}» was taken off the product.',
      invalid: 'The answer to «{field}» was not accepted.',
    },
    inputFix: 'Remove this line and add it again from the product page with the right answers.',
  },
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''))

type QuoteInput = QuoteLive['items'][number]['inputs'][number]

/** The questions' names from a quote line, kept for a line a later quote leaves out. */
export const inputLabels = (inputs: QuoteInput[]): Record<string, string> =>
  Object.fromEntries(inputs.map((i) => [i.key, i.label_text]))

/** A line's answers, one per row: the question, the answer, and what it adds to each piece. */
export function LineAnswers({ inputs, words, money }: { inputs: QuoteInput[]; words: InputWords; money: (minor: number) => string }) {
  if (inputs.length === 0) return null
  return (
    <dl className="plt-answers">
      {inputs.map((input) => (
        <div key={input.key} className="plt-answers__row">
          <dt>{input.label_text}:</dt>
          <dd>
            <bdi>{input.value_text}</bdi>
            {input.extra_price_amount > 0 ? (
              <span className="plt-answers__extra"> {fill(words.inputExtra, { amount: money(input.extra_price_amount) })}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Why the line's answers were refused, by question, and what to do. */
export function InputProblems({ problems, labels, words }: { problems: ProductInputProblem[]; labels: Record<string, string>; words: InputWords }) {
  return (
    <div className="plt-line__issue">
      <ul className="plt-answers__problems">
        {problems.map((p) => (
          <li key={`${p.key}:${p.reason}`}>
            {fill(words.inputProblem[p.reason], { field: labels[p.key] ?? p.key, max: (p.reason === 'too_long' ? p.max_length : p.max_value) ?? '', min: p.min_value ?? '' })}
          </li>
        ))}
      </ul>
      <p>{words.inputFix}</p>
    </div>
  )
}
