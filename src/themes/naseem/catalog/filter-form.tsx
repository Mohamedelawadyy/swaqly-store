import type { CatalogQuery, CatalogSort, Locale, StorefrontFilter } from '@/core'
import { Button } from '../ui/button'
import { AutoSubmit } from './auto-submit'
import { catalogCopy } from './copy'

/** The query's other parts as hidden inputs, so one form changes only its own part. */
export function Hiddens({ query, keep }: { query: CatalogQuery; keep: Array<'q' | 'fields' | 'rating' | 'sort'> }) {
  return (
    <>
      {keep.includes('q') && query.q ? <input type="hidden" name="q" value={query.q} /> : null}
      {keep.includes('fields')
        ? Object.entries(query.fields).flatMap(([key, values]) =>
            values.map((value) => <input key={`${key}=${value}`} type="hidden" name={`f.${key}`} value={value} />),
          )
        : null}
      {keep.includes('rating') && query.rating ? <input type="hidden" name="rating" value={String(query.rating)} /> : null}
      {keep.includes('sort') && query.sort !== 'newest' ? <input type="hidden" name="sort" value={query.sort} /> : null}
    </>
  )
}

const box = 'nsm:size-5 nsm:shrink-0 nsm:accent-[var(--primary)]'
const row = 'nsm:flex nsm:min-h-11 nsm:cursor-pointer nsm:items-center nsm:gap-3 nsm:rounded-theme nsm:px-2 nsm:hover:bg-soft'

/**
 * The filters as one GET form (spec §8): a fieldset per field, a checkbox per option (a yes/no field: one checkbox),
 * the rating when reviews are on. Submitting starts again at page 1. Counts are left out while searching: the API
 * counts the category or the store, not the search's results.
 */
export function FilterForm({
  id,
  filters,
  query,
  reviews,
  showCounts,
  locale,
}: {
  id: string
  filters: StorefrontFilter[]
  query: CatalogQuery
  reviews: boolean
  showCounts: boolean
  locale: Locale
}) {
  const t = catalogCopy[locale]
  const shown = filters.filter((f) => f.options.length > 0)
  return (
    <form id={id} method="get" aria-label={t.filterForm} data-catalog-filters="" className="nsm:flex nsm:flex-col nsm:gap-5">
      <Hiddens query={query} keep={['q', 'sort']} />
      {shown.map((filter) => {
        const chosen = query.fields[filter.key] ?? []
        const options = filter.type === 'boolean' ? filter.options.filter((o) => o.value === 'true') : filter.options
        return (
          <fieldset key={filter.key} className="nsm:flex nsm:flex-col nsm:gap-1 nsm:border-b nsm:border-line/70 nsm:pb-4">
            <legend className="nsm:mb-1 nsm:font-semibold">{filter.label_text}</legend>
            {options.map((option) => (
              <label key={option.value} className={row}>
                <input type="checkbox" name={`f.${filter.key}`} value={option.value} defaultChecked={chosen.includes(option.value)} className={box} />
                <span className="nsm:flex-1">{option.label_text}</span>
                {showCounts ? (
                  <span className="nsm:text-sm nsm:text-muted" dir="ltr">
                    {' '}
                    {option.count}
                  </span>
                ) : null}
              </label>
            ))}
          </fieldset>
        )
      })}
      {reviews ? (
        <fieldset className="nsm:flex nsm:flex-col nsm:gap-1 nsm:border-b nsm:border-line/70 nsm:pb-4">
          <legend className="nsm:mb-1 nsm:font-semibold">{t.rating}</legend>
          <label className={row}>
            <input type="radio" name="rating" value="4" defaultChecked={query.rating === 4} className={box} />
            <span aria-hidden="true" className="nsm:text-accent">
              ★
            </span>
            <span>{t.rating4}</span>
          </label>
          <label className={row}>
            <input type="radio" name="rating" value="" defaultChecked={query.rating === null} className={box} />
            <span>{t.anyRating}</span>
          </label>
        </fieldset>
      ) : null}
      <AutoSubmit always={false} />
      <div data-catalog-apply="">
        <Button type="submit" className="nsm:w-full">
          {t.apply}
        </Button>
      </div>
    </form>
  )
}

/** The sort as its own GET form; its button is for when scripts have not run (the island submits on change). */
export function SortForm({ query, reviews, locale }: { query: CatalogQuery; reviews: boolean; locale: Locale }) {
  const t = catalogCopy[locale]
  const sorts: CatalogSort[] = reviews ? ['newest', 'price_asc', 'price_desc', 'top_rated'] : ['newest', 'price_asc', 'price_desc']
  return (
    <form method="get" data-catalog-sort="" className="nsm:flex nsm:items-center nsm:gap-2">
      <Hiddens query={query} keep={['q', 'fields', 'rating']} />
      <label className="nsm:flex nsm:items-center nsm:gap-2 nsm:text-sm">
        <span className="nsm:text-muted">{t.sort}</span>
        <select
          name="sort"
          defaultValue={query.sort === 'newest' ? '' : query.sort}
          className="nsm:min-h-11 nsm:rounded-theme nsm:border nsm:border-line nsm:bg-surface nsm:px-3 nsm:font-medium nsm:text-ink nsm:shadow-soft"
        >
          {sorts.map((sort) => (
            <option key={sort} value={sort === 'newest' ? '' : sort}>
              {t.sorts[sort]}
            </option>
          ))}
        </select>
      </label>
      <AutoSubmit always />
      <button type="submit" data-catalog-apply="" className="nsm:min-h-11 nsm:rounded-theme nsm:border nsm:border-line nsm:px-3 nsm:text-sm nsm:font-semibold">
        {t.sortButton}
      </button>
    </form>
  )
}
