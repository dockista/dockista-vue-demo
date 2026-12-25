<script setup lang="ts">
import { computed, shallowRef, useId, watch } from 'vue'
import Icon from '../../shell/Icon.vue'
import { num, percent, short, signed } from '../../shell/format'
import { live, priceText, strikeText, underlying } from '../desk'
import type { Kind } from '../pricing'
import { volatility } from '../market'
import type { Leg } from '../market'
import { PRESETS, SIZE, breakEvens, chanceOfProfit, extremes, firstExpiry } from '../strategy'

const id = useId()
const legs = computed(() => live.value.legs())
const contracts = computed(() => live.value.strategy())
const cost = computed(() => contracts.value.reduce((sum, c) => sum + SIZE * c.quantity * c.paid, 0))
const ends = computed(() => extremes(contracts.value))
const levels = computed(() => breakEvens(contracts.value))
const chance = computed(() => {
  const days = firstExpiry(contracts.value)
  return chanceOfProfit(contracts.value, underlying.value.last, volatility(underlying.value, underlying.value.last, days))
})
const broken = computed(() => live.value.limits().filter((l) => l.after > l.limit && l.after > l.used))

/** A quantity that cannot be used stays in its field with a message, and the leg as it was. */
const wrong = shallowRef<Record<number, string>>({})
const hasWrong = computed(() => legs.value.some((leg) => leg.id in wrong.value))
function setQuantity(leg: Leg, text: string) {
  const { [leg.id]: _, ...others } = wrong.value
  const quantity = Number(text)
  const isFine = /^\d+$/.test(text.trim()) && quantity > 0 && quantity <= 10000
  wrong.value = isFine ? others : { ...others, [leg.id]: text }
  if (isFine) live.value.changeLeg(leg.id, { quantity: quantity * Math.sign(leg.quantity) })
}
const message = shallowRef('')
watch(legs, (now) => { if (now.length > 0) message.value = '' })
watch(() => underlying.value.symbol, () => { message.value = '' })
function trade() {
  const { symbol } = underlying.value
  const count = live.value.trade()
  message.value = `${count} ${count === 1 ? 'leg' : 'legs'} on ${symbol} added to the book.`
}
const valueOf = (e: Event) => (e.target as HTMLSelectElement | HTMLInputElement).value
</script>

<template>
  <div class="panel strategy">
    <div class="strategy__presets" role="group" :aria-label="`Start with a combination on ${underlying.symbol}`">
      <button v-for="(_, name) in PRESETS" :key="name" type="button" class="button button--quiet button--small" @click="live.build(name)">{{ name }}</button>
    </div>
    <div v-if="legs.length === 0" class="empty">
      <strong role="status">{{ message || `No legs on ${underlying.symbol} yet` }}</strong>
      <span>Choose a combination above, or click prices in the option chain.</span>
    </div>
    <template v-else>
      <ol class="scroll legs">
        <li v-for="(leg, i) in legs" :key="leg.id">
          <button type="button" class="legs__side" :data-side="leg.quantity > 0 ? 'Buy' : 'Sell'" :aria-label="`Leg ${i + 1}: ${leg.quantity > 0 ? 'Buy' : 'Sell'}. Change the side`" @click="live.changeLeg(leg.id, { quantity: -leg.quantity })">{{ leg.quantity > 0 ? 'Buy' : 'Sell' }}</button>
          <input
            class="input" inputmode="numeric" :aria-label="`Leg ${i + 1}: contracts`" :value="wrong[leg.id] ?? Math.abs(leg.quantity)" :aria-invalid="leg.id in wrong"
            :aria-describedby="leg.id in wrong ? `${id}-${leg.id}` : undefined" @input="setQuantity(leg, valueOf($event))"
          />
          <select class="input" :aria-label="`Leg ${i + 1}: strike`" :value="leg.strike" @change="live.changeLeg(leg.id, { strike: Number(valueOf($event)) })">
            <option v-for="strike in live.strikes(underlying)" :key="strike" :value="strike">{{ strikeText(underlying, strike) }}</option>
          </select>
          <select class="input" :aria-label="`Leg ${i + 1}: call or put`" :value="leg.kind" @change="live.changeLeg(leg.id, { kind: valueOf($event) as Kind })">
            <option value="call">Call</option><option value="put">Put</option>
          </select>
          <select class="input" :aria-label="`Leg ${i + 1}: expiry`" :value="leg.expiry" @change="live.changeLeg(leg.id, { expiry: Number(valueOf($event)) })">
            <option v-for="(e, n) in live.expiries" :key="n" :value="n">{{ e.label }}</option>
          </select>
          <span class="num">{{ priceText(underlying, contracts[i].paid) }}</span>
          <button type="button" class="legs__remove" :aria-label="`Remove leg ${i + 1}`" title="Remove this leg" @click="live.removeLeg(leg.id)"><Icon name="plus" :size="14" /></button>
          <small v-if="leg.id in wrong" :id="`${id}-${leg.id}`" class="down" role="alert">Enter a whole number from 1 to 10,000.</small>
        </li>
      </ol>
      <dl class="facts">
        <div><dt>{{ cost > 0 ? 'Net debit' : 'Net credit' }}</dt><dd>{{ num(Math.abs(cost), 0) }}</dd></div>
        <div><dt>Probability of profit</dt><dd>{{ num(chance * 100, 0) }} %</dd></div>
        <div><dt>Max profit</dt><dd class="up">{{ ends.best === Infinity ? 'Unlimited' : signed(ends.best, 0) }}</dd></div>
        <div><dt>Max loss</dt><dd class="down">{{ ends.worst === -Infinity ? 'Unlimited' : signed(ends.worst, 0) }}</dd></div>
        <div class="facts__wide">
          <dt>Break-even</dt>
          <dd v-if="levels.length === 0">None</dd>
          <dd v-else><span v-for="level in levels" :key="Math.round(level)">{{ priceText(underlying, level) }} <small class="muted">{{ percent(level / underlying.last - 1, 1) }}</small></span></dd>
        </div>
      </dl>
      <div class="strategy__send">
        <div class="strategy__check">
          <template v-if="broken.length > 0"><span class="pill pill--down">Blocked</span><span>{{ broken[0].name }} would reach {{ short(broken[0].after) }} of {{ short(broken[0].limit) }}.</span></template>
          <template v-else><span class="pill pill--up">Within limits</span><span class="muted">Checked against {{ live.limits().length }} limits.</span></template>
        </div>
        <button type="button" class="button button--quiet" @click="live.clearLegs()">Clear</button>
        <button type="button" class="button" :disabled="broken.length > 0 || hasWrong" @click="trade">Add to the book</button>
      </div>
    </template>
  </div>
</template>
