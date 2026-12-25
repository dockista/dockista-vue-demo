<script setup lang="ts">
import { num, percent, tone } from '../../shell/format'
import Spark from '../../shell/Spark.vue'
import Tick from '../../shell/Tick.vue'
import { live, priceText } from '../desk'
import { volatility } from '../market'
</script>

<template>
  <div class="panel">
    <div class="watch__head"><span>Price</span><span>30-day vol.</span></div>
    <div class="scroll watch" role="listbox" aria-label="Underlyings">
      <button v-for="u in live.underlyings()" :key="u.symbol" type="button" role="option" :aria-selected="live.selected().symbol === u.symbol" @click="live.select({ symbol: u.symbol })">
        <span class="watch__name"><strong>{{ u.symbol }}</strong><small>{{ u.name }}</small></span>
        <span class="watch__spark"><Spark :values="u.trail" :tone="tone(u.last - u.open)" /></span>
        <span class="watch__price num">
          <Tick :value="u.last">{{ priceText(u, u.last) }}</Tick>
          <small :class="tone(u.last - u.open)">{{ percent(u.last / u.open - 1) }}</small>
        </span>
        <span class="watch__vol num">
          <span>{{ num(volatility(u, u.last, 30) * 100, 1) }} %</span>
          <small :title="`Implied volatility of 30 days. It stands at ${num(u.rank * 100, 0)} % of its range of the last year.`"><i class="meter" :style="{ '--share': u.rank }" /></small>
        </span>
      </button>
    </div>
  </div>
</template>
