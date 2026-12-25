<script lang="ts">
export interface Series { values: readonly number[]; color: string; width?: number; dash?: number[] }
</script>

<script setup lang="ts">
// Lines over time with a crosshair. Point at a day, or use the arrow keys. All charts of the window
// show the same day.
import Canvas from '../shell/Canvas.vue'
import type { Picture } from '../shell/Canvas.vue'
import { axis } from './axis'
import { DAYS, LAST } from './data/market'
import { cursor, dateText } from './desk'

const { from, series, format, fill, level } = defineProps<{
  /** The first day. The values of all series start there. */
  from: number
  series: Series[]
  /** For the axis. All its values get the same number of digits. */
  format: (value: number, digits: number) => string
  /** Colours what is between the first series and zero, or between the first two: green where the first is ahead. */
  fill?: 'zero' | 'lead'
  /** A level to compare with, and its name. */
  level?: { value: number; text: string }
  label: string
  /** The values at the crosshair in words. */
  text: string
}>()

const AXIS = 52
const FOOT = 24
const count = () => LAST - from

function point(e: PointerEvent) {
  const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect()
  cursor.value = from + Math.round(Math.min(1, Math.max(0, (e.clientX - left) / width)) * count())
}
function key(e: KeyboardEvent) {
  const at = cursor.value ?? LAST
  const by = e.shiftKey ? 20 : 1
  const next = { ArrowLeft: at - by, ArrowDown: at - by, ArrowRight: at + by, ArrowUp: at + by, Home: from, End: LAST }[e.key]
  if (next === undefined) return
  e.preventDefault()
  cursor.value = Math.min(LAST, Math.max(from, next))
}

/** The days to name below the chart, with their names. */
function dates(width: number): [day: number, text: string][] {
  const room = Math.max(1, Math.floor(width / 58))
  if (count() < 80) {
    const step = Math.ceil(count() / room / 5) * 5
    return Array.from({ length: Math.floor(count() / step) }, (_, i): [number, string] => [LAST - i * step, dateText(DAYS[LAST - i * step], true)])
  }
  const starts: number[] = []
  // Not at the very start, where the name would not fit.
  for (let day = from + Math.ceil(count() * 0.04); day <= LAST; day++) if (DAYS[day].slice(0, 7) !== DAYS[day - 1].slice(0, 7)) starts.push(day)
  const every = (step: number) => starts.filter((day) => (Number(DAYS[day].slice(5, 7)) - 1) % step === 0)
  const step = [1, 2, 3, 6].find((s) => every(s).length <= room) ?? 12
  return every(step).map((day) => {
    const date = new Date(`${DAYS[day]}T00:00:00Z`)
    return [day, date.getUTCMonth() === 0 ? String(date.getUTCFullYear()) : date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })]
  })
}

