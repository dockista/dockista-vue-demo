// A simulated options market with a book: prices, volatilities, positions and limits. No network, and
// plain objects, so every window can read it.
import { price } from './pricing.ts'
import type { Kind } from './pricing.ts'
import { PRESETS, SIZE, priced } from './strategy.ts'
import type { Choice, Contract, Shock } from './strategy.ts'

export interface Underlying {
  symbol: string
  name: string
  isIndex: boolean
  /** Between two strikes. */
  step: number
  last: number
  open: number
  /** The latest prices, oldest first. */
  trail: number[]
  /** Volatility of the next days and of the far end, as shares. */
  near: number
  far: number
  /** `near` at yesterday's close. */
  nearBefore: number
  /** How much more the low strikes cost, and how much both wings do. */
  skew: number
  wings: number
  /** Of the last 30 days. */
  realised: number
  /** Where the implied volatility stands between the low and the high of the year, 0 to 1. */
  rank: number
  /** Days until results are published. Every expiry behind them has that jump in its price. */
  results?: number
}

export interface Expiry { label: string; days: number }
export interface Quote { bid: number; ask: number; vol: number; delta: number; gamma: number; vega: number; theta: number; volume: number; interest: number }
export interface Row { strike: number; call: Quote; put: Quote }
export interface Leg extends Choice { id: number }
export interface Position { id: number; symbol: string; kind: Contract['kind']; strike: number; expiry: number; quantity: number; paid: number; open: number }

export const GREEKS = ['delta', 'gamma', 'vega', 'theta', 'rho'] as const
/** In dollars: delta as the value of the shares, gamma as its change with a move of 1 %, vega and rho
 * per point, theta per day. */
export type Risk = Record<(typeof GREEKS)[number], number>

export interface Limit {
  name: string
  note: string
  used: number
  /** With the legs of the strategy. */
  after: number
  limit: number
}

type Seed = [symbol: string, name: string, last: number, step: number, near: number, far: number, skew: number, wings: number, realised: number, rank: number, results?: number]
const SEEDS: Seed[] = [
  ['MER', 'Meridian 50', 5312.4, 25, 0.148, 0.182, -0.24, 0.16, 0.131, 0.34],
  ['NHX', 'Nordhaven 100', 18420, 100, 0.184, 0.214, -0.22, 0.16, 0.172, 0.41],
  ['KVST', 'Kvist Semiconductor', 412.6, 5, 0.512, 0.416, -0.09, 0.22, 0.438, 0.78, 20],
  ['TSSL', 'Tessel Motors', 196.8, 2.5, 0.566, 0.498, -0.05, 0.24, 0.521, 0.63],
  ['VNTR', 'Vantor Cloud', 338.9, 5, 0.342, 0.358, -0.12, 0.2, 0.301, 0.47, 10],
  ['ALDN', 'Aldane Energy', 84.3, 1, 0.286, 0.304, -0.14, 0.18, 0.262, 0.29],
  ['ORRN', 'Orrin Pharma', 228.1, 2.5, 0.392, 0.297, 0.04, 0.26, 0.244, 0.86, 41],
  ['HLBD', 'Halberd Bank', 63.4, 1, 0.241, 0.268, -0.18, 0.17, 0.219, 0.22],
]

type BookSeed = [symbol: string, kind: Contract['kind'], away: number, expiry: number, quantity: number]
/** `away` counts strikes from the one nearest to the price. */
const BOOK: BookSeed[] = [
  ['MER', 'put', -8, 5, 90], ['MER', 'put', -14, 3, -70], ['MER', 'call', 6, 2, -40], ['MER', 'shares', 0, 0, 38],
  ['NHX', 'call', 2, 4, 22], ['NHX', 'put', -5, 2, -9], ['NHX', 'shares', 0, 0, -13],
  ['KVST', 'call', 0, 2, -420], ['KVST', 'put', 0, 2, -420], ['KVST', 'call', 6, 3, 760], ['KVST', 'shares', 0, 0, -210],
  ['TSSL', 'put', -4, 3, 900], ['TSSL', 'shares', 0, 0, 480],
  ['VNTR', 'call', 3, 1, -680], ['VNTR', 'call', 6, 3, 520],
  ['ALDN', 'call', 2, 5, 2600], ['ALDN', 'shares', 0, 0, -620],
  ['ORRN', 'put', -3, 3, -540], ['HLBD', 'put', -2, 4, 3100],
]

