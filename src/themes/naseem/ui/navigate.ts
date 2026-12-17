/** Leaves for another page (its own module, so a test can stand in for the browser's navigation). */
export function go(url: string): void {
  location.assign(url)
}
