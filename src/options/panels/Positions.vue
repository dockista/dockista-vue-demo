<script setup lang="ts">
import { computed } from 'vue'
import { usePanelState } from '../../shell/follow'
import { signed, tone } from '../../shell/format'
import Segmented from '../../shell/Segmented.vue'
import { contractText, live, money, priceText, selected as at } from '../desk'
import { SIZE, priced, profit } from '../strategy'

const COLUMNS = { name: 'Contract', quantity: 'Quantity', paid: 'Entry', mark: 'Mark', value: 'Value', today: 'Today', profit: 'Profit', delta: 'Delta', vega: 'Vega', shocked: 'In scenario' } as const
type Column = keyof typeof COLUMNS

const [state, change] = usePanelState<{ scope: 'All' | 'Selected'; by: Column; isDown: boolean }>({ scope: 'All', by: 'name', isDown: false })
const rows = computed(() => {
  const { scope, by, isDown } = state.value
  const book = live.value.book()
  const list = live.value.positions().map((position, i) => {
    const { symbol, contract } = book[i]
    const u = live.value.get(symbol)
    const risk = live.value.riskOf([book[i]])
    const mark = priced(contract, u.last).price
    return {
      position, u, mark, name: `${symbol} ${contractText(position)}`, quantity: position.quantity, paid: position.paid,
      value: SIZE * position.quantity * mark, today: live.value.profitToday(position), profit: profit([contract], u.last), delta: risk.delta, vega: risk.vega, shocked: live.value.change([book[i]], live.value.shock()),
    }
  }).filter((r) => scope === 'All' || r.position.symbol === at.value.symbol)
  // As they come, positions of one underlying are together.
  if (by !== 'name') list.sort((a, b) => a[by] - b[by])
  return isDown ? list.reverse() : list
})
const total = computed(() => {
  const sum = (of: 'value' | 'today' | 'profit' | 'delta' | 'vega' | 'shocked') => rows.value.reduce((all, r) => all + r[of], 0)
  return { value: sum('value'), today: sum('today'), profit: sum('profit'), delta: sum('delta'), vega: sum('vega'), shocked: sum('shocked') }
})
/** Numbers start with the largest, names with A. */
const sort = (by: Column) => change({ by, isDown: state.value.by === by ? !state.value.isDown : by !== 'name' })
const show = ({ position: { symbol, expiry, strike, kind } }: (typeof rows.value)[number]) => live.value.select(kind === 'shares' ? { symbol } : { symbol, expiry, strike })
const isShown = ({ position: p }: (typeof rows.value)[number]) => p.symbol === at.value.symbol && p.strike === at.value.strike && p.expiry === at.value.expiry
</script>

<template>
  <div class="panel positions">
    <div class="panel-head">
      <Segmented small label="Positions" :options="['All', 'Selected']" :model-value="state.scope" @update:model-value="change({ scope: $event })" />
      <span class="muted">{{ rows.length }} positions{{ state.scope === 'Selected' ? ` in ${at.symbol}` : '' }}</span>
    </div>
    <div class="scroll">
      <table class="data">
        <thead>
          <tr>
            <th v-for="(title, by) in COLUMNS" :key="by" :class="[`positions__${by}`, { num: by !== 'name' }]" :aria-sort="state.by === by ? (state.isDown ? 'descending' : 'ascending') : undefined">
              <button type="button" @click="sort(by)">{{ title }}<span v-if="state.by === by" aria-hidden="true">{{ state.isDown ? ' ↓' : ' ↑' }}</span></button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.position.id" tabindex="0" :aria-selected="isShown(r)" @click="show(r)" @keydown.enter="show(r)">
            <td><strong>{{ r.position.symbol }}</strong> <span class="muted">{{ contractText(r.position) }}</span></td>
            <td class="num">{{ signed(r.quantity * (r.position.kind === 'shares' ? SIZE : 1), 0) }}</td>
            <td class="num muted positions__paid">{{ priceText(r.u, r.paid) }}</td>
            <td class="num positions__mark">{{ priceText(r.u, r.mark) }}</td>
            <td class="num positions__value">{{ money(r.value) }}</td>
            <td class="num positions__today" :class="tone(r.today)">{{ money(r.today) }}</td>
            <td class="num" :class="tone(r.profit)">{{ money(r.profit) }}</td>
            <td class="num positions__delta">{{ money(r.delta) }}</td>
            <td class="num positions__vega">{{ money(r.vega) }}</td>
            <td class="num positions__shocked" :class="tone(r.shocked)">{{ money(r.shocked) }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td><td /><td class="positions__paid" /><td class="positions__mark" />
            <td class="num positions__value">{{ money(total.value) }}</td><td class="num positions__today" :class="tone(total.today)">{{ money(total.today) }}</td><td class="num" :class="tone(total.profit)">{{ money(total.profit) }}</td>
            <td class="num positions__delta">{{ money(total.delta) }}</td><td class="num positions__vega">{{ money(total.vega) }}</td><td class="num positions__shocked" :class="tone(total.shocked)">{{ money(total.shocked) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>
