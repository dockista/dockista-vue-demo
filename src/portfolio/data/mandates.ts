// The clients, invented like everything else: what they have agreed on, and what is held for them.
import { CLASSES, INSTRUMENTS, random } from './market.ts'
import type { AssetClass, Region } from './market.ts'
import type { Targets } from './rebalance.ts'

type Strategy = 'Growth' | 'Balanced' | 'Income' | 'Capital preservation'

export interface Limits { equities: number; position: number; tracking: number; loss: number; cash: number }
export interface Mandate {
  id: string
  name: string
  strategy: Strategy
  since: number
  /** At the last close, in euros. */
  value: number
  /** Where the portfolio differs from the targets, in points. */
  tilt: Partial<Record<AssetClass, number>>
  /** Not held, for example because the client does not want them. */
  without: string[]
  /** Payments of the client: past ones, and what is planned. */
  flows: { date: string; amount: number; text: string }[]
  /** Dates without a payment. */
  dates: { date: string; text: string }[]
}

/** The benchmark of a strategy, in percent. Its classes are the targets. */
export const POLICIES: Record<Strategy, readonly (readonly [AssetClass, Region, number])[]> = {
  Growth: policy([28, 28, 8, 6], [7, 2], [7, 2], [5, 5], 2),
  Balanced: policy([20, 18, 7, 5], [19, 6], [10, 4], [4, 5], 2),
  Income: policy([12, 8, 3, 2], [25, 8], [20, 8], [4, 7], 3),
  'Capital preservation': policy([8, 5, 2, 0], [40, 8], [16, 5], [6, 4], 6),
}
function policy(equities: number[], government: number[], corporate: number[], [gold, funds]: number[], cash: number): (readonly [AssetClass, Region, number])[] {
  const regions: Region[] = ['Europe', 'North America', 'Asia Pacific', 'Emerging markets']
  return ([
    ...equities.map((w, i) => ['Equities', regions[i], w] as const),
    ...government.map((w, i) => ['Government bonds', regions[i], w] as const),
    ...corporate.map((w, i) => ['Corporate bonds', regions[i], w] as const),
    ['Real assets', 'Global', gold], ['Real assets', 'Europe', funds], ['Cash', 'Europe', cash],
  ] as const).filter(([, , w]) => w > 0)
}
export const targetsOf = (strategy: Strategy): Targets =>
  Object.fromEntries(CLASSES.map((name) => [name, POLICIES[strategy].filter(([c]) => c === name).reduce((sum, [, , w]) => sum + w, 0) / 100])) as Targets

export const LIMITS: Record<Strategy, Limits> = {
  Growth: { equities: 0.8, position: 0.1, tracking: 0.035, loss: 0.014, cash: 0.01 },
  Balanced: { equities: 0.55, position: 0.1, tracking: 0.025, loss: 0.01, cash: 0.01 },
  Income: { equities: 0.3, position: 0.14, tracking: 0.02, loss: 0.0065, cash: 0.015 },
  'Capital preservation': { equities: 0.2, position: 0.17, tracking: 0.015, loss: 0.005, cash: 0.03 },
}

const mandate = (id: string, name: string, strategy: Strategy, since: number, value: number, tilt: Mandate['tilt'], without: string[], flows: [string, number, string][], dates: [string, string][]): Mandate =>
  ({ id, name, strategy, since, value: value * 1e6, tilt, without, flows: flows.map(([date, amount, text]) => ({ date, amount: amount * 1e6, text })), dates: dates.map(([date, text]) => ({ date, text })) })

