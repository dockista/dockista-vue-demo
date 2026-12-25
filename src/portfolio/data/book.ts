// The desk: all mandates with their holdings, what is selected, and the proposal in the making. One
// object for all windows.
import { attribute, contribution, valueAt, valuesOf } from './attribution.ts'
import type { Effect, GroupBy, Line } from './attribution.ts'
import { calendar } from './calendar.ts'
import type { Entry } from './calendar.ts'
import { LIMITS, MANDATES, POLICIES, targetsOf, weightsOf } from './mandates.ts'
import type { Mandate } from './mandates.ts'
import { CLASSES, DAYS, INSTRUMENTS, LAST, PRICES, REGIONS, random, segmentIndex, startOf } from './market.ts'
import type { Instrument, Period } from './market.ts'
import { rebalance } from './rebalance.ts'
import type { Proposal, Targets } from './rebalance.ts'
import { drawdowns, timeWeighted, trackingError, valueAtRisk, volatility } from './series.ts'

export interface Position extends Line { id: string; instrument: Instrument; value: number; weight: number; paid: number }

export const weightOf = (positions: readonly Position[], by: GroupBy, name: string): number => positions.reduce((sum, p) => (p[by] === name ? sum + p.weight : sum), 0)

export interface Portfolio {
  mandate: Mandate
  positions: Position[]
  /** Time weighted, with the start of the first day as 1. */
  index: number[]
  benchmark: number[]
  benchmarkLines: Line[]
  /** In euros, with everything the client has paid in and taken out. */
  values: number[]
  flows: Map<number, number>
  targets: Targets
  calendar: Entry[]
}

export interface Risk { volatility: number; tracking: number; loss: number; drawdown: number }
export interface Limit { name: string; note: string; used: number; after: number; limit: number; isMinimum: boolean }
export interface Group { by: GroupBy; name: string }

/** The last twelve months: long enough to say something, short enough to be about today. */
const YEAR = startOf('1Y')

/** The holdings stay the same over the three years, only their prices move. Payments of the client
 * buy or sell a part of everything. */
function build(mandate: Mandate, n: number): Portfolio {
  const next = random(900 + n)
  const positions = [...weightsOf(mandate, n)].map(([id, percent]): Position => {
    const instrument = INSTRUMENTS.find((x) => x.id === id)!
    const prices = PRICES.get(id)!
    const value = (mandate.value * percent) / 100
    // Bought in the first two years.
    const paid = id === 'CASH' ? instrument.price : prices[Math.floor(next() * LAST * 0.66)]
    return { id, instrument, class: instrument.class, region: instrument.region, prices, units: value / instrument.price, value, weight: percent / 100, paid }
  })
  const benchmarkLines = POLICIES[mandate.strategy].map(([name, region, percent]): Line => ({ class: name, region, units: percent, prices: segmentIndex({ class: name, region }) }))

  const flows = new Map(mandate.flows.filter((f) => f.date <= DAYS[LAST]).map((f) => [DAYS.findIndex((day) => day >= f.date), f.amount]))
  const values = valuesOf(positions, DAYS.length)
  let scale = 1
  for (let day = LAST; day >= 0; day--) {
    const whole = values[day]
    values[day] = whole * scale
    scale -= (flows.get(day) ?? 0) / whole
  }
  const start = valueAt(benchmarkLines, 0)
  return {
    mandate, positions, values, flows, benchmarkLines,
    index: timeWeighted(values, flows),
    benchmark: valuesOf(benchmarkLines, DAYS.length).map((v) => v / start),
    targets: targetsOf(mandate.strategy),
    calendar: calendar(mandate, positions),
  }
}

export function riskOf(index: readonly number[], benchmark: readonly number[]): Risk {
  const [own, other] = [index.slice(YEAR), benchmark.slice(YEAR)]
  return { volatility: volatility(own), tracking: trackingError(own, other), loss: valueAtRisk(own), drawdown: Math.min(...drawdowns(own)) }
}

