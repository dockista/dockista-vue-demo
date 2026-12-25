<script setup lang="ts">
import { computed } from 'vue'
import { usePanelState } from '../../shell/follow'
import { num, signed } from '../../shell/format'
import Segmented from '../../shell/Segmented.vue'
import { weightOf } from '../data/book'
import { CLASSES, REGIONS } from '../data/market'
import { VIEWS, euros, isChosen, live, partOf, toggleGroup } from '../desk'
import type { View } from '../desk'

const [state, change] = usePanelState<{ view: View }>({ view: 'Asset class' })
const by = computed(() => VIEWS[state.value.view])
const rows = computed(() => {
  const { positions, benchmarkLines, mandate } = live.value.selected()
  const list = (by.value === 'class' ? CLASSES : REGIONS).map((name) => {
    const own = weightOf(positions, by.value, name)
    // The policy adds up to 100.
    const target = benchmarkLines.filter((l) => l[by.value] === name).reduce((sum, l) => sum + l.units / 100, 0)
    return { name, own, target, drift: own - target, value: own * mandate.value }
  })
  const most = Math.max(0.7, ...list.flatMap((r) => [r.own, r.target]))
  return list.map((r) => ({ ...r, share: r.own / most, aim: r.target / most }))
})
</script>

<template>
  <div class="panel">
    <div class="panel-head">
      <Segmented small label="Group by" :options="Object.keys(VIEWS) as View[]" :model-value="state.view" @update:model-value="change({ view: $event })" />
      <span class="hint"><i class="key key--line" />Target</span>
    </div>
    <div class="strip" aria-hidden="true"><i v-for="r in rows" :key="r.name" :style="{ flexGrow: r.own * 1000, background: `var(--${partOf(by, r.name)})` }" /></div>
    <ul class="scroll parts">
      <li v-for="r in rows" :key="r.name">
        <button type="button" :aria-pressed="isChosen(by, r.name)" :title="`Target ${num(r.target * 100, 1)} %. Show only these holdings`" @click="toggleGroup(by, r.name)">
          <span class="parts__name"><i class="swatch" :style="{ background: `var(--${partOf(by, r.name)})` }" />{{ r.name }}<small>{{ euros(r.value) }}</small></span>
          <span class="parts__own num">{{ num(r.own * 100, 1) }} %</span>
          <span class="parts__drift num" :class="{ 'parts__drift--far': Math.abs(r.drift) >= 0.03 }">{{ signed(r.drift * 100, 1) }} pt</span>
          <span class="parts__bar" :style="{ '--share': r.share, '--aim': r.aim, '--part': `var(--${partOf(by, r.name)})` }"><i /><b /></span>
        </button>
      </li>
    </ul>
  </div>
</template>
