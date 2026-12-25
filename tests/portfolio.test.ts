import assert from 'node:assert/strict'
import { test } from 'node:test'
import { axis } from '../src/portfolio/axis.ts'
import { attribute, contribution } from '../src/portfolio/data/attribution.ts'
import { createBook } from '../src/portfolio/data/book.ts'
import { CLASSES, LAST, PERIODS, REGIONS, startOf } from '../src/portfolio/data/market.ts'
import { readTargets, rebalance } from '../src/portfolio/data/rebalance.ts'
import type { Targets } from '../src/portfolio/data/rebalance.ts'
import { drawdowns, timeWeighted, trackingError, valueAtRisk } from '../src/portfolio/data/series.ts'

const near = (a: number, b: number, within = 1e-9) => assert.ok(Math.abs(a - b) < within, `${a} is not ${b}`)
const book = createBook()

test('a payment does not change the time weighted return', () => {
  // 10 % up, then 50 paid in, then 10 % up again.
  const index = timeWeighted([100, 160, 176], new Map([[1, 50]]))
  near(index[1], 1.1)
  near(index[2], 1.21)
  assert.deepEqual(timeWeighted([100, 50], new Map([[1, -50]])), [1, 1])
})

test('with payments, the return is the one of the holdings', () => {
  for (const { index, positions, flows, values, mandate } of book.portfolios) {
    assert.ok(flows.size > 0)
    near(values[LAST], mandate.value, 1)
    for (const period of PERIODS) {
      const from = startOf(period)
      near(positions.reduce((sum, p) => sum + contribution(p, positions, from, LAST), 0), index[LAST] / index[from] - 1)
    }
  }
})

test('a drawdown is measured from the highest value before it', () => {
  assert.deepEqual(drawdowns([100, 120, 90, 120, 150, 75]), [0, 0, -0.25, 0, 0, -0.5])
})

test('value at risk is the loss exceeded on one day of twenty', () => {
  const values = [100]
  for (let i = 0; i < 40; i++) values.push(values[i] * (i < 2 ? 0.95 : i === 2 ? 0.98 : 1.01))
  near(valueAtRisk(values), 0.02)
  near(trackingError(values, values), 0)
})

test('the attribution adds up to the difference to the benchmark', () => {
  for (const { positions, benchmarkLines, index, benchmark } of book.portfolios) {
    for (const [by, names] of [['class', CLASSES], ['region', REGIONS]] as const) {
      for (const period of PERIODS) {
        const from = startOf(period)
        const effects = attribute(positions, benchmarkLines, names, by, from, LAST)
        near(effects.reduce((sum, e) => sum + e.total, 0), index[LAST] / index[from] - benchmark[LAST] / benchmark[from])
        near(effects.reduce((sum, e) => sum + e.weight, 0), 1)
      }
    }
  }
})

test('trades and cash add up to zero, less the costs', () => {
  const targets: Targets = { Equities: 0.4, 'Government bonds': 0.3, 'Corporate bonds': 0.15, 'Real assets': 0, Cash: 0.15 }
  for (const { positions, mandate } of book.portfolios) {
    const holdings = positions.map((p) => ({ id: p.id, class: p.class, price: p.instrument.price, lot: p.instrument.lot, units: p.units }))
    const { trades, cashChange, costs, cashAfter, buys, sells, units } = rebalance(holdings, targets, 0)
    near(trades.reduce((sum, t) => sum + t.amount, 0) + cashChange + costs, 0, 1e-4)
    near(sells - buys - costs, cashChange, 1e-4)
    near(cashAfter / mandate.value, 0.15, 0.002)
    for (const p of positions) {
      assert.ok(units.get(p.id)! >= 0, p.id)
      if (p.class === 'Real assets') near(units.get(p.id)!, 0)
    }
    // What is too small is not traded, and then the cash does not move for it either.
    assert.ok(rebalance(holdings, targets, 1e6).trades.every((t) => Math.abs(t.amount) >= 1e6))
    near(rebalance(holdings, targets, 1e12).cashChange, 0)
  }
})

test('targets that do not add up are not used', () => {
  const texts = { Equities: '50.1', 'Government bonds': '25,2', 'Corporate bonds': '14', 'Real assets': '8.7', Cash: '2' }
  const good = readTargets(texts, '25,000')
  near(good.targets!['Government bonds'], 0.252)
  assert.equal(good.smallest, 25000)
  const less = readTargets({ ...texts, Cash: '1' }, '0')
  assert.equal(less.targets, null)
  assert.equal(less.sum, 99)
  assert.deepEqual(less.errors, {})
  assert.deepEqual(Object.keys(readTargets({ ...texts, Cash: 'x' }, '-1').errors), ['Cash', 'smallest'])
})

test('new targets change the limits after the trades, and take back what was sent', () => {
  const desk = createBook()
  const before = desk.limits()
  assert.ok(before[0].after < before[0].used, 'the strategic targets have less equities')
  desk.send()
  assert.ok(desk.sentAt())
  desk.setDraft('alder', null, 0)
  assert.equal(desk.proposal(), null)
  assert.equal(desk.sentAt(), undefined)
  assert.equal(desk.limits()[0].after, desk.limits()[0].used)
})

test('all values of an axis are written with as many digits as they need', () => {
  assert.deepEqual(axis(0, 1, 4), { values: [0, 0.25, 0.5, 0.75, 1], digits: 2 })
  assert.deepEqual(axis(-3, 8, 5), { values: [-2.5, 0, 2.5, 5, 7.5], digits: 1 })
  assert.ok(axis(0, 1, 40).values.length <= 11)
})
