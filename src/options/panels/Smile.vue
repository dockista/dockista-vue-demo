<script setup lang="ts">
import { computed } from 'vue'
import Canvas from '../../shell/Canvas.vue'
import type { Picture } from '../../shell/Canvas.vue'
import { num, signed } from '../../shell/format'
import { ticks } from '../axis'
import { live, selected as at, strikeText, underlying } from '../desk'
import Marker from '../Marker.vue'
import { volatility } from '../market'

const AXIS = 40
const FOOT = 24

const strikes = computed(() => live.value.strikes(underlying.value))
const days = computed(() => live.value.expiries[at.value.expiry].days)
const strike = computed({ get: () => at.value.strike, set: (strike) => live.value.select({ strike }) })
const now = computed(() => volatility(underlying.value, strike.value, days.value) * 100)
const before = computed(() => volatility(underlying.value, strike.value, days.value, true) * 100)
const words = computed(() => `Strike ${strikeText(underlying.value, strike.value)}: ${num(now.value, 1)} percent, yesterday ${num(before.value, 1)}`)

function draw({ ctx, width, height, color }: Picture) {
  const u = underlying.value
  const [right, bottom] = [width - AXIS, height - FOOT]
  const [min, max] = [strikes.value[0], strikes.value.at(-1)!]
  const curve = (days: number, yesterday = false) => strikes.value.map((s) => [s, volatility(u, s, days, yesterday) * 100] as const)
  const others = live.value.expiries.filter((e) => e.days !== days.value).map((e) => curve(e.days))
  const all = [...others.flat(), ...curve(days.value)].map(([, v]) => v)
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const pad = (high - low) * 0.1
  const x = (s: number) => ((s - min) / (max - min)) * right
  const y = (v: number) => 4 + ((high + pad - v) / (high - low + 2 * pad)) * (bottom - 4)

  ctx.textBaseline = 'middle'
  for (const v of ticks(low - pad, high + pad, bottom / 44)) {
    const at = Math.round(y(v)) + 0.5
    ctx.strokeStyle = color('line-soft')
    ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
    ctx.fillStyle = color('text-3')
    ctx.fillText(num(v, v % 1 ? 1 : 0), right + 8, at)
  }
  ctx.textAlign = 'center'
  for (const s of ticks(min, max, right / 80)) if (x(s) > 20 && x(s) < right - 16) ctx.fillText(num(s, s % 1 ? 1 : 0), x(s), height - FOOT / 2 + 1)

  const line = (points: readonly (readonly [number, number])[], name: string, size: number, dash: number[] = []) => {
    ctx.beginPath()
    for (const [s, v] of points) ctx.lineTo(x(s), y(v))
    ctx.setLineDash(dash)
    ctx.strokeStyle = color(name)
    ctx.lineWidth = size
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const other of others) line(other, 'line-strong', 1)
  line(curve(days.value, true), 'text-3', 1.5, [3, 4])
  line(curve(days.value), 'accent', 2.25)

  const spot = Math.round(x(u.last)) + 0.5
  ctx.setLineDash([2, 4])
  ctx.strokeStyle = color('text-3')
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(spot, 0); ctx.lineTo(spot, bottom); ctx.stroke()
  ctx.setLineDash([])
  // The strikes of the strategy: filled if bought, open if sold.
  for (const leg of live.value.legs()) {
    if (leg.expiry !== at.value.expiry) continue
    ctx.beginPath(); ctx.arc(x(leg.strike), y(volatility(u, leg.strike, days.value) * 100), 4, 0, 7)
    ctx.fillStyle = color(leg.quantity > 0 ? 'text' : 'card')
    ctx.strokeStyle = color('text')
    ctx.lineWidth = 1.5
    ctx.fill(); ctx.stroke()
  }
  ctx.beginPath(); ctx.arc(x(strike.value), y(now.value), 5, 0, 7)
  ctx.fillStyle = color('accent')
  ctx.strokeStyle = color('card')
  ctx.lineWidth = 2
  ctx.fill(); ctx.stroke()
}
</script>

<template>
  <div class="panel">
    <dl class="readout">
      <div><dt>{{ underlying.symbol }} strike</dt><dd>{{ strikeText(underlying, strike) }}</dd></div>
      <div><dt><i class="key key--accent" />{{ live.expiries[at.expiry].label }}</dt><dd>{{ num(now, 1) }} %</dd></div>
      <div><dt><i class="key key--dashed" />Yesterday</dt><dd>{{ num(before, 1) }} % <small class="muted">{{ signed(now - before, 1) }}</small></dd></div>
    </dl>
    <div class="fill plot">
      <Canvas :draw="draw" :label="`Implied volatility of ${underlying.symbol} by strike. ${words}`" />
      <Marker v-model="strike" :style="{ right: `${AXIS}px`, bottom: `${FOOT}px` }" :min="strikes[0]" :max="strikes.at(-1)!" :step="underlying.step" label="Strike" :text="words" />
    </div>
  </div>
</template>
