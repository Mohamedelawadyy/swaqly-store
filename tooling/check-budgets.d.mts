export declare const BUDGETS: { jsKb: number; cssKb: number }
export declare function measure(
  html: string,
  fetcher: (path: string) => Promise<string>,
  budgets?: { jsKb: number; cssKb: number },
): Promise<{ js: { files: string[]; gzipKb: number; budgetKb: number }; css: { files: string[]; gzipKb: number; budgetKb: number }; ok: boolean }>
