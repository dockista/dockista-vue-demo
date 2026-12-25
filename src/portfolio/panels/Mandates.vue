<script setup lang="ts">
import { computed } from 'vue'
import { num, percent, tone } from '../../shell/format'
import Spark from '../../shell/Spark.vue'
import { weightOf } from '../data/book'
import { LAST, startOf } from '../data/market'
import { euros, live } from '../desk'

/** How far a class may be away from its target before somebody has to look at it. */
const BAND = 0.03

const rows = computed(() => live.value.portfolios.map((p) => {
  const start = startOf(live.value.period())
  const drift = Math.max(...Object.entries(p.targets).map(([name, target]) => Math.abs(weightOf(p.positions, 'class', name) - target)))
  return { ...p.mandate, drift, change: p.index[LAST] / p.index[start] - 1, trail: p.index.slice(start).filter((_, i, all) => i % Math.ceil(all.length / 40) === 0 || i === all.length - 1) }
}))
const total = computed(() => rows.value.reduce((sum, r) => sum + r.value, 0))
</script>

<template>
  <div class="panel">
    <p class="legend"><span>{{ rows.length }} mandates</span><span>{{ euros(total) }} in all</span><span class="mandates__period">{{ live.period() }}</span></p>
    <ul class="scroll mandates">
      <li v-for="r in rows" :key="r.id">
        <button type="button" :aria-current="live.selected().mandate.id === r.id" @click="live.select({ mandate: r.id })">
          <strong>{{ r.name }}</strong>
          <span class="mandates__change num" :class="tone(r.change)">{{ percent(r.change, 1) }}</span>
          <small>{{ r.strategy }} · {{ euros(r.value) }}</small>
          <span v-if="r.drift > BAND" class="mandates__drift" :title="`One asset class is ${num(r.drift * 100, 1)} points away from its target`">{{ num(r.drift * 100, 1) }} pt off target</span>
          <span v-else class="mandates__spark"><Spark :values="r.trail" :tone="tone(r.change)" /></span>
        </button>
      </li>
    </ul>
  </div>
</template>
