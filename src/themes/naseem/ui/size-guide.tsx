import type { ProductEntity } from '@/core'

type Chart = Exclude<ProductEntity['size_chart'], 'none'>

/*
 * The product's size chart (backend reply 2026-12-25 §7.1): its own, else its category's. A disclosure under the sizes,
 * so it works without JavaScript and stays out of the way. The first column is the size; the sizes are free text, not
 * tied to the size option, so nothing is matched here. A wide chart scrolls sideways inside its own box.
 */
export function SizeGuide({
  chart,
  labels,
}: {
  chart: Chart
  labels: { sizeGuide: string; unit: Record<Chart['unit'], string> }
}) {
  const [first, ...rest] = chart.columns
  return (
    <details className="nsm:group nsm:rounded-theme nsm:border nsm:border-line/60 nsm:bg-bg">
      <summary className="nsm:flex nsm:min-h-11 nsm:cursor-pointer nsm:list-none nsm:items-center nsm:justify-between nsm:gap-3 nsm:px-4 nsm:text-sm nsm:font-bold nsm:marker:hidden nsm:focus-visible:outline-2 nsm:focus-visible:outline-primary nsm:[&::-webkit-details-marker]:hidden">
        <span className="nsm:flex nsm:items-center nsm:gap-2">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="nsm:size-5 nsm:text-primary" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4" strokeLinejoin="round" />
          </svg>
          {labels.sizeGuide}
        </span>
        <span aria-hidden="true" className="nsm:text-muted nsm:transition nsm:group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="nsm:flex nsm:flex-col nsm:gap-3 nsm:border-t nsm:border-line/60 nsm:px-4 nsm:py-4">
        <div
          role="region"
          tabIndex={0}
          aria-label={chart.name || labels.sizeGuide}
          className="nsm:overflow-x-auto nsm:rounded-theme nsm:focus-visible:outline-2 nsm:focus-visible:outline-primary"
        >
          <table className="nsm:w-full nsm:border-collapse nsm:text-sm">
            <caption className="nsm:pb-2 nsm:text-start">
              {chart.name ? <span className="nsm:block nsm:font-bold">{chart.name}</span> : null}
              <span className="nsm:block nsm:text-muted">{labels.unit[chart.unit]}</span>
            </caption>
            <thead>
              <tr className="nsm:bg-brand-soft">
                <th scope="col" className="nsm:px-3 nsm:py-2 nsm:text-start nsm:font-bold">
                  {first}
                </th>
                {rest.map((c, i) => (
                  <th key={i} scope="col" className="nsm:whitespace-nowrap nsm:px-3 nsm:py-2 nsm:text-center nsm:font-bold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.rows.map(([size, ...cells], r) => (
                <tr key={r} className="nsm:border-t nsm:border-line/50">
                  <th scope="row" className="nsm:px-3 nsm:py-2 nsm:text-start nsm:font-bold">
                    {size}
                  </th>
                  {cells.map((cell, i) => (
                    <td key={i} className="nsm:whitespace-nowrap nsm:px-3 nsm:py-2 nsm:text-center nsm:tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {chart.notes ? <p className="nsm:whitespace-pre-line nsm:text-sm nsm:text-muted">{chart.notes}</p> : null}
      </div>
    </details>
  )
}