export const MANDATES: readonly Mandate[] = [
  mandate('alder', 'Alderbrook Foundation', 'Balanced', 2014, 248.6, { Equities: 4.6, 'Government bonds': -3.1, 'Corporate bonds': -2.4, 'Real assets': 0.9 }, ['NRVK', 'CRLB', 'NR30'],
    [['2024-10-15', 12, 'Donation'], ['2025-06-16', -4.5, 'Grants'], ['2026-06-15', -5.2, 'Grants'], ['2027-02-16', -3, 'Grants'], ['2027-06-15', -5.5, 'Grants']],
    [['2027-01-14', 'Meeting of the investment committee'], ['2027-04-22', 'Report for the board']]),
  mandate('north', 'Northmere Pension Fund', 'Income', 2009, 812.4, { Equities: 1.2, 'Government bonds': -0.8, 'Real assets': -0.6, Cash: 0.2 }, ['MRCX'],
    [['2025-03-31', -9, 'Pensions'], ['2026-03-31', -9.5, 'Pensions'], ['2027-03-31', -9.8, 'Pensions'], ['2027-09-30', -9.8, 'Pensions']],
    [['2027-02-03', 'Meeting of the trustees']]),
  mandate('quill', 'Quillon Family Office', 'Growth', 2018, 94.2, { Equities: 6.4, 'Government bonds': -4.2, 'Real assets': -1.9, Cash: -0.3 }, ['US31', 'TB27'],
    [['2025-01-20', 6, 'Payment in'], ['2026-04-14', 4, 'Payment in'], ['2027-04-14', 4, 'Payment in']],
    [['2027-01-20', 'Annual meeting']]),
  mandate('mere', 'Mereham Life Reserve', 'Capital preservation', 2012, 436.9, { Equities: -1.1, 'Government bonds': 2.4, 'Corporate bonds': -1.6, Cash: 0.3 }, ['KSTR', 'CRLB', 'MRCX'],
    [['2025-09-30', 15, 'Premiums'], ['2026-09-30', 16, 'Premiums'], ['2027-09-30', 16, 'Premiums']],
    [['2027-01-29', 'Report for the regulator']]),
  mandate('sorrel', 'Sorrelton University Endowment', 'Growth', 2016, 163.8, { Equities: -2.3, 'Corporate bonds': 1.1, 'Real assets': 1.4, Cash: -0.2 }, ['NRVK', 'NR30'],
    [['2024-09-02', -3.2, 'Scholarships'], ['2025-09-01', -3.4, 'Scholarships'], ['2026-09-01', -3.6, 'Scholarships'], ['2027-09-01', -3.8, 'Scholarships']],
    [['2027-03-11', 'Meeting of the finance committee']]),
  mandate('tern', 'Ternholm Municipal Fund', 'Income', 2020, 71.5, { Equities: -0.7, 'Government bonds': 0.9, 'Corporate bonds': 0.6, 'Real assets': -0.9, Cash: 0.1 }, ['CRLB', 'KSTR', 'CD32'],
    [['2026-02-10', 8, 'Payment in'], ['2027-05-11', -6, 'Bridge repairs']],
    [['2027-02-25', 'Report for the council']]),
]

/** So many percent of the portfolio in every instrument. Whole segments follow the policy and the tilt
 * of the class, and are shared out unevenly among what is in them. */
export function weightsOf(m: Mandate, seed: number): Map<string, number> {
  const next = random(500 + seed)
  const policy = POLICIES[m.strategy]
  const classes = targetsOf(m.strategy)
  const weights = new Map<string, number>()
  for (const [name, region, percent] of policy) {
    const own = INSTRUMENTS.filter((x) => x.class === name && x.region === region && !m.without.includes(x.id))
    const shares = own.map(() => 0.6 + next())
    const all = shares.reduce((sum, s) => sum + s, 0)
    // With nothing to hold in a region, the rest of the class takes its part, see below.
    own.forEach((x, i) => weights.set(x.id, (percent * shares[i]) / all))
  }
  for (const name of CLASSES) {
    const own = INSTRUMENTS.filter((x) => x.class === name && weights.has(x.id))
    const now = own.reduce((sum, x) => sum + weights.get(x.id)!, 0)
    for (const x of own) weights.set(x.id, (weights.get(x.id)! * (classes[name] * 100 + (m.tilt[name] ?? 0))) / now)
  }
  return weights
}
