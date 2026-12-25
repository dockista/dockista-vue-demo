<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'
import { signed, tone } from '../shell/format'
import Desk from '../shell/Desk.vue'
import { live, money, shell } from './desk'
import type { PanelType } from './desk'
import Chain from './panels/Chain.vue'
import Greeks from './panels/Greeks.vue'
import Limits from './panels/Limits.vue'
import Payoff from './panels/Payoff.vue'
import Positions from './panels/Positions.vue'
import Scenarios from './panels/Scenarios.vue'
import Smile from './panels/Smile.vue'
import Strategy from './panels/Strategy.vue'
import Surface from './panels/Surface.vue'
import Term from './panels/Term.vue'
import Underlyings from './panels/Underlyings.vue'

const panels: Record<PanelType, Component> = {
  underlyings: Underlyings, chain: Chain, strategy: Strategy, payoff: Payoff, greeks: Greeks, smile: Smile, term: Term, surface: Surface,
  scenarios: Scenarios, positions: Positions, limits: Limits,
}
const profit = computed(() => live.value.positions().reduce((sum, p) => sum + live.value.profitToday(p), 0))
const risk = computed(() => live.value.riskOf(live.value.book()))
</script>

<template>
  <Desk :shell="shell" name="Options and risk" :panels="panels">
    <div class="kpis">
      <div class="kpi"><span>Profit today</span><strong :class="tone(profit)">{{ signed(profit, 0) }}</strong></div>
      <div class="kpi"><span>Delta</span><strong>{{ money(risk.delta) }}</strong></div>
      <div class="kpi"><span>Vega</span><strong>{{ money(risk.vega) }}</strong></div>
    </div>
  </Desk>
</template>
