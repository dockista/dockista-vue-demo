<script setup lang="ts">
import { computed } from 'vue'
import Canvas from '../../shell/Canvas.vue'
import type { Picture } from '../../shell/Canvas.vue'
import { usePanelState } from '../../shell/follow'
import { num, percent, short, signed, tone } from '../../shell/format'
import { ticks } from '../axis'
import { live, priceText, underlying } from '../desk'
import Marker from '../Marker.vue'
import { volatility } from '../market'
import { breakEvens, firstExpiry, profit } from '../strategy'

const AXIS = 54
const FOOT = 24

/** The price is kept with its symbol: for another underlying it means nothing. */
const [state, change] = usePanelState<{ price: number | null; symbol: string; days: number; vol: number }>({ price: null, symbol: '', days: 0, vol: 0 })
const contracts = computed(() => live.value.strategy())
const expiry = computed(() => firstExpiry(contracts.value))
const days = computed(() => Math.min(state.value.days, expiry.value))
/** One standard deviation until the first expiry, as a share. */
const expected = computed(() => volatility(underlying.value, underlying.value.last, expiry.value) * Math.sqrt(expiry.value / 365))
const range = computed(() => {
  const { last, step } = underlying.value
  const half = Math.max(last * expected.value * 1.9, ...contracts.value.map((c) => Math.abs(c.strike - last) * 1.45))
  return { min: Math.max(step, Math.floor((last - half) / step) * step), max: Math.ceil((last + half) / step) * step }
})
const tick = computed(() => underlying.value.step / 5)
const marker = computed({
  get: () => {
    const { price, symbol } = state.value
    return price !== null && symbol === underlying.value.symbol ? Math.min(range.value.max, Math.max(range.value.min, price)) : underlying.value.last
  },
  set: (price) => change({ price, symbol: underlying.value.symbol }),
})
const now = (spot: number) => profit(contracts.value, spot, { move: 0, vol: state.value.vol / 100, days: days.value })
const later = (spot: number) => profit(contracts.value, spot, { move: 0, vol: state.value.vol / 100, days: expiry.value })
const nowText = computed(() => (days.value === 0 ? 'Today' : `In ${days.value} ${days.value === 1 ? 'day' : 'days'}`))
const words = computed(() => `At ${priceText(underlying.value, marker.value)}: ${nowText.value.toLowerCase()} ${signed(now(marker.value), 0)}, at expiry ${signed(later(marker.value), 0)}`)

