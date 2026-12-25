<script setup lang="ts">
import { computed } from 'vue'
import { clock, num } from '../../shell/format'
import { find } from '../data/market'
import { euros, live, partOf } from '../desk'
import { rowKeys } from '../rows'

const proposal = computed(() => live.value.proposal())
const sentAt = computed(() => live.value.sentAt())
const rows = computed(() => (proposal.value?.trades ?? []).map((t) => ({ ...t, instrument: find(t.id) })))
/** The row the Tab key stops at. */
const stop = computed(() => rows.value.find((t) => t.id === live.value.instrument().id) ?? rows.value[0])
const broken = computed(() => live.value.limits().filter((l) => (l.isMinimum ? l.after < l.limit : l.after > l.limit)))
</script>

<template>
  <div v-if="!proposal" class="empty"><strong>No trades yet</strong><span>The targets have to be numbers that add up to 100 %.</span></div>
  <div v-else class="panel trades">
    <dl class="figures figures--trades">
      <div class="figures__first"><dt>Trades</dt><dd>{{ rows.length }}</dd></div>
      <div><dt>Sell</dt><dd>{{ euros(proposal.sells) }}</dd></div>
      <div><dt>Buy</dt><dd>{{ euros(proposal.buys) }}</dd></div>
      <div><dt>Costs</dt><dd>{{ euros(proposal.costs) }}</dd></div>
      <div><dt>Cash after</dt><dd>{{ euros(proposal.cashAfter) }}</dd></div>
    </dl>
    <div v-if="rows.length === 0" class="empty fill"><strong>Nothing to trade</strong><span>Every class is at its target, or the trades are too small.</span></div>
    <div v-else class="scroll">
      <table class="data">
        <thead><tr><th>Side</th><th>Holding</th><th class="num trades__units">Units</th><th class="num trades__price">Price</th><th class="num trades__amount">Amount</th><th class="num trades__cost">Costs</th><th class="num trades__weights">Weight, before and after</th></tr></thead>
        <tbody @keydown="rowKeys">
          <tr v-for="t in rows" :key="t.id" :tabindex="t === stop ? 0 : -1" :aria-selected="live.instrument().id === t.id" @click="live.select({ instrument: t.id })">
            <td><span class="pill" :class="t.units > 0 ? 'pill--up' : 'pill--down'">{{ t.units > 0 ? 'Buy' : 'Sell' }}</span></td>
            <td class="trades__name"><i class="swatch" :style="{ background: `var(--${partOf('class', t.instrument.class)})` }" />{{ t.instrument.name }}</td>
            <td class="num trades__units">{{ num(Math.abs(t.units), 0) }}</td>
            <td class="num muted trades__price">{{ num(t.instrument.price) }}</td>
            <td class="num strong trades__amount">{{ num(Math.abs(t.amount), 0) }}</td>
            <td class="num muted trades__cost">{{ num(t.cost, 0) }}</td>
            <td class="num trades__weights"><span class="muted">{{ num(t.before * 100) }}</span> → {{ num(t.after * 100) }} %</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="trades__send">
      <template v-if="sentAt">
        <span class="pill pill--accent">Sent</span><span role="status">Waiting for approval since {{ clock(sentAt, false) }}.</span>
        <button type="button" class="button button--quiet" @click="live.withdraw()">Take back</button>
      </template>
      <template v-else>
        <span v-if="broken.length > 0"><span class="pill pill--down">Limit broken</span> {{ broken[0].name }} would be at {{ num(broken[0].after * 100, 1) }} %.</span>
        <span v-else><span class="pill pill--up">Within limits</span> <span class="muted">A second person has to approve.</span></span>
        <button type="button" class="button" :disabled="rows.length === 0 || broken.length > 0" @click="live.send()">Send for approval</button>
      </template>
    </div>
  </div>
</template>
