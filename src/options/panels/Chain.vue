<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { usePanelEvents } from '@dockista/vue'
import { usePanelState } from '../../shell/follow'
import { num, percent, signed, tone } from '../../shell/format'
import Segmented from '../../shell/Segmented.vue'
import { live, priceText, selected as at, strikeText, underlying } from '../desk'
import { volatility } from '../market'
import type { Quote } from '../market'
import type { Kind } from '../pricing'
import { moveInTable } from '../table-keys'

const COLUMNS = {
  interest: { title: 'Open int.', text: (q: Quote) => num(q.interest, 0) },
  volume: { title: 'Volume', text: (q: Quote) => num(q.volume, 0) },
  vol: { title: 'Implied', text: (q: Quote) => num(q.vol * 100, 1) },
  delta: { title: 'Delta', text: (q: Quote) => signed(q.delta) },
  gamma: { title: 'Gamma', text: (q: Quote) => num(q.gamma, 4) },
  theta: { title: 'Theta', text: (q: Quote) => signed(q.theta) },
  vega: { title: 'Vega', text: (q: Quote) => num(q.vega) },
} as const
type Column = keyof typeof COLUMNS
/** From the outside to the inside. The outer ones go first when there is little room. */
const VIEWS: Record<'Market' | 'Greeks', Column[]> = { Market: ['interest', 'volume', 'vol', 'delta'], Greeks: ['vega', 'theta', 'gamma', 'delta'] }

const [state, change] = usePanelState<{ view: 'Market' | 'Greeks' }>({ view: 'Market' })
const width = shallowRef(900)
usePanelEvents({ onResize: (w) => { width.value = w } })

const rows = computed(() => live.value.chain(at.value.symbol, at.value.expiry))
const isNarrow = computed(() => width.value < 520)
const calls = computed(() => {
  const count = Math.max(0, Math.floor((width.value - 100) / 2 / 58) - 2)
  return VIEWS[state.value.view].slice(count >= 4 ? 0 : 4 - count)
})
const puts = computed(() => calls.value.toReversed())
const most = computed(() => Math.max(...rows.value.flatMap((r) => [r.call.volume, r.put.volume])))
/** The row in front of which the price of the underlying is. */
const middle = computed(() => rows.value.findIndex((r) => r.strike > underlying.value.last))
const term = computed(() => {
  const { days } = live.value.expiries[at.value.expiry]
  const vol = volatility(underlying.value, underlying.value.last, days)
  return `${days} days, ${num(vol * 100, 1)}\u00a0% implied, expected move ±${num(vol * Math.sqrt(days / 365) * 100, 1)}\u00a0%`
})
const expiry = computed({
  get: () => live.value.expiries[at.value.expiry].label,
  set: (label) => live.value.select({ expiry: live.value.expiries.findIndex((e) => e.label === label) }),
})
const legs = computed(() => new Map(live.value.legs().filter((l) => l.expiry === at.value.expiry).map((l) => [`${l.kind} ${l.strike}`, l.quantity])))

const message = shallowRef('')
function add(kind: Kind, strike: number, quantity: number, price: number) {
  live.value.addLeg({ kind, strike, expiry: at.value.expiry, quantity })
  live.value.select({ strike })
  message.value = `Added to the strategy: ${quantity > 0 ? 'buy' : 'sell'} one ${strikeText(underlying.value, strike)} ${kind} at ${priceText(underlying.value, price)}`
}

const scroll = useTemplateRef('scroll')
function showMiddle() {
  const row = scroll.value?.querySelector<HTMLElement>('.chain__spot')
  if (row) scroll.value!.scrollTop = row.offsetTop - scroll.value!.clientHeight / 2
}
onMounted(showMiddle)
watch(() => at.value.symbol, () => nextTick(showMiddle))
// A panel that opens in the back has no height yet.
usePanelEvents({ onVisible: (visible) => { if (visible && scroll.value?.scrollTop === 0) requestAnimationFrame(showMiddle) } })
</script>

