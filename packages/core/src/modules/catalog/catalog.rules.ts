/** Whole percent off, from the two prices; null when there is no real discount (under 1%). */
export function discountPercent(amount: number, compareAt: number | null): number | null {
  if (compareAt === null || compareAt <= amount || compareAt <= 0) return null
  const percent = Math.round(((compareAt - amount) / compareAt) * 100)
  return percent >= 1 ? percent : null
}
