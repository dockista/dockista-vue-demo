<script setup lang="ts">
import { computed } from 'vue'
import { usePanelState } from '../../shell/follow'
import { num, percent, signed, tone } from '../../shell/format'
import Icon from '../../shell/Icon.vue'
import { LAST, startOf } from '../data/market'
import { euros, live, partOf, pointsTone } from '../desk'
import Periods from '../Periods.vue'
import { rowKeys } from '../rows'

const COLUMNS = { name: 'Holding', class: 'Asset class', region: 'Region', price: 'Price', value: 'Value', weight: 'Weight', gain: 'Since bought', change: 'Return', contribution: 'Contribution' } as const
type Column = keyof typeof COLUMNS
const isText = (by: Column) => by === 'name' || by === 'class' || by === 'region'

const [state, change] = usePanelState<{ by: Column; isDown: boolean }>({ by: 'weight', isDown: true })
const group = computed(() => live.value.group())
const rows = computed(() => {
  const start = startOf(live.value.period())
  const { by, isDown } = state.value
  const list = live.value.selected().positions.filter((p) => !group.value || p[group.value.by] === group.value.name).map((p) => ({
    ...p, name: p.instrument.name, price: p.instrument.price, gain: p.instrument.price / p.paid - 1, change: p.prices[LAST] / p.prices[start] - 1, contribution: live.value.contribution(p),
  }))
  list.sort((a, b) => (isText(by) ? String(a[by]).localeCompare(String(b[by])) : (a[by] as number) - (b[by] as number)))
  return isDown ? list.reverse() : list
})
const most = computed(() => Math.max(...live.value.selected().positions.map((p) => p.weight)))
const total = computed(() => rows.value.reduce((all, r) => ({ value: all.value + r.value, weight: all.weight + r.weight, contribution: all.contribution + r.contribution }), { value: 0, weight: 0, contribution: 0 }))
/** Numbers start with the largest, names with A. */
const sort = (by: Column) => change({ by, isDown: state.value.by === by ? !state.value.isDown : !isText(by) })
/** The row the Tab key stops at. */
const stop = computed(() => rows.value.find((r) => r.id === live.value.instrument().id) ?? rows.value[0])
</script>

<template>
  <div class="panel holdings">
    <div class="panel-head">
      <span class="holdings__count"><span class="muted">{{ rows.length }} {{ rows.length === 1 ? 'holding' : 'holdings' }}</span>
      <button v-if="group" type="button" class="button button--quiet button--small chip" :aria-label="`Show all holdings, not only ${group.name}`" @click="live.select({ group: null })">{{ group.name }}<Icon name="plus" :size="12" /></button></span>
      <Periods />
    </div>
    <div class="scroll">
      <table class="data">
        <thead>
          <tr>
            <th v-for="(title, by) in COLUMNS" :key="by" :class="[`holdings__${by}`, { num: !isText(by) }]" :aria-sort="state.by === by ? (state.isDown ? 'descending' : 'ascending') : undefined">
              <button type="button" @click="sort(by)">{{ title }}<span v-if="state.by === by" aria-hidden="true">{{ state.isDown ? ' ↓' : ' ↑' }}</span></button>
            </th>
          </tr>
        </thead>
        <tbody @keydown="rowKeys">
          <tr v-for="r in rows" :key="r.id" :tabindex="r === stop ? 0 : -1" :aria-selected="live.instrument().id === r.id" @click="live.select({ instrument: r.id })">
            <td class="holdings__name"><i class="swatch" :style="{ background: `var(--${partOf('class', r.class)})` }" />{{ r.name }}</td>
            <td class="muted holdings__class">{{ r.class }}</td>
            <td class="muted holdings__region">{{ r.region }}</td>
            <td class="num holdings__price">{{ num(r.price) }}</td>
            <td class="num holdings__value">{{ euros(r.value) }}</td>
            <td class="num holdings__weight"><i class="micro" :style="{ '--share': r.weight / most }" />{{ num(r.weight * 100, 1) }} %</td>
            <td class="num holdings__gain" :class="pointsTone(r.gain)">{{ percent(r.gain, 1) }}</td>
            <td class="num holdings__change" :class="tone(r.change)">{{ percent(r.change, 1) }}</td>
            <td class="num holdings__contribution" :class="tone(r.contribution)">{{ signed(r.contribution * 100) }} pt</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td><td class="holdings__class" /><td class="holdings__region" /><td class="holdings__price" /><td class="num holdings__value">{{ euros(total.value) }}</td><td class="num holdings__weight">{{ num(total.weight * 100, 1) }} %</td>
            <td class="holdings__gain" /><td class="holdings__change" /><td class="num holdings__contribution" :class="tone(total.contribution)">{{ signed(total.contribution * 100) }} pt</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
</template>
