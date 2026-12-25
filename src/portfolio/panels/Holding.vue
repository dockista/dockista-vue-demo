<script setup lang="ts">
import { computed } from 'vue'
import { num, percent, signed, tone } from '../../shell/format'
import { DAYS, LAST, startOf } from '../data/market'
import { cursor, dateText, euros, largeSignedEuros, live } from '../desk'
import Lines from '../Lines.vue'
import Periods from '../Periods.vue'

const at = computed(() => live.value.instrument())
const x = computed(() => at.value.instrument)
const from = computed(() => startOf(live.value.period()))
const day = computed(() => Math.max(from.value, cursor.value ?? LAST))
const change = computed(() => at.value.prices[day.value] / at.value.prices[from.value] - 1)
const next = computed(() => live.value.selected().calendar.find((e) => e.id === at.value.id))
const words = computed(() => `${dateText(DAYS[day.value])}: ${num(at.value.prices[day.value])} euros`)
</script>

<template>
  <div class="panel scroll">
    <div class="panel-head title">
      <h2>{{ x.name }} <small>{{ x.kind }}, {{ x.region }}</small></h2>
      <Periods />
    </div>
    <dl class="figures">
      <div class="figures__first"><dt>Price on {{ dateText(DAYS[day]) }}</dt><dd>€{{ num(at.prices[day]) }}</dd></div>
      <div><dt>Return</dt><dd :class="tone(change)">{{ percent(change) }}</dd></div>
    </dl>
    <Lines
      class="fill" :from="from" :format="num" :text="words" :label="`Price of ${x.name} with everything reinvested that was paid out. ${words}`"
      :series="[{ values: at.prices.slice(from), color: 'accent', width: 2 }]" :level="x.class === 'Cash' ? undefined : { value: at.paid, text: `Bought at €${num(at.paid)}` }"
    />
    <dl class="facts">
      <div><dt>Weight</dt><dd>{{ num(at.weight * 100, 1) }} %</dd></div>
      <div><dt>Value</dt><dd>{{ euros(at.value) }}</dd></div>
      <div><dt>Contribution</dt><dd :class="tone(live.contribution(at))">{{ signed(live.contribution(at) * 100) }} pt</dd></div>
      <div><dt>Since bought</dt><dd :class="tone(x.price - at.paid)">{{ largeSignedEuros(at.units * (x.price - at.paid)) }}</dd></div>
      <div><dt>{{ x.class.endsWith('bonds') ? 'Coupon' : x.class === 'Cash' ? 'Interest' : 'Dividend' }}</dt><dd>{{ x.income ? `${num(x.income * 100, 1)} %` : 'None' }}</dd></div>
      <div><dt>Next payment</dt><dd>{{ next ? dateText(next.date, true) : 'None' }}</dd></div>
    </dl>
  </div>
</template>
