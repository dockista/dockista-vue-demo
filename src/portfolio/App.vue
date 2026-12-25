<script setup lang="ts">
import { computed } from 'vue'
import type { Component } from 'vue'
import Desk from '../shell/Desk.vue'
import { percent, signed, tone } from '../shell/format'
import { LAST, startOf } from './data/market'
import { euros, live, shell } from './desk'
import type { PanelType } from './desk'
import Allocation from './panels/Allocation.vue'
import Attribution from './panels/Attribution.vue'
import CashFlows from './panels/CashFlows.vue'
import Holding from './panels/Holding.vue'
import Holdings from './panels/Holdings.vue'
import Limits from './panels/Limits.vue'
import Mandates from './panels/Mandates.vue'
import Notes from './panels/Notes.vue'
import Performance from './panels/Performance.vue'
import Risk from './panels/Risk.vue'
import Targets from './panels/Targets.vue'
import Trades from './panels/Trades.vue'

const panels: Record<PanelType, Component> = {
  mandates: Mandates, performance: Performance, allocation: Allocation, holdings: Holdings, holding: Holding, attribution: Attribution,
  risk: Risk, limits: Limits, targets: Targets, trades: Trades, cashflows: CashFlows, notes: Notes,
}
const now = computed(() => {
  const { mandate, index, benchmark } = live.value.selected()
  const start = startOf('YTD')
  const year = index[LAST] / index[start] - 1
  return { value: mandate.value, year, ahead: year - (benchmark[LAST] / benchmark[start] - 1) }
})
</script>

<template>
  <Desk :shell="shell" name="Portfolio" :panels="panels">
    <div class="kpis">
      <div class="kpi"><span>Value</span><strong>{{ euros(now.value) }}</strong></div>
      <div class="kpi"><span>This year</span><strong :class="tone(now.year)">{{ percent(now.year) }}</strong></div>
      <div class="kpi"><span>Against benchmark</span><strong :class="tone(now.ahead)">{{ signed(now.ahead * 100) }} pt</strong></div>
    </div>
  </Desk>
</template>
