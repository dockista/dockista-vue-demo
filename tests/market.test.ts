import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOVES, SHIFTS, createMarket, expiriesFrom, volatility } from '../src/options/market.ts'

const today = new Date('2027-03-10')

test('expiries are Fridays, at least five days away, whatever day it is', () => {
  for (let i = 0; i < 7; i++) {
    const day = new Date(today.getTime() + i * 86_400_000)
    const expiries = expiriesFrom(day)
    assert.ok(expiries[0].days >= 5 && expiries[0].days < 12)
    for (const { days } of expiries) assert.equal(new Date(day.getTime() + days * 86_400_000).getUTCDay(), 5)
  }
  // 25 December 2026 and 1 January 2027 are Fridays.
  assert.deepEqual(expiriesFrom(new Date('2026-12-14')).slice(0, 3).map((e) => e.label), ['24 Dec', '31 Dec', '22 Jan'])
})

test('the bid is below the ask, and low strikes of an index cost more volatility', () => {
  const market = createMarket(today)
  for (const u of market.underlyings()) {
    market.expiries.forEach((_, expiry) => {
      for (const { call, put } of market.chain(u.symbol, expiry)) {
        assert.ok(call.bid < call.ask && put.bid < put.ask && call.bid >= 0)
        assert.ok(call.vol > 0.05 && call.vol < 1.5)
      }
    })
  }
  const index = market.get('MER')
  assert.ok(volatility(index, index.last * 0.9, 30) > volatility(index, index.last, 30))
})

test('a click on the same contract adds to the leg, and the opposite takes it out', () => {
  const market = createMarket(today)
  market.clearLegs()
  const leg = { kind: 'call', strike: 5300, expiry: 1, quantity: 1 } as const
  market.addLeg(leg)
  market.addLeg(leg)
  assert.deepEqual(market.legs().map((l) => l.quantity), [2])
  market.addLeg({ ...leg, quantity: -2 })
  assert.equal(market.legs().length, 0)
})

test('traded legs change the limits exactly as shown before', () => {
  const market = createMarket(today)
  const before = market.limits()
  assert.notEqual(before[0].used, before[0].after)
  assert.equal(market.trade(), 4)
  market.limits().forEach((limit, i) => assert.ok(Math.abs(limit.used - before[i].after) < 1, limit.name))
  assert.equal(market.legs().length, 0)
})

test('the scenario table is zero where nothing moves and matches a single scenario', () => {
  const market = createMarket(today)
  const table = market.grid(market.book(), 0)
  assert.equal(table[SHIFTS.indexOf(0)][MOVES.indexOf(0)], 0)
  assert.equal(table[1][2], market.change(market.book(), { move: MOVES[2], vol: SHIFTS[1], days: 0 }))
})

test('volume and open interest do not change with the price', () => {
  const market = createMarket(today)
  const traded = () => market.chain('MER', 2).map(({ call, put }) => [call.volume, call.interest, put.volume, put.interest])
  const before = traded()
  for (let i = 0; i < 20; i++) market.step()
  assert.deepEqual(traded(), before)
})

test('every underlying has a strategy of its own', () => {
  const market = createMarket(today)
  market.select({ symbol: 'KVST' })
  assert.equal(market.legs().length, 0)
  market.build('Straddle')
  market.select({ symbol: 'MER' })
  assert.equal(market.legs().length, 4)
})
