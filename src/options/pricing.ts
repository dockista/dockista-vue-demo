// Black-Scholes prices and greeks of European options, without dividends.

export type Kind = 'call' | 'put'

export interface Greeks {
  /** Change of the price with one point of the underlying. */
  delta: number
  /** Change of delta with one point of the underlying. */
  gamma: number
  /** Change of the price with one point of volatility. */
  vega: number
  /** Change of the price with one day. */
  theta: number
  /** Change of the price with one point of interest. */
  rho: number
}
export interface Priced extends Greeks { price: number }

export const RATE = 0.032
const YEAR = 365

const density = (x: number): number => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI)

/** The normal distribution. Series near the middle, continued fraction in the tails: both are exact
 * to the last digits, which the finite differences in the tests need. */
export function normal(x: number): number {
  if (Math.abs(x) > 6) {
    let fraction = 0
    for (let k = 40; k > 0; k--) fraction = k / (Math.abs(x) + fraction)
    const tail = density(x) / (Math.abs(x) + fraction)
    return x < 0 ? tail : 1 - tail
  }
  let term = x
  let sum = x
  for (let k = 3; Math.abs(term) > 1e-17 * Math.abs(sum); k += 2) sum += (term *= (x * x) / k)
  return 0.5 + density(x) * sum
}

/** `days` until expiry, `vol` per year as a share. At expiry only the intrinsic value is left. */
export function price(kind: Kind, spot: number, strike: number, days: number, vol: number, rate = RATE): Priced {
  const sign = kind === 'call' ? 1 : -1
  if (days <= 0 || spot <= 0) {
    const inside = sign * (spot - strike) > 0
    // Without a price left there is only the discounted strike.
    const paid = strike * Math.exp((-rate * Math.max(0, days)) / YEAR)
    return { price: Math.max(0, sign * (spot - paid)), delta: inside ? sign : 0, gamma: 0, vega: 0, theta: 0, rho: 0 }
  }
  const t = days / YEAR
  const root = Math.sqrt(t)
  const d1 = (Math.log(spot / strike) + (rate + (vol * vol) / 2) * t) / (vol * root)
  const d2 = d1 - vol * root
  const paid = strike * Math.exp(-rate * t)
  const used = sign * paid * normal(sign * d2)
  return {
    price: Math.max(0, sign * spot * normal(sign * d1) - used),
    delta: sign * normal(sign * d1),
    gamma: density(d1) / (spot * vol * root),
    vega: (spot * density(d1) * root) / 100,
    theta: (-(spot * density(d1) * vol) / (2 * root) - rate * used) / YEAR,
    rho: (used * t) / 100,
  }
}

/** The chance that the underlying ends above a price. */
export function chanceAbove(level: number, spot: number, days: number, vol: number, rate = RATE): number {
  if (level <= 0) return 1
  const t = Math.max(days, 1e-6) / YEAR
  return normal((Math.log(spot / level) + (rate - (vol * vol) / 2) * t) / (vol * Math.sqrt(t)))
}
