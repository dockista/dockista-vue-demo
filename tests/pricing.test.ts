import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RATE, chanceAbove, normal, price } from '../src/options/pricing.ts'

const near = (actual: number, expected: number, tolerance: number, message?: string) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message ?? ''} ${actual} is not ${expected}`)
const cases = [80, 100, 125].flatMap((strike) => [5, 90, 400].flatMap((days) => [0.12, 0.45].map((vol) => ({ strike, days, vol }))))

test('the normal distribution matches known values, also far out', () => {
  near(normal(0), 0.5, 1e-15)
  near(normal(1), 0.8413447460685429, 1e-14)
  near(normal(-3), 0.0013498980316301, 1e-14)
  near(normal(-8) / 6.22096057427178e-16, 1, 1e-10)
  near(normal(5.999999), normal(6.000001), 1e-12)
})

test('a known price: spot 100, strike 100, one year, 20 %, rate 5 %', () => {
  near(price('call', 100, 100, 365, 0.2, 0.05).price, 10.450583572185565, 1e-9)
  near(price('put', 100, 100, 365, 0.2, 0.05).price, 5.573526022256971, 1e-9)
})

test('put-call parity', () => {
  for (const { strike, days, vol } of cases) {
    const difference = price('call', 100, strike, days, vol).price - price('put', 100, strike, days, vol).price
    near(difference, 100 - strike * Math.exp((-RATE * days) / 365), 1e-9, `${strike} ${days} ${vol}`)
  }
})

test('the greeks are the slopes of the price', () => {
  for (const kind of ['call', 'put'] as const) {
    for (const { strike, days, vol } of cases) {
      const at = (spot = 100, d = days, v = vol, r = RATE) => price(kind, spot, strike, d, v, r)
      const slope = (f: (h: number) => number, h: number) => (f(h) - f(-h)) / (2 * h)
      const greeks = at()
      const where = `${kind} ${strike} ${days} ${vol}`
      near(greeks.delta, slope((h) => at(100 + h).price, 1e-3), 1e-6, `delta ${where}`)
      near(greeks.gamma, slope((h) => at(100 + h).delta, 1e-3), 1e-6, `gamma ${where}`)
      near(greeks.vega, slope((h) => at(100, days, vol + h).price, 1e-5) / 100, 1e-6, `vega ${where}`)
      near(greeks.theta, -slope((h) => at(100, days + h).price, 1e-3), 1e-6, `theta ${where}`)
      near(greeks.rho, slope((h) => at(100, days, vol, RATE + h).price, 1e-6) / 100, 1e-5, `rho ${where}`)
    }
  }
})

test('at expiry only the intrinsic value is left', () => {
  assert.equal(price('call', 110, 100, 0, 0.2).price, 10)
  assert.equal(price('put', 110, 100, 0, 0.2).price, 0)
  near(price('call', 110, 100, 1e-6, 0.2).price, 10, 1e-6)
})

test('the chance to end above a price falls with the price', () => {
  assert.equal(chanceAbove(0, 100, 30, 0.2), 1)
  assert.ok(chanceAbove(90, 100, 30, 0.2) > chanceAbove(110, 100, 30, 0.2))
})
