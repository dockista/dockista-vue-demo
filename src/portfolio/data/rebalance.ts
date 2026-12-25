// From target weights to trades.
import { CLASSES } from './market.ts'
import type { AssetClass } from './market.ts'

/** Shares of the whole, for example 0.35. */
export type Targets = Record<AssetClass, number>
export interface Holding { id: string; class: AssetClass; price: number; lot: number; units: number }
export interface Trade { id: string; units: number; amount: number; cost: number; before: number; after: number }
export interface Proposal {
  trades: Trade[]
  buys: number
  sells: number
  costs: number
  /** What the cash account loses or gains: the other side of all trades and their costs. */
  cashChange: number
  cashAfter: number
  units: Map<string, number>
}

/** Costs of a trade, as a share of its amount. */
const COSTS: Record<AssetClass, number> = { Equities: 0.0006, 'Government bonds': 0.0002, 'Corporate bonds': 0.0012, 'Real assets': 0.0015, Cash: 0 }

/** The holdings of a class keep their proportions. Everything is rounded to whole lots, and what
 * that leaves over stays in cash. */
export function rebalance(holdings: readonly Holding[], targets: Targets, smallest: number): Proposal {
  const total = holdings.reduce((sum, h) => sum + h.units * h.price, 0)
  const units = new Map(holdings.map((h) => [h.id, h.units]))
  const trades: Trade[] = []
  for (const name of CLASSES) {
    if (name === 'Cash') continue
    const own = holdings.filter((h) => h.class === name)
    const value = own.reduce((sum, h) => sum + h.units * h.price, 0)
    for (const h of own) {
      const wanted = h.units * ((targets[name] * total) / value - 1)
      // Never more than there is: a holding need not be a whole number of lots.
      const change = targets[name] === 0 ? -h.units : Math.max(-h.units, Math.round(wanted / h.lot) * h.lot)
      const amount = change * h.price
      if (change === 0 || Math.abs(amount) < smallest) continue
      units.set(h.id, h.units + change)
      trades.push({ id: h.id, units: change, amount, cost: Math.abs(amount) * COSTS[name], before: (h.units * h.price) / total, after: ((h.units + change) * h.price) / total })
    }
  }
  const sum = (of: (t: Trade) => number) => trades.reduce((all, t) => all + of(t), 0)
  const costs = sum((t) => t.cost)
  const cashChange = -sum((t) => t.amount) - costs
  const cash = holdings.find((h) => h.class === 'Cash')!
  units.set(cash.id, cash.units + cashChange)
  return {
    // What is sold pays for what is bought. The largest come first.
    trades: trades.sort((a, b) => Math.sign(a.amount) - Math.sign(b.amount) || Math.abs(b.amount) - Math.abs(a.amount)),
    buys: sum((t) => Math.max(0, t.amount)), sells: sum((t) => Math.max(0, -t.amount)),
    costs, cashChange, cashAfter: cash.units + cashChange, units,
  }
}

export const LARGEST_TRADE_FLOOR = 10_000_000
export interface Reading { targets: Targets | null; errors: Partial<Record<AssetClass | 'smallest', string>>; sum: number; smallest: number }

/** What somebody has typed. The targets are null as long as they cannot be used. */
export function readTargets(texts: Record<AssetClass, string>, smallestText: string): Reading {
  const errors: Reading['errors'] = {}
  const targets = {} as Targets
  // In hundredths of a percent: 0.1 and 0.2 have to be 0.3.
  let sum = 0
  for (const name of CLASSES) {
    const text = texts[name].trim().replace(',', '.')
    const value = Number(text)
    if (!/^\d+(\.\d{1,2})?$/.test(text) || value > 100) errors[name] = 'Enter a number from 0 to 100.'
    else {
      targets[name] = value / 100
      sum += Math.round(value * 100)
    }
  }
  const smallest = Number(smallestText.trim().replaceAll(',', ''))
  if (!/^[\d,]+$/.test(smallestText.trim()) || smallest > LARGEST_TRADE_FLOOR) errors.smallest = 'Enter an amount from 0 to 10,000,000.'
  return { targets: Object.keys(errors).length === 0 && sum === 10000 ? targets : null, errors, sum: sum / 100, smallest }
}
