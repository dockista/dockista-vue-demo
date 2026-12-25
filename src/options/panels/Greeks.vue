<script setup lang="ts">
import { computed } from 'vue'
import { usePanelState } from '../../shell/follow'
import Segmented from '../../shell/Segmented.vue'
import { contractText, live, money, selected } from '../desk'
import { GREEKS } from '../market'
import type { Risk } from '../market'

const TEXT: Record<keyof Risk, { title: string; note: string }> = {
  delta: { title: 'Delta', note: 'Value in shares' },
  gamma: { title: 'Gamma', note: 'Delta per 1 % move' },
  vega: { title: 'Vega', note: 'Per volatility point' },
  theta: { title: 'Theta', note: 'Per day' },
  rho: { title: 'Rho', note: 'Per point of interest' },
}
const COLUMNS = ['delta', 'gamma', 'vega', 'theta'] as const

const [state, change] = usePanelState<{ scope: 'Book' | 'Strategy' }>({ scope: 'Book' })
const isBook = computed(() => state.value.scope === 'Book')
const total = computed(() => live.value.riskOf(isBook.value ? live.value.book() : live.value.draft()))
const rows = computed(() => {
  const { symbol } = selected.value
  if (isBook.value) {
    const book = live.value.book()
    return live.value.underlyings().map((u) => ({ key: u.symbol, name: u.symbol, symbol: u.symbol, isSelected: u.symbol === symbol, risk: live.value.riskOf(book.filter((p) => p.symbol === u.symbol)) }))
  }
  const draft = live.value.draft()
  return live.value.legs().map((leg, i) => ({ key: String(leg.id), name: contractText({ ...leg, symbol }), symbol, isSelected: false, risk: live.value.riskOf([draft[i]]) }))
})
</script>

<template>
  <div class="panel greeks">
    <div class="panel-head"><span class="muted">In dollars</span><Segmented small label="Greeks of" :options="['Book', 'Strategy']" :model-value="state.scope" @update:model-value="change({ scope: $event })" /></div>
    <!-- Only the rows of the book can take the focus. Without them the list has to, to be scrolled by keyboard. -->
    <div class="scroll" :tabindex="isBook ? undefined : 0" role="group" :aria-label="`Greeks of the ${state.scope.toLowerCase()}`">
      <dl class="greeks__total">
        <div v-for="g in GREEKS" :key="g"><dt>{{ TEXT[g].title }} <small>{{ TEXT[g].note }}</small></dt><dd>{{ money(total[g]) }}</dd></div>
      </dl>
      <table v-if="rows.length > 0" class="data greeks__table">
        <thead><tr><th>{{ isBook ? 'Underlying' : 'Leg' }}</th><th v-for="g in COLUMNS" :key="g" class="num">{{ TEXT[g].title }}</th></tr></thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key" :tabindex="isBook ? 0 : undefined" :aria-selected="row.isSelected" @click="live.select({ symbol: row.symbol })" @keydown.enter="live.select({ symbol: row.symbol })">
            <td class="strong">{{ row.name }}</td>
            <td v-for="g in COLUMNS" :key="g" class="num">{{ money(row.risk[g]) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
