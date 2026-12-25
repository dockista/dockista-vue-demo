// What can be said about a row of daily values. Plain functions, no data of their own.

const YEAR = 252

export const changes = (values: readonly number[]): number[] => values.slice(1).map((v, i) => v / values[i] - 1)

function deviation(values: readonly number[]): number {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1))
}

/** The return with all payments of the client taken out, day by day, as an index that starts at 1.
 * A payment arrives at the end of its day: it is in the value of that day but has earned nothing. */
export function timeWeighted(values: readonly number[], flows: ReadonlyMap<number, number>): number[] {
  const index = [1]
  for (let i = 1; i < values.length; i++) index.push((index[i - 1] * (values[i] - (flows.get(i) ?? 0))) / values[i - 1])
  return index
}

/** How far every value is below the highest one before it, as a share: 0 or less. */
export function drawdowns(values: readonly number[]): number[] {
  let peak = 0
  return values.map((v) => v / (peak = Math.max(peak, v)) - 1)
}

/** Standard deviation of the daily returns, for a year. */
export const volatility = (values: readonly number[]): number => deviation(changes(values)) * Math.sqrt(YEAR)

/** How much the return differs from the one of the benchmark, for a year. */
export function trackingError(values: readonly number[], benchmark: readonly number[]): number {
  const other = changes(benchmark)
  return deviation(changes(values).map((c, i) => c - other[i])) * Math.sqrt(YEAR)
}

/** The loss of one day that was not exceeded on `confidence` of all days, as a positive share. */
export function valueAtRisk(values: readonly number[], confidence = 0.95): number {
  const sorted = changes(values).sort((a, b) => a - b)
  return Math.max(0, -sorted[Math.floor(sorted.length * (1 - confidence))])
}

/** A return over several years, as the same return every year. */
export const perYear = (total: number, days: number): number => (days > YEAR ? (1 + total) ** (YEAR / days) - 1 : total)
