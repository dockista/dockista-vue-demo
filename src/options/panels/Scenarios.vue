<script setup lang="ts">
import { computed, watch } from 'vue'
import { usePanelState } from '../../shell/follow'
import { signed, tone } from '../../shell/format'
import Segmented from '../../shell/Segmented.vue'
import { contractText, live, money, selected } from '../desk'
import { MOVES, SHIFTS } from '../market'
import { moveInTable } from '../table-keys'

const DAYS = { Today: 0, '1 week': 7, '1 month': 30 } as const
type Horizon = keyof typeof DAYS

const [state, change] = usePanelState<{ scope: 'Book' | 'Strategy'; horizon: Horizon }>({ scope: 'Book', horizon: 'Today' })
const contracts = computed(() => (state.value.scope === 'Book' ? live.value.book() : live.value.draft()))
const table = computed(() => live.value.grid(contracts.value, DAYS[state.value.horizon]))
const worst = computed(() => Math.min(...table.value.flat()))
const most = computed(() => Math.max(1, ...table.value.flat().map(Math.abs)))
const shock = computed(() => live.value.shock())
// The positions show the same scenario, with the same days.
watch(() => DAYS[state.value.horizon], (days) => live.value.setShock({ ...live.value.shock(), days }), { immediate: true })
const moveText = (move: number) => (move === 0 ? '0 %' : `${signed(move * 100, 0)} %`)
const volText = (vol: number) => (vol === 0 ? '0 pt' : `${signed(vol * 100, 0)} pt`)
/** One unit for the whole table, so that its numbers can be compared at a glance. */
const unit = computed(() => (most.value >= 1e6 ? { size: 1e6, digits: 2, name: 'millions' } : { size: 1e3, digits: most.value >= 1e5 ? 0 : 1, name: 'thousands' }))
const cell = (value: number) => signed(value / unit.value.size, unit.value.digits)
function showWorst() {
  const r = table.value.findIndex((row) => row.includes(worst.value))
  live.value.setShock({ move: MOVES[table.value[r].indexOf(worst.value)], vol: SHIFTS[r], days: shock.value.days })
}

/** Who makes the profit or the loss of the chosen scenario, the largest first. */
const parts = computed(() => {
  const list = state.value.scope === 'Book'
    ? live.value.underlyings().map((u) => ({ name: u.symbol, value: live.value.change(contracts.value.filter((c) => c.symbol === u.symbol), shock.value) }))
    : live.value.legs().map((leg, i) => ({ name: contractText({ ...leg, symbol: selected.value.symbol }), value: live.value.change([contracts.value[i]], shock.value) }))
  const largest = Math.max(1, ...list.map((p) => Math.abs(p.value)))
  return list.sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).map((p) => ({ ...p, share: Math.abs(p.value) / largest }))
})
</script>

<template>
  <div class="panel heat scenarios">
    <div class="panel-head">
      <Segmented small label="Scenarios of" :options="['Book', 'Strategy']" :model-value="state.scope" @update:model-value="change({ scope: $event })" />
      <Segmented small label="Time that passes" :options="Object.keys(DAYS) as Horizon[]" :model-value="state.horizon" @update:model-value="change({ horizon: $event })" />
    </div>
    <div v-if="contracts.length === 0" class="empty"><strong>No strategy yet</strong><span>Add legs in the option chain, or look at the book.</span></div>
    <template v-else>
      <div class="scroll scenarios__table">
        <table class="heat__table" @keydown="moveInTable">
          <thead>
            <tr class="heat__axis"><td /><th :colspan="MOVES.length" scope="colgroup">Price move, profit in {{ unit.name }}</th></tr>
            <tr><th scope="col">Volatility</th><th v-for="move in MOVES" :key="move" scope="col">{{ moveText(move) }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="(vol, r) in SHIFTS" :key="vol">
              <th scope="row">{{ volText(vol) }}</th>
              <td v-for="(move, c) in MOVES" :key="move">
                <button
                  type="button" :aria-pressed="move === shock.move && vol === shock.vol" :tabindex="move === shock.move && vol === shock.vol ? 0 : -1"
                  :style="{ '--heat': `${Math.sqrt(Math.abs(table[r][c]) / most) * 46}%`, '--tone': `var(--${tone(table[r][c])})` }" :data-worst="table[r][c] === worst || undefined"
                  :aria-label="`Price ${moveText(move)}, volatility ${volText(vol)}: ${money(table[r][c])}${table[r][c] === worst ? ', the worst case' : ''}`" @click="live.setShock({ move, vol, days: shock.days })"
                >{{ cell(table[r][c]) }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="scenarios__parts">
        <p><span class="muted">Price {{ moveText(shock.move) }}, volatility {{ volText(shock.vol) }}</span><button type="button" class="button button--quiet button--small" @click="showWorst">Worst case</button><strong :class="tone(live.change(contracts, shock))">{{ signed(live.change(contracts, shock), 0) }}</strong></p>
        <ul>
          <li v-for="part in parts" :key="part.name"><span>{{ part.name }}</span><i :data-side="tone(part.value)" :style="{ '--share': part.share }" /><span class="num" :class="tone(part.value)">{{ money(part.value) }}</span></li>
        </ul>
      </div>
    </template>
  </div>
</template>