function draw({ ctx, width, height, color }: Picture) {
  const [right, bottom] = [width - AXIS, height - FOOT]
  const all = [...series.flatMap((s) => s.values), ...(fill === 'zero' ? [0] : []), ...(level ? [level.value] : [])]
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const pad = (high - low) * 0.07 || 1
  const [top, base] = [high + (fill === 'zero' ? 0 : pad), low - pad]
  const x = (i: number) => (i / count()) * (right - 5)
  const y = (v: number) => 8 + ((top - v) / (top - base)) * (bottom - 12)

  ctx.textBaseline = 'middle'
  ctx.lineWidth = 1
  const { values: lines, digits } = axis(base, top, bottom / 36)
  for (const v of lines) {
    const at = Math.round(y(v)) + 0.5
    ctx.strokeStyle = color(v === 0 ? 'line-strong' : 'line-soft')
    ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
    ctx.fillStyle = color('text-3')
    ctx.fillText(format(v, digits), right + 7, at)
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = color('text-3')
  const at = cursor.value === null || cursor.value < from ? null : cursor.value - from
  const pointed = at === null ? '' : dateText(DAYS[from + at])
  const pointedHalf = ctx.measureText(pointed).width / 2 + 7
  const pointedAt = Math.min(right - pointedHalf, Math.max(pointedHalf, x(at ?? 0)))
  for (const [day, name] of dates(right)) {
    const half = ctx.measureText(name).width / 2
    const middle = Math.min(right - half, x(day - from))
    // Not half behind the day somebody points at.
    if (middle > half && (at === null || Math.abs(middle - pointedAt) > half + pointedHalf + 4)) ctx.fillText(name, middle, height - 10)
  }

  const [first, second] = series
  if (fill) {
    // The room above the second line, then the one below it: each only shows what the first line fills of it.
    const other = (i: number) => (fill === 'lead' ? second.values[i] : 0)
    for (const side of ['up', 'down'] as const) {
      ctx.save()
      ctx.beginPath()
      first.values.forEach((_, i) => ctx.lineTo(x(i), y(other(i))))
      ctx.lineTo(x(count()), side === 'up' ? 0 : bottom); ctx.lineTo(0, side === 'up' ? 0 : bottom)
      ctx.clip()
      ctx.beginPath()
      first.values.forEach((v, i) => ctx.lineTo(x(i), y(v)))
      for (let i = count(); i >= 0; i--) ctx.lineTo(x(i), y(other(i)))
      ctx.fillStyle = color(side)
      ctx.globalAlpha = 0.13
      ctx.fill()
      ctx.restore()
    }
  }
  if (level) {
    const at = Math.round(y(level.value)) + 0.5
    ctx.setLineDash([2, 4])
    ctx.strokeStyle = color('text-3')
    ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
    ctx.setLineDash([])
  }
  for (const s of [...series].reverse()) {
    ctx.beginPath()
    s.values.forEach((v, i) => ctx.lineTo(x(i), y(v)))
    ctx.setLineDash(s.dash ?? [])
    ctx.strokeStyle = color(s.color)
    ctx.lineWidth = s.width ?? 1.5
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (level) {
    // On the side where the line is further away.
    const isLeft = Math.abs(first.values[0] - level.value) > Math.abs(first.values.at(-1)! - level.value)
    const size = ctx.measureText(level.text).width + 14
    const [left, top] = [isLeft ? 10 : right - size - 10, y(level.value) - 9]
    ctx.fillStyle = color('card')
    ctx.strokeStyle = color('line-strong')
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(left, top, size, 18, 5); ctx.fill(); ctx.stroke()
    ctx.fillStyle = color('text-2')
    ctx.textAlign = 'left'
    ctx.fillText(level.text, left + 7, top + 9.5)
  }
  if (at !== null) {
    const line = Math.round(x(at)) + 0.5
    ctx.strokeStyle = color('text-3')
    ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(line, 0); ctx.lineTo(line, bottom); ctx.stroke()
    ctx.fillStyle = color('text')
    ctx.beginPath(); ctx.roundRect(pointedAt - pointedHalf, height - 20, pointedHalf * 2, 19, 5); ctx.fill()
    ctx.fillStyle = color('card')
    ctx.textAlign = 'center'
    ctx.fillText(pointed, pointedAt, height - 10)
  }
  for (const s of [...series].reverse()) {
    if (at === null && s !== first) continue
    ctx.beginPath(); ctx.arc(x(at ?? count()), y(s.values[at ?? count()]), 4, 0, 7)
    ctx.fillStyle = color(s.color)
    ctx.strokeStyle = color('card')
    ctx.lineWidth = 2
    ctx.fill(); ctx.stroke()
  }
}
</script>

<template>
  <div class="plot">
    <Canvas :label="label" :draw="draw" />
    <div
      class="plot__days" :style="{ right: `${AXIS + 5}px`, bottom: `${FOOT}px` }" role="slider" tabindex="0" aria-label="Day" :aria-valuemin="0" :aria-valuemax="count()"
      :aria-valuenow="Math.max(0, (cursor ?? LAST) - from)" :aria-valuetext="text" @pointermove="point" @pointerdown="point" @pointerleave="cursor = null" @blur="cursor = null" @keydown="key"
    />
  </div>
</template>
