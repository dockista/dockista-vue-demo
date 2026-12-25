import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRESETS, breakEvens, chanceOfProfit, extremes, profit } from '../src/options/strategy.ts'
import type { Contract } from '../src/options/strategy.ts'

const leg = (kind: Contract['kind'], strike: number, quantity: number, paid: number, days = 30): Contract => ({ kind, strike, quantity, paid, days, vol: 0.2 })
const round = (values: number[]) => values.map((v) => Number(v.toFixed(6)))
const ends = (contracts: Contract[]) => {
  const { best, worst } = extremes(contracts)
  return round([best, worst])
}

test('a call spread: one break-even, and an end to profit and loss', () => {
  const spread = [leg('call', 100, 1, 5), leg('call', 110, -1, 2)]
  assert.deepEqual(round(breakEvens(spread)), [103])
  assert.deepEqual(ends(spread), [700, -300])
})

test('a straddle wins without an end above, and a sold one loses without an end', () => {
  const long = [leg('call', 100, 1, 4), leg('put', 100, 1, 3)]
  assert.deepEqual(round(breakEvens(long)), [93, 107])
  assert.deepEqual(ends(long), [Infinity, -700])
  assert.equal(extremes(long.map((l) => ({ ...l, quantity: -1 }))).worst, -Infinity)
})

test('an iron condor wins between its two break-evens', () => {
  const condor = [leg('put', 80, 1, 0.5), leg('put', 90, -1, 2), leg('call', 110, -1, 2), leg('call', 120, 1, 0.5)]
  assert.deepEqual(round(breakEvens(condor)), [87, 113])
  assert.deepEqual(ends(condor), [300, -700])
  const chance = chanceOfProfit(condor, 100, 0.2)
  assert.ok(chance > 0.9 && chance < 1, String(chance))
  // Who sells what somebody else buys has the other chance.
  assert.ok(Math.abs(chance + chanceOfProfit(condor.map((l) => ({ ...l, quantity: -l.quantity })), 100, 0.2) - 1) < 1e-6)
})

test('a calendar is worth something at the first expiry because the later leg still lives', () => {
  const calendar = [leg('call', 100, -1, 2, 30), leg('call', 100, 1, 3, 90)]
  assert.ok(profit(calendar, 100, { move: 0, vol: 0, days: 30 }) > 0)
  assert.equal(breakEvens(calendar).length, 2)
  assert.ok(Number.isFinite(extremes(calendar).worst))
})

test('no preset leaves a quantity over except the straddle', () => {
  for (const [name, build] of Object.entries(PRESETS)) {
    const calls = build(100, 5, 0, 1).filter((l) => l.kind === 'call').reduce((sum, l) => sum + l.quantity, 0)
    assert.equal(calls, name === 'Straddle' ? 10 : 0, name)
  }
})
