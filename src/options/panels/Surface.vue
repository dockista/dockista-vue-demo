<script setup lang="ts">
import { computed } from 'vue'
import { num, percent } from '../../shell/format'
import { live, selected as at, strikeText, underlying } from '../desk'
import { volatility } from '../market'
import { moveInTable } from '../table-keys'

/** Every fourth strike of the chain. */
const strikes = computed(() => live.value.strikes(underlying.value).filter((_, i) => i % 4 === 1))
const nearest = computed(() => strikes.value.reduce((best, s) => (Math.abs(s - at.value.strike) < Math.abs(best - at.value.strike) ? s : best)))
const rows = computed(() => live.value.expiries.map(({ days }) => strikes.value.map((strike) => volatility(underlying.value, strike, days) * 100)))
const ends = computed(() => ({ low: Math.min(...rows.value.flat()), high: Math.max(...rows.value.flat()) }))
const heat = (v: number) => `${4 + ((v - ends.value.low) / (ends.value.high - ends.value.low || 1)) * 42}%`
</script>

<template>
  <div class="panel heat">
    <p class="legend"><strong>{{ underlying.symbol }}</strong><span>Implied volatility in %</span><span class="heat__scale">{{ num(ends.low, 0) }}<i />{{ num(ends.high, 0) }}</span></p>
    <div class="scroll">
      <table class="heat__table" @keydown="moveInTable">
        <thead><tr><th><span class="hidden">Expiry</span></th><th v-for="s in strikes" :key="s">{{ strikeText(underlying, s) }}<small>{{ percent(s / underlying.last - 1, 0) }}</small></th></tr></thead>
        <tbody>
          <tr v-for="(row, e) in rows" :key="e">
            <th>{{ live.expiries[e].label }}</th>
            <td v-for="(v, i) in row" :key="i">
              <button
                type="button" :aria-pressed="e === at.expiry && strikes[i] === nearest" :tabindex="e === at.expiry && strikes[i] === nearest ? 0 : -1" :style="{ '--heat': heat(v), '--tone': 'var(--accent)' }"
                :aria-label="`${live.expiries[e].label}, strike ${strikeText(underlying, strikes[i])}: ${num(v, 1)} percent`" @click="live.select({ expiry: e, strike: strikes[i] })"
              >{{ num(v, 1) }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
