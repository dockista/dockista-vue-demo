<script setup lang="ts">
import { computed } from 'vue'
import { percent, signed, tone } from '../../shell/format'
import { DAYS, LAST, PERIODS, startOf } from '../data/market'
import type { Period } from '../data/market'
import { perYear } from '../data/series'
import { cursor, dateText, euros, largeSignedEuros, live } from '../desk'
import Lines from '../Lines.vue'
import Periods from '../Periods.vue'

const at = computed(() => live.value.selected())
const from = computed(() => startOf(live.value.period()))
const day = computed(() => Math.max(from.value, cursor.value ?? LAST))
const since = (index: readonly number[], start: number) => index.slice(start).map((v) => (v / index[start] - 1) * 100)
const own = computed(() => since(at.value.index, from.value))
const benchmark = computed(() => since(at.value.benchmark, from.value))
const now = computed(() => {
  const i = day.value - from.value
  const paid = [...at.value.flows].reduce((sum, [when, amount]) => sum + (when > from.value && when <= day.value ? amount : 0), 0)
  return { own: own.value[i], benchmark: benchmark.value[i], ahead: own.value[i] - benchmark.value[i], paid, value: at.value.values[day.value] }
})
const words = computed(() => `${dateText(DAYS[day.value])}: portfolio ${signed(now.value.own)} percent, benchmark ${signed(now.value.benchmark)} percent`)
/** All periods at once. More than a year is given as a return a year. */
const table = computed(() => PERIODS.map((period: Period) => {
  const start = startOf(period)
  const [a, b] = [at.value.index, at.value.benchmark].map((index) => perYear(index[LAST] / index[start] - 1, LAST - start))
  return { period, own: a, benchmark: b, ahead: a - b }
}))
</script>

<template>
  <div class="panel scroll">
    <div class="panel-head title">
      <h2>{{ at.mandate.name }} <small>{{ at.mandate.strategy }}, client since {{ at.mandate.since }}</small></h2>
      <Periods />
    </div>
    <dl class="figures">
      <div class="figures__first"><dt><i class="key key--accent" />Portfolio</dt><dd :class="tone(now.own)">{{ signed(now.own) }} %</dd></div>
      <div><dt><i class="key key--other" />Benchmark</dt><dd>{{ signed(now.benchmark) }} %</dd></div>
      <div><dt>Difference</dt><dd :class="tone(now.ahead)">{{ signed(now.ahead) }} pt</dd></div>
      <div class="figures__more"><dt>Value on {{ dateText(DAYS[day]) }}</dt><dd>{{ euros(now.value) }}</dd></div>
      <div class="figures__more"><dt>Net client flows</dt><dd>{{ now.paid === 0 ? 'None' : largeSignedEuros(now.paid) }}</dd></div>
    </dl>
    <Lines
      class="fill" :from="from" fill="lead" :format="(v, digits) => `${signed(v, digits)} %`" :text="words" :label="`Return since ${dateText(DAYS[from])}, with payments of the client taken out. ${words}`"
      :series="[{ values: own, color: 'accent', width: 2.25 }, { values: benchmark, color: 'part-2' }]"
    />
    <div class="returns">
      <table class="data">
        <thead><tr><th>Return</th><th v-for="t in table" :key="t.period" class="num" :aria-current="t.period === live.period() || undefined">{{ t.period === '3Y' ? '3Y a year' : t.period }}</th></tr></thead>
        <tbody>
          <tr><td>Portfolio</td><td v-for="t in table" :key="t.period" class="num strong">{{ percent(t.own) }}</td></tr>
          <tr><td>Benchmark</td><td v-for="t in table" :key="t.period" class="num">{{ percent(t.benchmark) }}</td></tr>
          <tr><td>Difference</td><td v-for="t in table" :key="t.period" class="num" :class="tone(t.ahead)">{{ signed(t.ahead * 100) }} pt</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
