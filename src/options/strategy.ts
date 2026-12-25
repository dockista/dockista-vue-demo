// Several contracts together: their value, their payoff, and the usual combinations.
import { chanceAbove, price } from './pricing.ts'
import type { Kind, Priced } from './pricing.ts'

/** Shares, or units of the index, per contract. */
export const SIZE = 100

export interface Contract {
  /** `shares` are a hundred pieces of the underlying itself. */
  kind: Kind | 'shares'
  strike: number
  /** Until expiry. */
  days: number
  /** The volatility it trades at. In a scenario it is shifted, but not read from the smile again. */
  vol: number
  /** Below zero if sold. */
  quantity: number
  /** Per share. */
  paid: number
}

export interface Shock {
  /** Of the underlying, as a share. */
  move: number
  /** Added to every volatility. */
  vol: number
  /** Days that pass. */
  days: number
}

export function priced({ kind, strike, days, vol }: Contract, spot: number, shock: Shock = { move: 0, vol: 0, days: 0 }): Priced {
  const at = spot * (1 + shock.move)
  if (kind === 'shares') return { price: at, delta: 1, gamma: 0, vega: 0, theta: 0, rho: 0 }
  return price(kind, at, strike, days - shock.days, Math.max(0.01, vol + shock.vol))
}

/** What it is worth now minus what was paid for it. */
export const profit = (contracts: readonly Contract[], spot: number, shock?: Shock): number =>
  contracts.reduce((sum, c) => sum + SIZE * c.quantity * (priced(c, spot, shock).price - c.paid), 0)

/** Days until the first of the contracts expires. The payoff is drawn for this day. */
export const firstExpiry = (contracts: readonly Contract[]): number => Math.min(...contracts.map((c) => c.days))

const atExpiry = (contracts: readonly Contract[]) => {
  const shock = { move: 0, vol: 0, days: firstExpiry(contracts) }
  return (spot: number): number => profit(contracts, spot, shock)
}

/** Prices to look at: evenly spread from zero to far above the last strike, and every strike. */
function samples(contracts: readonly Contract[]): number[] {
  const strikes = contracts.map((c) => c.strike)
  const far = 3 * Math.max(...strikes)
  return [...strikes, ...Array.from({ length: 1201 }, (_, i) => (far * i) / 1200)].sort((a, b) => a - b)
}

/** The prices of the underlying at which the strategy neither wins nor loses at the first expiry. */
export function breakEvens(contracts: readonly Contract[]): number[] {
  if (contracts.length === 0) return []
  const at = atExpiry(contracts)
  const found: number[] = []
  const points = samples(contracts)
  let before = at(points[0])
  for (let i = 1; i < points.length; i++) {
    const now = at(points[i])
    if (before !== 0 && Math.sign(now) !== Math.sign(before)) {
      let [low, high] = [points[i - 1], points[i]]
      for (let n = 0; n < 50; n++) {
        const middle = (low + high) / 2
        if (Math.sign(at(middle)) === Math.sign(before)) low = middle
        else high = middle
      }
      found.push((low + high) / 2)
    }
    before = now
  }
  return found
}

/** The most that can be won and lost at the first expiry. Infinite if there is no end to it. */
export function extremes(contracts: readonly Contract[]): { best: number; worst: number } {
  if (contracts.length === 0) return { best: 0, worst: 0 }
  const values = samples(contracts).map(atExpiry(contracts))
  // Far above every strike only calls and shares still move, each by one point per point.
  const slope = contracts.reduce((sum, c) => sum + (c.kind === 'put' ? 0 : c.quantity), 0)
  return { best: slope > 0 ? Infinity : Math.max(...values), worst: slope < 0 ? -Infinity : Math.min(...values) }
}

/** The chance of a profit at the first expiry. */
export function chanceOfProfit(contracts: readonly Contract[], spot: number, vol: number): number {
  if (contracts.length === 0) return 0
  const at = atExpiry(contracts)
  const days = firstExpiry(contracts)
  const ends = [0, ...breakEvens(contracts), Infinity]
  let chance = 0
  for (let i = 1; i < ends.length; i++) {
    const [low, high] = [ends[i - 1], ends[i]]
    if (at(high === Infinity ? low * 1.5 + spot : (low + high) / 2) <= 0) continue
    chance += chanceAbove(low, spot, days, vol) - (high === Infinity ? 0 : chanceAbove(high, spot, days, vol))
  }
  return chance
}

export interface Choice { kind: Kind; strike: number; expiry: number; quantity: number }

type Preset = (centre: number, wing: number, expiry: number, later: number) => Choice[]
/** Built around the strike nearest to the price. `wing` is a handful of strikes. */
export const PRESETS: Record<string, Preset> = {
  'Call spread': (centre, wing, expiry) => [
    { kind: 'call', strike: centre, expiry, quantity: 10 },
    { kind: 'call', strike: centre + wing, expiry, quantity: -10 },
  ],
  Straddle: (centre, _, expiry) => [
    { kind: 'call', strike: centre, expiry, quantity: 10 },
    { kind: 'put', strike: centre, expiry, quantity: 10 },
  ],
  'Iron condor': (centre, wing, expiry) => [
    { kind: 'put', strike: centre - 2 * wing, expiry, quantity: 10 },
    { kind: 'put', strike: centre - wing, expiry, quantity: -10 },
    { kind: 'call', strike: centre + wing, expiry, quantity: -10 },
    { kind: 'call', strike: centre + 2 * wing, expiry, quantity: 10 },
  ],
  Butterfly: (centre, wing, expiry) => [
    { kind: 'call', strike: centre - wing, expiry, quantity: 10 },
    { kind: 'call', strike: centre, expiry, quantity: -20 },
    { kind: 'call', strike: centre + wing, expiry, quantity: 10 },
  ],
  Calendar: (centre, _, expiry, later) => [
    { kind: 'call', strike: centre, expiry, quantity: -10 },
    { kind: 'call', strike: centre, expiry: later, quantity: 10 },
  ],
}
