/**
 * The theme's only raw HTML: rich text that sanitizeRichText (@/core/shared/rich-text, server only) has already
 * cleaned. Never pass anything else.
 */
export function RichText({ sanitizedHtml }: { sanitizedHtml: string }) {
  return (
    <div
      className="nsm:flex nsm:flex-col nsm:gap-3 nsm:leading-relaxed nsm:[&_a]:text-primary nsm:[&_a]:underline nsm:[&_ol]:list-decimal nsm:[&_ol]:ps-5 nsm:[&_ul]:list-disc nsm:[&_ul]:ps-5"
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  )
}
