<script setup lang="ts">
import { computed } from 'vue'
import { num } from '../../shell/format'
import { live } from '../desk'

const rows = computed(() => live.value.limits().map((l) => {
  const isBroken = (value: number) => (l.isMinimum ? value < l.limit : value > l.limit)
  const isClose = l.isMinimum ? l.used < l.limit * 1.2 : l.used > l.limit * 0.9
  const state = isBroken(l.after) ? (isBroken(l.used) ? 'Broken' : 'Broken by the trades') : isBroken(l.used) ? 'Broken, trades repair it' : isClose ? 'Close' : 'Fine'
  // The limit always stands at the same place.
  const share = (value: number) => Math.min(1, value / l.limit / (l.isMinimum ? 4 : 1.25))
  return { ...l, state, share: share(l.used), next: share(l.after), mark: l.isMinimum ? 0.25 : 0.8, isBroken: isBroken(l.used), willBeBroken: isBroken(l.after) }
}))
const attention = computed(() => rows.value.filter((r) => r.state !== 'Fine').length)
const digits = (limit: number) => (limit < 0.05 ? 2 : 1)
</script>

<template>
  <div class="panel">
    <p class="legend"><span>{{ attention === 0 ? 'All limits are kept' : `${attention} of ${rows.length} ${attention === 1 ? 'needs' : 'need'} attention` }}</span><span v-if="live.proposal()"><i class="key key--dot" />After rebalancing</span></p>
    <ul class="scroll limits">
      <li v-for="r in rows" :key="r.name">
        <strong>{{ r.name }}</strong>
        <span v-if="r.state !== 'Fine'" class="pill" :class="r.isBroken || r.willBeBroken ? 'pill--down' : 'pill--warn'">{{ r.state }}</span>
        <span class="limits__used num">{{ num(r.used * 100, digits(r.limit)) }} %</span>
        <div
          class="limits__bar" role="meter" :aria-label="r.name" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="num(r.used * 100, digits(r.limit))"
          :aria-valuetext="`${num(r.used * 100, digits(r.limit))} percent, after rebalancing ${num(r.after * 100, digits(r.limit))}`" :style="{ '--share': r.share, '--next': r.next, '--mark': r.mark }"
        ><i :class="{ 'is-broken': r.isBroken }" /><u /><b v-if="live.proposal()" :class="{ 'is-broken': r.willBeBroken }" /></div>
        <small>{{ r.note }}</small><small class="num">{{ r.isMinimum ? 'at least' : 'at most' }} {{ Number((r.limit * 100).toFixed(2)) }} %</small>
      </li>
    </ul>
  </div>
</template>
