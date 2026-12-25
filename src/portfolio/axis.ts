import { ticks } from '../options/axis.ts'

/** Round values for an axis, and with how many digits all of them have to be written. */
export function axis(low: number, high: number, count: number): { values: number[]; digits: number } {
  // More lines than this are noise, however tall the panel is.
  const values = ticks(low, high, Math.min(8, count))
  return { values, digits: [0, 1, 2].find((d) => values.every((v) => Math.abs(v - Number(v.toFixed(d))) < 1e-9)) ?? 3 }
}
