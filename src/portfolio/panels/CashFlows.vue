<script setup lang="ts">
import { computed } from 'vue'
import Canvas from '../../shell/Canvas.vue'
import type { Picture } from '../../shell/Canvas.vue'
import { usePanelState } from '../../shell/follow'
import { tone } from '../../shell/format'
import Icon from '../../shell/Icon.vue'
import { axis } from '../axis'
import { MONTHS } from '../data/calendar'
import { LIMITS } from '../data/mandates'
import { dateText, euros, live, signedEuros } from '../desk'

const [state, change] = usePanelState<{ month: string | null }>({ month: null })
const at = computed(() => live.value.selected())
const entries = computed(() => at.value.calendar.filter((e) => !state.value.month || e.date.startsWith(state.value.month)))
const monthText = (month: string, length: 'short' | 'long' | 'narrow') => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: length, ...(length === 'long' ? { year: 'numeric' } : {}), timeZone: 'UTC' })
const months = computed(() => {
  let cash = at.value.positions.find((p) => p.class === 'Cash')!.value
  return MONTHS.map((month) => {
    const amounts = at.value.calendar.filter((e) => e.date.startsWith(month)).map((e) => e.amount)
    const into = amounts.reduce((sum, a) => sum + Math.max(0, a), 0)
    const out = amounts.reduce((sum, a) => sum + Math.min(0, a), 0)
    return { month, into, out, cash: (cash += into + out) }
  })
})
const least = computed(() => LIMITS[at.value.mandate.strategy].cash * at.value.mandate.value)
const short = computed(() => months.value.find((m) => m.cash < least.value))

function draw({ ctx, width: whole, height, color }: Picture) {
  // The months below the chart leave the same room, see portfolio.css.
  const width = whole < 300 ? whole : whole - 48
  const all = months.value.flatMap((m) => [m.into, m.out, m.cash])
  const [low, high] = [Math.min(...all, 0), Math.max(...all, least.value)]
  const y = (v: number) => 10 + ((high - v) / (high - low)) * (height - 20)
  const slot = width / months.value.length
  const zero = Math.round(y(0)) + 0.5
  ctx.lineWidth = 1
  ctx.textBaseline = 'middle'
  if (width < whole) {
    for (const v of axis(low, high, height / 44).values) {
      const line = Math.round(y(v)) + 0.5
      ctx.strokeStyle = color('line-soft')
      ctx.beginPath(); ctx.moveTo(0, line); ctx.lineTo(width, line); ctx.stroke()
      ctx.fillStyle = color('text-3')
      ctx.fillText(euros(v), width + 6, line)
    }
  }
  months.value.forEach(({ month, into, out }, i) => {
    if (month === state.value.month) {
      ctx.fillStyle = color('well')
      ctx.beginPath(); ctx.roundRect(slot * i + 1, 0, slot - 2, height + 8, 6); ctx.fill()
    }
    const thick = Math.min(18, slot * 0.5)
    for (const [value, name] of [[into, 'part-1'], [out, 'part-2']] as const) {
      if (value === 0) continue
      ctx.fillStyle = color(name)
      ctx.beginPath(); ctx.roundRect(slot * (i + 0.5) - thick / 2, Math.min(y(value), zero), thick, Math.max(1.5, Math.abs(y(value) - zero)), 2); ctx.fill()
    }
  })
  ctx.strokeStyle = color('text-3')
  ctx.beginPath(); ctx.moveTo(0, zero); ctx.lineTo(width, zero); ctx.stroke()
  const limit = Math.round(y(least.value)) + 0.5
  ctx.setLineDash([2, 4])
  ctx.beginPath(); ctx.moveTo(0, limit); ctx.lineTo(width, limit); ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  months.value.forEach((m, i) => ctx.lineTo(slot * (i + 0.5), y(m.cash)))
  ctx.strokeStyle = color('text')
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'
  ctx.stroke()
  months.value.forEach((m, i) => {
    ctx.beginPath(); ctx.arc(slot * (i + 0.5), y(m.cash), 3, 0, 7)
    ctx.fillStyle = color(m.cash < least.value ? 'down' : 'text')
    ctx.strokeStyle = color('card')
    ctx.fill(); ctx.stroke()
  })
}
const words = computed(() => months.value.map((m) => `${monthText(m.month, 'long')} ${signedEuros(m.into + m.out)}`).join(', '))
</script>

<template>
  <div class="panel cash">
    <p class="legend"><span><i class="key key--box" />In</span><span><i class="key key--box key--out" />Out</span><span><i class="key key--ink" />Cash</span><span><i class="key key--dotted" />Minimum {{ euros(least) }}</span></p>
    <div class="cash__body">
      <div class="cash__chart">
        <div class="fill"><Canvas :draw="draw" :label="`Payments expected in the next twelve months: ${words}`" /></div>
        <div class="cash__months" role="group" aria-label="Show one month">
          <button v-for="m in MONTHS" :key="m" type="button" :aria-pressed="state.month === m" :title="monthText(m, 'long')" @click="change({ month: state.month === m ? null : m })"><span>{{ monthText(m, 'short') }}</span><span>{{ monthText(m, 'narrow') }}</span></button>
        </div>
      </div>
      <div class="cash__side">
        <p class="cash__note">
          <template v-if="state.month"><span>{{ monthText(state.month, 'long') }}</span><button type="button" class="button button--quiet button--small chip" aria-label="Show all months" @click="change({ month: null })">All<Icon name="plus" :size="12" /></button></template>
          <template v-else-if="short"><span class="pill pill--warn">Below the minimum</span><span>in {{ monthText(short.month, 'long') }}</span></template>
          <span v-else class="muted">Cash stays above the minimum all year.</span>
        </p>
        <ul class="scroll cash__list">
          <li v-for="(e, i) in entries" :key="i">
            <time :datetime="e.date" class="num">{{ dateText(e.date, true) }}</time>
            <button v-if="e.id" type="button" @click="live.select({ instrument: e.id })">{{ e.text }}</button><span v-else>{{ e.text }}</span>
            <span v-if="e.kind !== 'Date'" class="num" :class="{ [tone(e.amount)]: e.kind !== 'Fee' }">{{ signedEuros(e.amount) }}</span>
          </li>
          <li v-if="entries.length === 0" class="muted">Nothing is due in this month.</li>
        </ul>
      </div>
    </div>
  </div>
</template>
