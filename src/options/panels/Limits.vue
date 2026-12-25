<script setup lang="ts">
import { computed } from 'vue'
import { num, short } from '../../shell/format'
import { live } from '../desk'

const rows = computed(() => live.value.limits().map((l) => {
  const share = l.used / l.limit
  return { ...l, share, next: l.after / l.limit, state: share > 1 ? 'Breached' : l.after > l.limit ? 'Breached with the strategy' : share >= 0.8 ? 'Near limit' : 'OK' }
}))
const hasStrategy = computed(() => live.value.legs().length > 0)
const summary = computed(() => {
  const close = rows.value.filter((r) => r.state !== 'OK')
  if (close.length === 0) return 'All limits have room'
  return `${close.length === 1 ? `${close[0].name} needs` : `${close.length} of ${rows.value.length} limits need`} attention`
})
</script>

<template>
  <div class="panel">
    <p class="legend"><span>{{ summary }}</span><span v-if="hasStrategy"><i class="key key--line" />With the strategy</span></p>
    <ul class="scroll limits">
      <li v-for="r in rows" :key="r.name" :data-state="r.share > 1 ? 'Breached' : r.share >= 0.8 ? 'Near limit' : undefined">
        <strong>{{ r.name }}</strong><span class="pill" :class="{ 'pill--down': r.state.startsWith('Breached'), 'pill--warn': r.state === 'Near limit' }">{{ r.state }}</span>
        <span class="limits__share num">{{ num(r.share * 100, 0) }} %</span>
        <div class="limits__bar" role="meter" :aria-label="r.name" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(r.share * 100)" :aria-valuetext="`${num(r.share * 100, 0)} percent used`" :style="{ '--share': Math.min(1, r.share), '--next': Math.min(1, r.next) }"><i /><b v-if="hasStrategy" /></div>
        <small>{{ r.note }}</small><small class="num">{{ short(r.used) }} of {{ short(r.limit) }}</small>
      </li>
    </ul>
  </div>
</template>
