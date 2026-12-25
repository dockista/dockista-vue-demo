<script setup lang="ts">
import { computed } from 'vue'
import Canvas from '../../shell/Canvas.vue'
import type { Picture } from '../../shell/Canvas.vue'
import { num } from '../../shell/format'
import { live, selected as at, underlying } from '../desk'
import { volatility } from '../market'

const terms = computed(() => live.value.expiries.map(({ days }) => {
  const u = underlying.value
  return { now: volatility(u, u.last, days) * 100, before: volatility(u, u.open, days, true) * 100 }
}))
const words = computed(() => live.value.expiries.map((e, i) => `${e.label} ${num(terms.value[i].now, 1)}`).join(', '))

function draw({ ctx, width, height, color }: Picture) {
  const realised = underlying.value.realised * 100
  const all = [...terms.value.flatMap((t) => [t.now, t.before]), realised]
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const y = (v: number) => 30 + ((high - v) / (high - low || 1)) * (height - 46)
  const x = (i: number) => ((i + 0.5) / terms.value.length) * width
  const line = (values: number[], name: string, size: number, dash: number[] = []) => {
    ctx.beginPath()
    values.forEach((v, i) => ctx.lineTo(x(i), y(v)))
    ctx.setLineDash(dash)
    ctx.strokeStyle = color(name)
    ctx.lineWidth = size
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.setLineDash([])
  }
  // The column of the expiry that is shown elsewhere.
  ctx.fillStyle = color('well')
  ctx.beginPath(); ctx.roundRect(x(at.value.expiry) - width / terms.value.length / 2 + 2, 0, width / terms.value.length - 4, height + 8, 7); ctx.fill()
  const level = Math.round(y(realised)) + 0.5
  ctx.strokeStyle = color('text-3')
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(8, level); ctx.lineTo(width - 8, level); ctx.stroke()
  line(terms.value.map((t) => t.before), 'text-3', 1.5, [3, 4])
  line(terms.value.map((t) => t.now), 'accent', 2.25)
  ctx.textAlign = 'center'
  terms.value.forEach(({ now }, i) => {
    ctx.fillStyle = color('accent')
    ctx.strokeStyle = color('card')
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x(i), y(now), 4.5, 0, 7); ctx.fill(); ctx.stroke()
    ctx.fillStyle = color('text')
    // An edge in the colour of the panel keeps the number readable where the line crosses it.
    ctx.lineWidth = 4
    ctx.strokeText(num(now, 1), x(i), y(now) - 12)
    ctx.fillText(num(now, 1), x(i), y(now) - 12)
  })
}
</script>

<template>
  <div class="panel term">
    <p class="legend">
      <strong>{{ underlying.symbol }}</strong><span><i class="key key--accent" />Implied</span><span><i class="key key--dashed" />Yesterday</span><span><i class="key" />Realised {{ num(underlying.realised * 100, 1) }} %</span>
      <span v-if="underlying.results">Results in {{ underlying.results }} days</span>
    </p>
    <div class="fill"><Canvas :draw="draw" :label="`Implied volatility of ${underlying.symbol} at the money by expiry, in percent: ${words}`" /></div>
    <div class="term__expiries" role="group" aria-label="Expiry">
      <button v-for="(e, i) in live.expiries" :key="e.label" type="button" :aria-pressed="i === at.expiry" @click="live.select({ expiry: i })">{{ e.label }}</button>
    </div>
  </div>
</template>