const TRAIL = 60
/** What results usually move a price by. */
const JUMP = 0.055
const STRIKES = 17
export const MOVES = [-0.15, -0.1, -0.05, -0.02, 0, 0.02, 0.05, 0.1, 0.15] as const
export const SHIFTS = [0.1, 0.05, 0.02, 0, -0.02, -0.05] as const
const NONE: Risk = { delta: 0, gamma: 0, vega: 0, theta: 0, rho: 0 }

/** Repeatable random numbers, so that the first picture is the same after every reload. */
function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fridays, or the Thursday before a holiday: the first one at least five days away, and further ones up to a year. */
export function expiriesFrom(today: Date): Expiry[] {
  const first = 5 + ((12 - ((today.getUTCDay() + 5) % 7)) % 7)
  return [0, 7, 28, 56, 119, 210, 329].map((later) => {
    const friday = new Date(today.getTime() + (first + later) * 86_400_000)
    const isHoliday = /-(12-25|01-01)T/.test(friday.toISOString())
    const days = first + later - (isHoliday ? 1 : 0)
    const date = new Date(today.getTime() + days * 86_400_000)
    return { days, label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) }
  })
}

/** The implied volatility of a strike: the level of the term, more for low strikes, more for both wings. */
export function volatility(u: Underlying, strike: number, days: number, yesterday = false): number {
  const years = Math.max(days, 1) / 365
  const near = yesterday ? u.nearBefore : u.near
  const calm = u.far + (near - u.far) * Math.exp(-years * 4)
  const level = days >= (u.results ?? Infinity) ? Math.sqrt(calm ** 2 + JUMP ** 2 / years) : calm
  const x = Math.log(strike / (yesterday ? u.open : u.last)) / Math.sqrt(years + 0.02) / (level * 3)
  return level * (1 + u.skew * Math.tanh(x) + u.wings * (Math.sqrt(1 + x * x) - 1))
}

export type Market = ReturnType<typeof createMarket>

