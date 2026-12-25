// Simulated markets: three years of daily prices for segments and instruments. The same numbers on
// every start, so that a report can be compared with the one of yesterday.

export const CLASSES = ['Equities', 'Government bonds', 'Corporate bonds', 'Real assets', 'Cash'] as const
export type AssetClass = (typeof CLASSES)[number]
export const REGIONS = ['Europe', 'North America', 'Asia Pacific', 'Emerging markets', 'Global'] as const
export type Region = (typeof REGIONS)[number]

export interface Instrument {
  id: string
  name: string
  class: AssetClass
  region: Region
  /** Sector, or what kind of bond or fund it is. */
  kind: string
  /** In euros, at the last close. */
  price: number
  /** Trades are whole multiples of it. */
  lot: number
  /** How strongly it follows its segment. */
  beta: number
  /** What it earns beyond its segment, a year. */
  alpha: number
  /** Movement of its own, a year. */
  own: number
  /** Dividend or coupon a year, as a share of the price, and the months in which it is paid. */
  income: number
  months: number[]
  /** A bond that is paid back within the next twelve months. */
  maturity?: string
}

/** All working days until the last close. */
export const DAYS: readonly string[] = (() => {
  const days: string[] = []
  const day = new Date('2023-12-18T00:00:00Z')
  for (const end = new Date('2026-12-18T00:00:00Z'); day <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    if (day.getUTCDay() % 6 !== 0) days.push(day.toISOString().slice(0, 10))
  }
  return days
})()
export const LAST = DAYS.length - 1

const instrument = (id: string, name: string, assetClass: AssetClass, region: Region, kind: string, price: number, [beta, alpha, own]: number[], income = 0, months: number[] = [], extra: Partial<Instrument> = {}): Instrument =>
  ({ id, name, class: assetClass, region, kind, price, lot: assetClass.endsWith('bonds') ? 1000 : 10, beta, alpha, own, income, months, ...extra })

export const INSTRUMENTS: readonly Instrument[] = [
  instrument('HLDN', 'Halden Pharma', 'Equities', 'Europe', 'Health care', 118.4, [0.8, 0.05, 0.098], 0.024, [5]),
  instrument('NRVK', 'Norrvik Energy', 'Equities', 'Europe', 'Energy', 31.62, [1, -0.06, 0.117], 0.052, [5, 11]),
  instrument('ORBL', 'Orbelin Industries', 'Equities', 'Europe', 'Industrials', 204.1, [1.15, 0.07, 0.104], 0.021, [6]),
  instrument('MRCX', 'Marceau Atelier', 'Equities', 'Europe', 'Consumer goods', 562.8, [1.1, -0.09, 0.124], 0.018, [4, 12]),
  instrument('TLBR', 'Talbruck Insurance', 'Equities', 'Europe', 'Financials', 287.3, [0.95, 0.06, 0.085], 0.044, [5]),
  instrument('CDRL', 'Cedarline Software', 'Equities', 'North America', 'Technology', 396.5, [1.15, 0.08, 0.111], 0.007, [3, 6, 9, 12]),
  instrument('KSTR', 'Kestrel Semiconductors', 'Equities', 'North America', 'Technology', 171.9, [1.35, 0.12, 0.156], 0.003, [3, 6, 9, 12]),
  instrument('PLMR', 'Palomar Health', 'Equities', 'North America', 'Health care', 428.6, [0.7, -0.08, 0.117], 0.016, [3, 6, 9, 12]),
  instrument('BRWT', 'Brightwater Stores', 'Equities', 'North America', 'Consumer goods', 88.25, [0.75, 0.02, 0.091], 0.013, [1, 4, 7, 10]),
  instrument('SMTR', 'Summit Rail', 'Equities', 'North America', 'Industrials', 219.7, [0.95, -0.02, 0.085], 0.02, [2, 5, 8, 11]),
  instrument('MNTO', 'Minato Robotics', 'Equities', 'Asia Pacific', 'Industrials', 52.34, [1.1, 0.03, 0.111], 0.017, [6, 12]),
  instrument('CRLB', 'Coralbay Mining', 'Equities', 'Asia Pacific', 'Materials', 26.88, [1.05, -0.05, 0.137], 0.048, [3, 9]),
  instrument('EMLF', 'Emerging leaders fund', 'Equities', 'Emerging markets', 'Fund', 143.2, [1, 0.01, 0.04], 0.022, [12]),
  instrument('DE33', 'Germany 2.4 % 2033', 'Government bonds', 'Europe', 'Germany', 98.72, [1, 0, 0.008], 0.024, [2]),
  instrument('FR34', 'France 3.0 % 2034', 'Government bonds', 'Europe', 'France', 97.15, [1.1, 0.002, 0.012], 0.031, [5]),
  instrument('ES32', 'Spain 3.2 % 2032', 'Government bonds', 'Europe', 'Spain', 101.36, [0.95, 0.005, 0.012], 0.032, [10]),
  instrument('US31', 'US Treasury 4.0 % 2031', 'Government bonds', 'North America', 'United States', 94.6, [1, 0, 0.006], 0.042, [2, 8]),
  instrument('NR30', 'Norrvik Energy 3.6 % 2030', 'Corporate bonds', 'Europe', 'Energy', 100.84, [0.9, 0.004, 0.012], 0.036, [3]),
  instrument('TB27', 'Talbruck Insurance 1.9 % 2027', 'Corporate bonds', 'Europe', 'Financials', 99.41, [0.4, 0.001, 0.006], 0.019, [6], { maturity: '2027-06-15' }),
  instrument('ECBF', 'Euro corporate bond fund', 'Corporate bonds', 'Europe', 'Fund', 112.6, [1, 0.003, 0.006], 0.033, [1, 4, 7, 10], { lot: 100 }),
  instrument('CD32', 'Cedarline Software 4.6 % 2032', 'Corporate bonds', 'North America', 'Technology', 95.3, [1.05, 0.006, 0.014], 0.048, [4, 10]),
  instrument('GOLD', 'Gold bullion', 'Real assets', 'Global', 'Precious metal', 112.35, [1, 0, 0.004]),
  instrument('HBIF', 'Harbour infrastructure fund', 'Real assets', 'Europe', 'Fund', 64.9, [1, 0.015, 0.03], 0.041, [3, 9]),
  instrument('CPFE', 'Core property fund', 'Real assets', 'Europe', 'Fund', 38.2, [0.8, -0.03, 0.03], 0.038, [6, 12]),
  instrument('CASH', 'Euro account', 'Cash', 'Europe', 'Interest 2.1 %', 1, [1, 0, 0], 0.021, [3, 6, 9, 12], { lot: 1 }),
]