export function createBook() {
  const portfolios = MANDATES.map(build)
  const listeners = new Set<() => void>()
  let selected = portfolios[0]
  let instrument = 'CDRL'
  let period: Period = 'YTD'
  let group: Group | null = null
  const drafts = new Map<string, { targets: Targets | null; smallest: number }>()
  const sent = new Map<string, number>()

  const changed = () => { for (const listener of [...listeners]) listener() }
  const draft = () => drafts.get(selected.mandate.id) ?? { targets: selected.targets, smallest: 0 }

  // Asked for by several panels, and the same for all of them until the targets change.
  let latest: { targets: Targets; smallest: number; of: Portfolio; proposal: Proposal; after: Risk } | null = null
  function proposal() {
    const { targets, smallest } = draft()
    if (!targets) return null
    if (latest?.targets !== targets || latest.smallest !== smallest || latest.of !== selected) {
      const found = rebalance(selected.positions.map((p) => ({ id: p.id, class: p.class, price: p.instrument.price, lot: p.instrument.lot, units: p.units })), targets, smallest)
      const lines = selected.positions.map((p) => ({ ...p, units: found.units.get(p.id)! }))
      latest = { targets, smallest, of: selected, proposal: found, after: riskOf(valuesOf(lines, DAYS.length), selected.benchmark) }
    }
    return latest
  }

  return {
    portfolios,
    selected: () => selected,
    period: () => period,
    group: () => group,
    instrument: (): Position => selected.positions.find((p) => p.id === instrument) ?? selected.positions[0],
    select(next: { mandate?: string; instrument?: string; period?: Period; group?: Group | null }) {
      if (next.mandate) selected = portfolios.find((p) => p.mandate.id === next.mandate) ?? selected
      if (next.instrument) instrument = next.instrument
      if (next.period) period = next.period
      if (next.group !== undefined) group = next.group
      changed()
    },

    contribution: (p: Position): number => contribution(p, selected.positions, startOf(period), LAST),
    effects: (by: GroupBy): Effect[] => attribute(selected.positions, selected.benchmarkLines, by === 'class' ? CLASSES : REGIONS, by, startOf(period), LAST),

    proposal: () => proposal()?.proposal ?? null,
    /** What the trades would do. The risk is what the new holdings would have had in the last year. */
    outlook() {
      const found = proposal()
      return found && { before: riskOf(selected.index, selected.benchmark), after: found.after, traded: Math.max(found.proposal.buys, found.proposal.sells) / selected.mandate.value }
    },
    /** Null as long as what was typed cannot be used. */
    setDraft(mandate: string, targets: Targets | null, smallest: number) {
      drafts.set(mandate, { targets, smallest })
      // Somebody approves exactly these trades and no others.
      sent.delete(mandate)
      changed()
    },
    send() {
      sent.set(selected.mandate.id, Date.now())
      changed()
    },
    withdraw() {
      sent.delete(selected.mandate.id)
      changed()
    },
    /** When the trades were sent for approval. */
    sentAt: () => sent.get(selected.mandate.id),

    limits(): Limit[] {
      const { positions, mandate, index, benchmark } = selected
      const limits = LIMITS[mandate.strategy]
      const found = proposal()
      const risk = riskOf(index, benchmark)
      const after = found?.after ?? risk
      const weights = positions.map((p) => ({ ...p, after: found ? (found.proposal.units.get(p.id)! * p.instrument.price) / mandate.value : p.weight }))
      const share = (name: string, of: 'weight' | 'after') => weights.filter((w) => w.class === name).reduce((sum, w) => sum + w[of], 0)
      const largest = (of: 'weight' | 'after') => weights.filter((w) => w.class !== 'Cash').reduce((a, b) => (b[of] > a[of] ? b : a))
      return [
        { name: 'Equities', note: 'Share of the portfolio', used: share('Equities', 'weight'), after: share('Equities', 'after'), limit: limits.equities, isMinimum: false },
        { name: 'Largest holding', note: largest('weight').instrument.name, used: largest('weight').weight, after: largest('after').after, limit: limits.position, isMinimum: false },
        { name: 'Tracking error', note: 'A year, against the benchmark', used: risk.tracking, after: after.tracking, limit: limits.tracking, isMinimum: false },
        { name: 'Value at risk', note: 'One day, 95 % of all days', used: risk.loss, after: after.loss, limit: limits.loss, isMinimum: false },
        { name: 'Cash', note: 'To pay fees and clients', used: share('Cash', 'weight'), after: share('Cash', 'after'), limit: limits.cash, isMinimum: true },
      ]
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
export type Book = ReturnType<typeof createBook>
