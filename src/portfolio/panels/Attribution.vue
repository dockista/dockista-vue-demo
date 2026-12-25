<script setup lang="ts">
import { computed } from 'vue'
import Canvas from '../../shell/Canvas.vue'
import type { Picture } from '../../shell/Canvas.vue'
import { usePanelState } from '../../shell/follow'
import { signed } from '../../shell/format'
import Segmented from '../../shell/Segmented.vue'
import { axis } from '../axis'
import { VIEWS, isChosen, live, points, pointsTone, toggleGroup } from '../desk'
import type { View } from '../desk'
import Periods from '../Periods.vue'
import { rowKeys } from '../rows'

/** For the axis below the chart. */
const SHORT: Record<string, string> = { 'Government bonds': 'Govt', 'Corporate bonds': 'Corporate', 'North America': 'N. America', 'Emerging markets': 'Emerging' }

const [state, change] = usePanelState<{ view: View }>({ view: 'Asset class' })
const by = computed(() => VIEWS[state.value.view])
const effects = computed(() => live.value.effects(by.value))
const sum = (of: 'allocation' | 'selection' | 'total') => effects.value.reduce((all, e) => all + e[of], 0)
const total = computed(() => ({ allocation: sum('allocation'), selection: sum('selection'), total: sum('total') }))
const chosen = (name: string) => isChosen(by.value, name)
/** The row the Tab key stops at. */
const stop = computed(() => effects.value.find((e) => chosen(e.name)) ?? effects.value[0])

/** Every step starts where the one before it has ended. Upright if there is room for the names,
 * otherwise lying. */
function draw({ ctx, width, height, color }: Picture) {
  let reached = 0
  const steps = [...effects.value.map((e) => ({ name: e.name, start: reached, end: (reached += e.total * 100) })), { name: 'Difference', start: 0, end: total.value.total * 100 }]
  const all = steps.flatMap((s) => [s.start, s.end])
  const [low, high] = [Math.min(...all), Math.max(...all)]
  const isUpright = width / steps.length >= 60
  // Room for the numbers at the ends of the bars.
  const pad = ((high - low || 1) * (isUpright ? 22 : 46)) / (isUpright ? height - 70 : width - 170)
  const [bottom, top] = [low - pad, high + pad]
  const [head, foot] = isUpright ? [0, height - 26] : [76, width]
  const at = (v: number) => (isUpright ? foot - ((v - bottom) / (top - bottom)) * (foot - head) : head + ((v - bottom) / (top - bottom)) * (foot - head))
  const slot = (isUpright ? width - 40 : height) / steps.length
  const thick = Math.min(isUpright ? 56 : 20, slot * 0.62)

  ctx.textBaseline = 'middle'
  ctx.lineWidth = 1
  const { values: lines, digits } = axis(bottom, top, foot / 40)
  for (const v of isUpright ? lines : [0]) {
    const p = Math.round(at(v)) + 0.5
    ctx.strokeStyle = color(v === 0 ? 'text-3' : 'line-soft')
    ctx.beginPath()
    if (isUpright) { ctx.moveTo(0, p); ctx.lineTo(width - 40, p) } else { ctx.moveTo(p, 0); ctx.lineTo(p, height) }
    ctx.stroke()
    ctx.fillStyle = color('text-3')
    if (isUpright) ctx.fillText(signed(v, digits), width - 34, p)
  }
  steps.forEach(({ name, start, end }, i) => {
    const isTotal = i === steps.length - 1
    const middle = slot * (i + 0.5)
    const [a, b] = [at(start), at(end)]
    const size = Math.max(1.5, Math.abs(b - a))
    ctx.fillStyle = color(isTotal ? 'text-3' : Math.abs(end - start) < 0.005 ? 'text-3' : end < start ? 'down' : 'up')
    ctx.globalAlpha = isTotal || !live.value.group() || chosen(name) || live.value.group()!.by !== by.value ? 1 : 0.4
    ctx.beginPath()
    if (isUpright) ctx.roundRect(middle - thick / 2, Math.min(a, b), thick, size, 2)
    else ctx.roundRect(Math.min(a, b), middle - thick / 2, size, thick, 2)
    ctx.fill()
    ctx.globalAlpha = 1
    if (!isTotal) {
      const p = Math.round(b) + 0.5
      ctx.strokeStyle = color('line-strong')
      ctx.beginPath()
      if (isUpright) { ctx.moveTo(middle + thick / 2, p); ctx.lineTo(middle + slot - thick / 2, p) } else { ctx.moveTo(p, middle + thick / 2); ctx.lineTo(p, middle + slot - thick / 2) }
      ctx.stroke()
    }
    const text = signed(end - start)
    ctx.fillStyle = color('text')
    ctx.textAlign = isUpright ? 'center' : end < start ? 'right' : 'left'
    if (isUpright) ctx.fillText(text, middle, end < start ? b + 11 : b - 10)
    else ctx.fillText(text, end < start ? b - 6 : b + 6, middle)
    ctx.fillStyle = color(isTotal || chosen(name) ? 'text' : 'text-2')
    ctx.textAlign = isUpright ? 'center' : 'left'
    ctx.fillText(SHORT[name] ?? name, isUpright ? middle : 0, isUpright ? height - 11 : middle)
    ctx.textAlign = 'left'
  })
}
const words = computed(() => effects.value.map((e) => `${e.name} ${points(e.total)}`).join(', '))
</script>

<template>
  <div class="panel attribution">
    <div class="panel-head">
      <Segmented small label="Group by" :options="Object.keys(VIEWS) as View[]" :model-value="state.view" @update:model-value="change({ view: $event })" />
      <Periods />
    </div>
    <div class="scroll attribution__body">
      <div class="attribution__chart"><Canvas :draw="draw" :label="`What made the difference to the benchmark, in points: ${words}. Together ${points(total.total)}`" /></div>
      <table class="data">
        <thead><tr><th>Points</th><th class="num" title="From having more or less of a group than the benchmark">Allocation</th><th class="num" title="From having other holdings in a group than the benchmark">Selection</th><th class="num">Total</th></tr></thead>
        <tbody @keydown="rowKeys">
          <tr v-for="e in effects" :key="e.name" :tabindex="e === stop ? 0 : -1" :aria-selected="chosen(e.name)" @click="toggleGroup(by, e.name)">
            <td>{{ e.name }}</td><td class="num">{{ points(e.allocation) }}</td><td class="num">{{ points(e.selection) }}</td><td class="num" :class="pointsTone(e.total)">{{ points(e.total) }}</td>
          </tr>
        </tbody>
        <tfoot><tr><td>Difference</td><td class="num">{{ points(total.allocation) }}</td><td class="num">{{ points(total.selection) }}</td><td class="num" :class="pointsTone(total.total)">{{ points(total.total) }}</td></tr></tfoot>
      </table>
    </div>
  </div>
</template>