export interface Segment { class: AssetClass; region: Region }
interface SegmentModel extends Segment { mean: number; vol: number; equity: number; rates: number; seed: number }
/** What moves a segment: the shares of the two common sources, the rest is its own. */
const SEGMENTS: readonly SegmentModel[] = [
  { class: 'Equities', region: 'Europe', mean: 0.082, vol: 0.13, equity: 0.86, rates: 0.05, seed: 11 },
  { class: 'Equities', region: 'North America', mean: 0.108, vol: 0.15, equity: 0.9, rates: 0, seed: 12 },
  { class: 'Equities', region: 'Asia Pacific', mean: 0.07, vol: 0.145, equity: 0.7, rates: 0, seed: 13 },
  { class: 'Equities', region: 'Emerging markets', mean: 0.062, vol: 0.16, equity: 0.68, rates: 0, seed: 14 },
  { class: 'Government bonds', region: 'Europe', mean: 0.021, vol: 0.047, equity: -0.1, rates: 0.94, seed: 15 },
  { class: 'Government bonds', region: 'North America', mean: 0.026, vol: 0.062, equity: -0.12, rates: 0.8, seed: 16 },
  { class: 'Corporate bonds', region: 'Europe', mean: 0.037, vol: 0.036, equity: 0.35, rates: 0.75, seed: 17 },
  { class: 'Corporate bonds', region: 'North America', mean: 0.042, vol: 0.052, equity: 0.38, rates: 0.62, seed: 18 },
  { class: 'Real assets', region: 'Global', mean: 0.115, vol: 0.13, equity: 0.05, rates: 0.2, seed: 19 },
  { class: 'Real assets', region: 'Europe', mean: 0.044, vol: 0.075, equity: 0.5, rates: 0.3, seed: 20 },
  { class: 'Cash', region: 'Europe', mean: 0.021, vol: 0, equity: 0, rates: 0, seed: 21 },
]

/** Random numbers that are the same every time: mulberry32, and pairs of them made normal. */
export function random(seed: number): () => number {
  let a = seed * 0x9e3779b1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Daily shocks with a mean of exactly 0 and a deviation of about 1, so that the long run is what the model says. */
function shocks(seed: number, shape: (day: number) => number = () => 0): number[] {
  const next = random(seed)
  const list = Array.from({ length: LAST }, (_, i) => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()) + shape(i))
  const mean = list.reduce((sum, v) => sum + v, 0) / LAST
  return list.map((v) => v - mean)
}

/** Two bad weeks for shares and a slow way back, once in the second year and smaller in the third. */
const equity = shocks(226, (day) => (day > 338 && day < 350 ? -1.5 : day >= 350 && day < 430 ? 0.2 : day > 655 && day < 672 ? -0.6 : 0))
const rates = shocks(334)

/** A row of prices that ends at `end`. */
function path(steps: readonly number[], end: number): number[] {
  const row = [1]
  for (const step of steps) row.push(row.at(-1)! * Math.exp(step))
  return row.map((v) => (v / row.at(-1)!) * end)
}

const daily = new Map(SEGMENTS.map((s) => {
  const own = shocks(s.seed)
  const rest = Math.sqrt(Math.max(0, 1 - s.equity ** 2 - s.rates ** 2))
  return [`${s.class}|${s.region}`, own.map((o, i) => (s.vol / Math.sqrt(252)) * (s.equity * equity[i] + s.rates * rates[i] + rest * o))] as const
}))
const model = (s: Segment): SegmentModel => SEGMENTS.find((m) => m.class === s.class && m.region === s.region)!

/** The index of a segment, 100 at the last close. */
export const segmentIndex = (s: Segment): number[] =>
  path(daily.get(`${s.class}|${s.region}`)!.map((v) => v + Math.log(1 + model(s).mean) / 252), 100)

/** Prices with everything reinvested that was paid out, so that they show the whole return. */
export const PRICES: ReadonlyMap<string, readonly number[]> = new Map(INSTRUMENTS.map((x, n) => {
  const own = shocks(2795 + n)
  const drift = Math.log(1 + model(x).mean + x.alpha) / 252
  return [x.id, path(daily.get(`${x.class}|${x.region}`)!.map((v, i) => x.beta * v + (x.own / Math.sqrt(252)) * own[i] + drift), x.price)]
}))
export const find = (id: string): Instrument => INSTRUMENTS.find((x) => x.id === id)!

export const PERIODS = ['1M', '3M', 'YTD', '1Y', '3Y'] as const
export type Period = (typeof PERIODS)[number]
/** The day whose close a period starts from. */
export function startOf(period: Period): number {
  const from = { '1M': '2026-11-18', '3M': '2026-09-18', YTD: '2025-12-31', '1Y': '2025-12-18', '3Y': DAYS[0] }[period]
  return DAYS.findLastIndex((day) => day <= from)
}