export function createMarket(today = new Date(), seed = 5) {
  const rnd = random(seed)
  const gauss = (): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())
  const listeners = new Set<() => void>()
  const expiries = expiriesFrom(today)
  let nextId = 1
  let symbol = 'MER'
  let expiry = 2
  let strike = 0
  let shock: Shock = { move: -0.05, vol: 0.05, days: 0 }

  const underlyings: Underlying[] = SEEDS.map(([symbol, name, start, step, near, far, skew, wings, realised, rank, results]) => {
    const trail: number[] = []
    let last = start * (1 + gauss() * near * 0.02)
    for (let i = 0; i < TRAIL; i++) trail.push((last *= 1 + gauss() * near * 0.0035))
    const [open] = trail
    return { symbol, name, isIndex: start > 1000, step, last, open, trail, near, far, nearBefore: near * (1 + gauss() * 0.05), skew, wings, realised, rank, results }
  })
  const bySymbol = new Map(underlyings.map((u) => [u.symbol, u]))
  const get = (symbol: string): Underlying => bySymbol.get(symbol) ?? underlyings[0]

  const centre = (u: Underlying): number => Math.round(u.last / u.step) * u.step
  /** Around the open and not the price, so that the rows do not jump. */
  const strikesOf = (u: Underlying): number[] =>
    Array.from({ length: 2 * STRIKES + 1 }, (_, i) => (Math.round(u.open / u.step) + i - STRIKES) * u.step)

  function quote(u: Underlying, kind: Kind, strike: number, expiry: number): Quote {
    const { days } = expiries[expiry]
    const vol = volatility(u, strike, days)
    const { price: middle, ...greeks } = price(kind, u.last, strike, days, vol)
    const tick = u.isIndex ? 0.1 : 0.01
    const half = Math.max(tick, middle * 0.006)
    const round = (value: number): number => Math.round(Math.max(0, value) / tick) * tick
    // Most is traded close to the price, and a little further out than in. Read at the open: what has been
    // traded does not become less when the price moves.
    const reach = Math.abs(price(kind, u.open, strike, days, volatility(u, strike, days, true)).delta)
    const chance = random(strike * 100 + expiry * 7919 + (kind === 'call' ? 1 : 2) + u.symbol.charCodeAt(0))
    const activity = Math.exp(-(((reach - 0.36) / 0.22) ** 2)) / Math.sqrt(1 + expiry)
    return {
      ...greeks, vol, bid: round(middle - half), ask: round(middle + half),
      volume: Math.round((0.35 + chance()) * activity * 9200 + chance() * 90), interest: Math.round((0.5 + chance()) * (activity + 0.12) * 31000),
    }
  }

  /** As a contract with everything needed to price it. */
  const contract = (symbol: string, { kind, strike, expiry, quantity }: Pick<Position, 'kind' | 'strike' | 'expiry' | 'quantity'>, paid = 0): Contract => {
    const { days } = expiries[expiry]
    return { kind, strike, quantity, paid, days, vol: kind === 'shares' ? 0 : volatility(get(symbol), strike, days) }
  }

  const drafts = new Map<string, Leg[]>()
  function build(symbol: string, name: string): void {
    const u = get(symbol)
    const width = (u.isIndex ? 5 : 4) * u.step
    drafts.set(symbol, PRESETS[name](centre(u), width, expiry, Math.min(expiry + 2, expiries.length - 1)).map((leg) => ({ ...leg, id: nextId++ })))
  }
  const legsOf = (symbol: string): readonly Leg[] => drafts.get(symbol) ?? []
  /** The legs at the prices they can be traded at now: the ask to buy, the bid to sell. */
  const strategy = (): Contract[] => legsOf(symbol).map((leg) => {
    const { ask, bid } = quote(get(symbol), leg.kind, leg.strike, leg.expiry)
    return contract(symbol, leg, leg.quantity > 0 ? ask : bid)
  })

  let positions: Position[] = BOOK.map(([symbol, kind, away, expiry, quantity]) => {
    const u = get(symbol)
    const strike = kind === 'shares' ? 0 : centre(u) + away * u.step
    const now = priced(contract(symbol, { kind, strike, expiry, quantity }), u.last).price
    const open = priced(contract(symbol, { kind, strike, expiry, quantity }), u.open).price * (kind === 'shares' ? 1 : 1 + gauss() * 0.02)
    return { id: nextId++, symbol, kind, strike, expiry, quantity, paid: now * (1 + gauss() * (kind === 'shares' ? 0.01 : 0.09)), open }
  })

  /** Since the last close, or since it was traded today. */
  const profitToday = (p: Position): number => SIZE * p.quantity * (priced(contract(p.symbol, p), get(p.symbol).last).price - p.open)

  function riskOf(list: readonly { symbol: string; contract: Contract }[], at?: Shock): Risk {
    const sum = { ...NONE }
    for (const { symbol, contract } of list) {
      const spot = get(symbol).last * (1 + (at?.move ?? 0))
      const greeks = priced(contract, get(symbol).last, at)
      const size = SIZE * contract.quantity
      sum.delta += size * greeks.delta * spot
      sum.gamma += size * greeks.gamma * spot * spot * 0.01
      sum.vega += size * greeks.vega
      sum.theta += size * greeks.theta
      sum.rho += size * greeks.rho
    }
    return sum
  }
  const book = () => positions.map((p) => ({ symbol: p.symbol, contract: contract(p.symbol, p, p.paid) }))
  const draft = () => strategy().map((contract) => ({ symbol, contract }))
  /** What changes in a scenario, compared with now. */
  const change = (list: ReturnType<typeof book>, at: Shock): number =>
    list.reduce((sum, { symbol, contract }) => {
      const { last } = get(symbol)
      return sum + SIZE * contract.quantity * (priced(contract, last, at).price - priced(contract, last).price)
    }, 0)
  const grid = (list: ReturnType<typeof book>, days: number): number[][] =>
    SHIFTS.map((vol) => MOVES.map((move) => change(list, { move, vol, days })))

  function limits(): Limit[] {
    const now = book()
    const after = [...now, ...draft()]
    const limit = (name: string, note: string, limit: number, use: (list: typeof now) => number): Limit =>
      ({ name, note, limit, used: use(now), after: use(after) })
    const of = (greek: keyof Risk) => (list: typeof now): number => Math.abs(riskOf(list)[greek])
    return [
      limit('Worst scenario', 'Largest loss in the scenario table', 4.6e6, (list) => Math.max(0, -Math.min(...grid(list, 0).flat()))),
      limit('Net delta', 'Equivalent value in the underlyings', 25e6, of('delta')),
      limit('Gamma', 'Change of delta with a move of 1 %', 2.5e6, of('gamma')),
      limit('Vega', 'Per point of volatility', 500e3, of('vega')),
      limit('Short-dated gamma', 'Contracts with less than 21 days left', 1.2e6, (list) => of('gamma')(list.filter((p) => p.contract.days < 21))),
      limit('Largest single name', 'Delta in one company', 10e6, (list) =>
        Math.max(...underlyings.filter((u) => !u.isIndex).map((u) => of('delta')(list.filter((p) => p.symbol === u.symbol))))),
    ]
  }

  function notify(): void {
    for (const listener of [...listeners]) listener()
  }

  function step(): void {
    for (const u of underlyings) {
      if (rnd() < 0.35) continue
      const move = gauss() * u.near * 0.0009
      u.last *= 1 + move
      // Volatility rises when prices fall.
      u.near = Math.min(u.nearBefore * 1.3, Math.max(u.nearBefore * 0.75, u.near * (1 - move * 3 + gauss() * 0.0012)))
      u.trail = [...u.trail.slice(1), u.last]
    }
    notify()
  }

  strike = centre(get(symbol))
  build(symbol, 'Iron condor')

  return {
    expiries, get, quote, limits, strikes: strikesOf,
    underlyings: (): readonly Underlying[] => underlyings,
    chain: (symbol: string, expiry: number): Row[] => {
      const u = get(symbol)
      return strikesOf(u).map((strike) => ({ strike, call: quote(u, 'call', strike, expiry), put: quote(u, 'put', strike, expiry) }))
    },

    selected: (): { symbol: string; expiry: number; strike: number } => ({ symbol, expiry, strike }),
    select(next: { symbol?: string; expiry?: number; strike?: number }): void {
      if (next.symbol && next.symbol !== symbol && bySymbol.has(next.symbol)) {
        symbol = next.symbol
        strike = centre(get(symbol))
      }
      if (next.expiry !== undefined && expiries[next.expiry]) expiry = next.expiry
      if (next.strike) strike = next.strike
      notify()
    },
    shock: (): Shock => shock,
    setShock(next: Shock): void {
      shock = next
      notify()
    },

    legs: () => legsOf(symbol),
    strategy, draft,
    build(name: string): void {
      build(symbol, name)
      notify()
    },
    /** Adds a leg, or more of it if it is there already. A quantity of zero takes it out. */
    addLeg(leg: Choice): void {
      const legs = legsOf(symbol)
      const same = legs.find((l) => l.kind === leg.kind && l.strike === leg.strike && l.expiry === leg.expiry)
      const next = same ? legs.map((l) => (l === same ? { ...l, quantity: l.quantity + leg.quantity } : l)) : [...legs, { ...leg, id: nextId++ }]
      drafts.set(symbol, next.filter((l) => l.quantity !== 0))
      notify()
    },
    changeLeg(id: number, change: Partial<Choice>): void {
      drafts.set(symbol, legsOf(symbol).map((l) => (l.id === id ? { ...l, ...change } : l)))
      notify()
    },
    removeLeg(id: number): void {
      drafts.set(symbol, legsOf(symbol).filter((l) => l.id !== id))
      notify()
    },
    clearLegs(): void {
      drafts.delete(symbol)
      notify()
    },
    /** Trades the legs: they become positions. */
    trade(): number {
      const contracts = strategy()
      const added = legsOf(symbol).map((leg, i) => ({ ...leg, id: nextId++, symbol, paid: contracts[i].paid, open: contracts[i].paid }))
      positions = [...positions, ...added]
      drafts.delete(symbol)
      notify()
      return added.length
    },

    positions: (): readonly Position[] => positions,
    book, riskOf, change, grid, profitToday,

    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    step,
    /** Lets the prices move until the page is closed. */
    start(): void { setInterval(step, 800) },
  }
}
