// Where a return comes from: by holding, and by group against the benchmark.
import type { AssetClass, Region } from './market.ts'

/** So many units of something over the whole time. */
export interface Line { class: AssetClass; region: Region; units: number; prices: readonly number[] }
export type GroupBy = 'class' | 'region'

export const valueAt = (lines: readonly Line[], day: number): number => lines.reduce((sum, l) => sum + l.units * l.prices[day], 0)
export const valuesOf = (lines: readonly Line[], days: number): number[] => Array.from({ length: days }, (_, day) => valueAt(lines, day))

/** What one line adds to the return of all. The contributions of all lines add up to that return. */
export const contribution = (line: Line, all: readonly Line[], from: number, to: number): number =>
  (line.units * (line.prices[to] - line.prices[from])) / valueAt(all, from)

export interface Effect {
  name: string
  weight: number
  benchmarkWeight: number
  return: number
  benchmarkReturn: number
  /** From having more or less of the group than the benchmark. */
  allocation: number
  /** From having other things in the group than the benchmark. */
  selection: number
  total: number
}

/** After Brinson and Fachler, with the interaction in the selection: the totals of all groups add up
 * to the return of the portfolio less the one of the benchmark. */
export function attribute(portfolio: readonly Line[], benchmark: readonly Line[], names: readonly string[], by: GroupBy, from: number, to: number): Effect[] {
  const side = (all: readonly Line[], name: string): [weight: number, change: number] => {
    const own = all.filter((l) => l[by] === name)
    const start = valueAt(own, from)
    return [start / valueAt(all, from), start === 0 ? 0 : valueAt(own, to) / start - 1]
  }
  const market = valueAt(benchmark, to) / valueAt(benchmark, from) - 1
  return names.map((name) => {
    const [benchmarkWeight, benchmarkReturn] = side(benchmark, name)
    const [weight, change] = side(portfolio, name)
    // A group the benchmark does not have is a decision against the benchmark as a whole.
    const allocation = (weight - benchmarkWeight) * ((benchmarkWeight === 0 ? change : benchmarkReturn) - market)
    const selection = benchmarkWeight === 0 ? 0 : weight * (change - benchmarkReturn)
    return { name, weight, benchmarkWeight, return: change, benchmarkReturn, allocation, selection, total: allocation + selection }
  }).filter((e) => e.weight > 0 || e.benchmarkWeight > 0)
}