<template>
  <div class="panel">
    <div class="panel-head quote">
      <h2>{{ underlying.symbol }}<small>{{ underlying.name }}</small></h2>
      <strong class="quote__price">{{ num(underlying.last) }}</strong>
      <span class="pill" :class="`pill--${tone(underlying.last - underlying.open)}`">{{ percent(underlying.last / underlying.open - 1) }}</span>
      <Segmented small label="Columns" :options="['Market', 'Greeks']" :model-value="state.view" @update:model-value="change({ view: $event })" />
    </div>
    <div class="panel-head chain__term">
      <div class="chain__expiries"><Segmented v-model="expiry" small label="Expiry" :options="live.expiries.map((e) => e.label)" /></div>
      <span class="muted">{{ term }}</span>
    </div>
    <div ref="scroll" class="scroll">
      <table class="data chain" :class="{ 'chain--narrow': isNarrow }" @keydown="moveInTable">
        <thead>
          <tr class="chain__sides"><th :colspan="calls.length + 2">Calls</th><th class="chain__strike" /><th :colspan="puts.length + 2">Puts</th></tr>
          <tr>
            <th v-for="c in calls" :key="c" class="num">{{ COLUMNS[c].title }}</th><th class="num">Bid</th><th class="num">Ask</th>
            <th class="chain__strike">Strike</th>
            <th class="num">Bid</th><th class="num">Ask</th><th v-for="c in puts" :key="c" class="num">{{ COLUMNS[c].title }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="(row, i) in rows" :key="row.strike">
            <tr v-if="i === middle" class="chain__spot"><td :colspan="calls.length * 2 + 5"><span>{{ num(underlying.last) }}</span></td></tr>
            <tr :aria-selected="row.strike === at.strike">
              <td v-for="c in calls" :key="c" class="num" :class="{ inside: i < middle, chain__volume: c === 'volume' }" :style="c === 'volume' ? { '--share': row.call.volume / most } : undefined"><span>{{ COLUMNS[c].text(row.call) }}</span></td>
              <td class="num" :class="{ inside: i < middle }"><button type="button" tabindex="-1" title="Sell this call" :aria-label="`Sell the ${strikeText(underlying, row.strike)} call at ${priceText(underlying, row.call.bid)}`" @click="add('call', row.strike, -1, row.call.bid)">{{ priceText(underlying, row.call.bid) }}</button></td>
              <td class="num" :class="{ inside: i < middle }"><button type="button" :tabindex="row.strike === at.strike ? 0 : -1" title="Buy this call" :aria-label="`Buy the ${strikeText(underlying, row.strike)} call at ${priceText(underlying, row.call.ask)}`" @click="add('call', row.strike, 1, row.call.ask)">{{ priceText(underlying, row.call.ask) }}</button></td>
              <td class="chain__strike">
                <span v-if="legs.get(`call ${row.strike}`)" class="leg" :data-short="legs.get(`call ${row.strike}`)! < 0 || undefined">{{ signed(legs.get(`call ${row.strike}`)!, 0) }}</span>
                <button type="button" tabindex="-1" :aria-label="`Show strike ${strikeText(underlying, row.strike)}`" @click="live.select({ strike: row.strike })">{{ strikeText(underlying, row.strike) }}</button>
                <span v-if="legs.get(`put ${row.strike}`)" class="leg leg--put" :data-short="legs.get(`put ${row.strike}`)! < 0 || undefined">{{ signed(legs.get(`put ${row.strike}`)!, 0) }}</span>
              </td>
              <td class="num" :class="{ inside: i >= middle }"><button type="button" tabindex="-1" title="Sell this put" :aria-label="`Sell the ${strikeText(underlying, row.strike)} put at ${priceText(underlying, row.put.bid)}`" @click="add('put', row.strike, -1, row.put.bid)">{{ priceText(underlying, row.put.bid) }}</button></td>
              <td class="num" :class="{ inside: i >= middle }"><button type="button" tabindex="-1" title="Buy this put" :aria-label="`Buy the ${strikeText(underlying, row.strike)} put at ${priceText(underlying, row.put.ask)}`" @click="add('put', row.strike, 1, row.put.ask)">{{ priceText(underlying, row.put.ask) }}</button></td>
              <td v-for="c in puts" :key="c" class="num" :class="{ inside: i >= middle, chain__volume: c === 'volume', 'chain__volume--put': c === 'volume' }" :style="c === 'volume' ? { '--share': row.put.volume / most } : undefined"><span>{{ COLUMNS[c].text(row.put) }}</span></td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p class="chain__note muted" role="status">{{ message || 'Click an ask to buy, a bid to sell. The leg goes to the strategy.' }}</p>
  </div>
</template>