function draw({ ctx, width, height, color }: Picture) {
  const { min, max } = range.value
  const { last } = underlying.value
  const [right, bottom] = [width - AXIS, height - FOOT]
  const points = Array.from({ length: 181 }, (_, i) => min + ((max - min) * i) / 180)
  // The corners are at the strikes.
  const atExpiry = [...points, ...contracts.value.map((c) => c.strike)].sort((a, b) => a - b).map((s) => [s, later(s)] as const)
  const today = points.map((s) => [s, now(s)] as const)
  const values = [...atExpiry, ...today].map(([, v]) => v)
  const [low, high] = [Math.min(...values, 0), Math.max(...values, 0)]
  const pad = (high - low) * 0.14 || 1
  const x = (spot: number) => ((spot - min) / (max - min)) * right
  const y = (value: number) => 6 + ((high + pad - value) / (high - low + 2 * pad)) * (bottom - 6)

  // Where the price ends in two of three cases.
  ctx.fillStyle = color('well')
  ctx.globalAlpha = 0.55
  ctx.fillRect(x(last * (1 - expected.value)), 0, x(last * (1 + expected.value)) - x(last * (1 - expected.value)), bottom)
  ctx.globalAlpha = 1
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color('text-3')
  if (right > 500) ctx.fillText(`Expected until ${live.value.expiries.find((e) => e.days === expiry.value)!.label}: ±${num(expected.value * 100, 1)} %`, x(last * (1 - expected.value)) + 8, 14)

  ctx.lineWidth = 1
  for (const value of ticks(low - pad, high + pad, bottom / 42)) {
    const at = Math.round(y(value)) + 0.5
    ctx.strokeStyle = color(value === 0 ? 'text-3' : 'line')
    ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
    ctx.fillStyle = color('text-3')
    ctx.fillText(value === 0 ? '0' : short(value), right + 8, at)
  }
  ctx.textAlign = 'center'
  for (const spot of ticks(min, max, right / 70)) if (x(spot) > 24 && x(spot) < right - 20) ctx.fillText(num(spot, spot % 1 ? 1 : 0), x(spot), height - FOOT / 2 + 1)

  const line = (path: readonly (readonly [number, number])[]) => {
    ctx.beginPath()
    for (const [spot, value] of path) ctx.lineTo(x(spot), y(value))
  }
  for (const [name, top, size] of [['up', 0, y(0)], ['down', y(0), bottom - y(0)]] as const) {
    ctx.save()
    ctx.beginPath(); ctx.rect(0, top, right, size); ctx.clip()
    line(atExpiry)
    ctx.lineTo(right, y(0)); ctx.lineTo(0, y(0))
    ctx.fillStyle = color(name)
    ctx.globalAlpha = 0.16
    ctx.fill()
    line(atExpiry)
    ctx.globalAlpha = 1
    ctx.strokeStyle = color(name)
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.restore()
  }
  line(today)
  ctx.strokeStyle = color('accent')
  ctx.lineWidth = 1.75
  ctx.stroke()

  // A small arrow at every strike: up if bought, down if sold.
  for (const { strike, quantity } of contracts.value) {
    const s = quantity > 0 ? 1 : -1
    ctx.fillStyle = color('text-2')
    ctx.beginPath(); ctx.moveTo(x(strike) - 4, bottom - 6 + 3 * s); ctx.lineTo(x(strike) + 4, bottom - 6 + 3 * s); ctx.lineTo(x(strike), bottom - 6 - 4 * s); ctx.fill()
  }
  for (const level of breakEvens(contracts.value)) {
    if (level < min || level > max) continue
    ctx.fillStyle = color('card')
    ctx.strokeStyle = color('text')
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(x(level), y(0), 3.5, 0, 7); ctx.fill(); ctx.stroke()
    const text = priceText(underlying.value, level)
    const half = ctx.measureText(text).width / 2 + 5
    const at = Math.min(right - half, Math.max(half, x(level)))
    ctx.beginPath(); ctx.roundRect(at - half, y(0) + 8, half * 2, 17, 5)
    ctx.fillStyle = color('thumb')
    ctx.strokeStyle = color('line-strong')
    ctx.lineWidth = 1
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = color('text')
    ctx.fillText(text, at, y(0) + 17)
  }
  if (state.value.price !== null) {
    const spot = Math.round(x(last)) + 0.5
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = color('text-2')
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(spot, 0); ctx.lineTo(spot, bottom); ctx.stroke()
    ctx.setLineDash([])
  }
  for (const [value, name] of [[now(marker.value), 'accent'], [later(marker.value), later(marker.value) < 0 ? 'down' : 'up']] as const) {
    ctx.fillStyle = color(name)
    ctx.strokeStyle = color('card')
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x(marker.value), y(value), 5, 0, 7); ctx.fill(); ctx.stroke()
  }
}
</script>

<template>
  <div v-if="contracts.length === 0" class="empty">
    <strong>Nothing to draw yet</strong>
    <span>Add legs on {{ underlying.symbol }} in the strategy or the option chain.</span>
  </div>
  <div v-else class="panel payoff">
    <dl class="readout">
      <div><dt>{{ underlying.symbol }} at</dt><dd>{{ priceText(underlying, marker) }} <small class="muted">{{ percent(marker / underlying.last - 1, 1) }}</small></dd></div>
      <div><dt><i class="key key--accent" />{{ nowText }}</dt><dd :class="tone(now(marker))">{{ signed(now(marker), 0) }}</dd></div>
      <div><dt><i class="key key--both" />At expiry</dt><dd :class="tone(later(marker))">{{ signed(later(marker), 0) }}</dd></div>
      <button v-if="state.price !== null && state.symbol === underlying.symbol" type="button" class="button button--quiet button--small" @click="change({ price: null })">Back to the price</button>
    </dl>
    <div class="fill plot">
      <Canvas :draw="draw" :label="`Profit of the strategy by price of ${underlying.symbol}. ${words}`" />
      <Marker v-model="marker" :style="{ right: `${AXIS}px`, bottom: `${FOOT}px` }" :min="range.min" :max="range.max" :step="tick" label="Price to read the profit at" :text="words" />
    </div>
    <div class="payoff__sliders">
      <label><span>Days ahead</span><input type="range" min="0" :max="expiry" :value="days" @input="change({ days: Number(($event.target as HTMLInputElement).value) })" /><output>{{ days }}</output></label>
      <label><span>Volatility</span><input type="range" min="-10" max="10" :value="state.vol" @input="change({ vol: Number(($event.target as HTMLInputElement).value) })" /><output>{{ signed(state.vol, 0) }} pt</output></label>
    </div>
  </div>
</template>
