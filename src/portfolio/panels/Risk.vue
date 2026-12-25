<script setup lang="ts">
import { computed } from 'vue'
import { num, signed } from '../../shell/format'
import { riskOf } from '../data/book'
import { DAYS, LAST, startOf } from '../data/market'
import { drawdowns } from '../data/series'
import { cursor, dateText, euros, live } from '../desk'
import Lines from '../Lines.vue'

const at = computed(() => live.value.selected())
const risk = computed(() => riskOf(at.value.index, at.value.benchmark))
const other = computed(() => riskOf(at.value.benchmark, at.value.benchmark))
const from = computed(() => startOf(live.value.period()))
const day = computed(() => Math.max(from.value, cursor.value ?? LAST) - from.value)
// Measured from the highest value of all three years, also if only a part of them is shown.
const below = (index: readonly number[]) => drawdowns(index).slice(from.value).map((v) => v * 100)
const own = computed(() => below(at.value.index))
const benchmark = computed(() => below(at.value.benchmark))
const words = computed(() => `${dateText(DAYS[from.value + day.value])}: portfolio ${signed(own.value[day.value], 1)} percent below its high, benchmark ${signed(benchmark.value[day.value], 1)}`)
</script>

<template>
  <div class="panel scroll">
    <p class="legend"><span>Last twelve months</span></p>
    <dl class="facts facts--top">
      <div><dt>Volatility</dt><dd>{{ num(risk.volatility * 100, 1) }} % <small>Benchmark {{ num(other.volatility * 100, 1) }}</small></dd></div>
      <div><dt>Tracking error</dt><dd>{{ num(risk.tracking * 100, 1) }} % <small>a year</small></dd></div>
      <div><dt>Value at risk</dt><dd>{{ euros(risk.loss * at.mandate.value) }} <small>1 day, 95 %</small></dd></div>
      <div><dt>Largest drawdown</dt><dd>{{ signed(risk.drawdown * 100, 1) }} % <small>Benchmark {{ signed(other.drawdown * 100, 1) }}</small></dd></div>
    </dl>
    <p class="legend legend--chart"><strong>Drawdown</strong><span><i class="key key--accent" />Portfolio {{ signed(own[day], 1) }} %</span><span><i class="key key--other" />Benchmark {{ signed(benchmark[day], 1) }} %</span></p>
    <Lines
      class="fill" :from="from" fill="zero" :format="(v, digits) => `${signed(v, digits)} %`" :text="words" :label="`How far the portfolio was below its highest value. ${words}`"
      :series="[{ values: own, color: 'accent', width: 1.75 }, { values: benchmark, color: 'part-2', width: 1.25 }]"
    />
  </div>
</template>
