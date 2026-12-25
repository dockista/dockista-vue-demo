<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import { usePanelState } from '../../shell/follow'
import { num, signed } from '../../shell/format'
import { weightOf } from '../data/book'
import { CLASSES } from '../data/market'
import type { AssetClass } from '../data/market'
import { readTargets } from '../data/rebalance'
import { live, partOf } from '../desk'

type Texts = Record<AssetClass, string>
interface Draft { texts: Texts; smallest: string }

const id = useId()
/** What was typed, by mandate. As text, so that something unfinished is not lost either. */
const [state, change] = usePanelState<{ drafts: Record<string, Draft> }>({ drafts: {} })
const at = computed(() => live.value.selected())
const mandate = computed(() => at.value.mandate.id)
const toTexts = (weights: Record<AssetClass, number>, digits: number) => Object.fromEntries(CLASSES.map((name) => [name, String(Number((weights[name] * 100).toFixed(digits)))])) as Texts
const strategic = computed(() => toTexts(at.value.targets, 2))
const now = computed(() => Object.fromEntries(CLASSES.map((name) => [name, weightOf(at.value.positions, 'class', name)])) as Record<AssetClass, number>)
const draft = computed(() => state.value.drafts[mandate.value] ?? { texts: strategic.value, smallest: '50,000' })
const reading = computed(() => readTargets(draft.value.texts, draft.value.smallest))
const outlook = computed(() => live.value.outlook())
const missing = computed(() => 100 - reading.value.sum)
const hasNumbers = computed(() => CLASSES.every((name) => !reading.value.errors[name]))

// Also after a reset of the workspace, or when the page is loaded again.
watch([mandate, draft], () => live.value.setDraft(mandate.value, reading.value.targets, reading.value.smallest || 0), { immediate: true })

const set = (part: Partial<Draft>) => change({ drafts: { ...state.value.drafts, [mandate.value]: { ...draft.value, ...part } } })
const setText = (name: AssetClass, text: string) => set({ texts: { ...draft.value.texts, [name]: text } })
const restToCash = () => setText('Cash', String(Number((Number(draft.value.texts.Cash.replace(',', '.')) + missing.value).toFixed(2))))
const canUseCash = computed(() => hasNumbers.value && Number(draft.value.texts.Cash.replace(',', '.')) + missing.value >= 0)
const step = (e: KeyboardEvent, name: AssetClass) => {
  const by = { ArrowUp: 0.5, ArrowDown: -0.5 }[e.key]
  const value = reading.value.errors[name] ? NaN : Number(draft.value.texts[name].replace(',', '.'))
  if (!by || Number.isNaN(value)) return
  e.preventDefault()
  setText(name, String(Math.min(100, Math.max(0, Number((value + by).toFixed(2))))))
}
const wanted = (name: AssetClass) => (reading.value.errors[name] ? now.value[name] : Number(draft.value.texts[name].replace(',', '.')) / 100)
/** The bars show seven tenths of the portfolio at least, so that they do not jump with every number. */
const scale = computed(() => Math.max(0.7, ...CLASSES.flatMap((name) => [now.value[name], wanted(name)])))
const valueOf = (e: Event) => (e.target as HTMLInputElement).value
</script>

<template>
  <form class="panel targets" @submit.prevent>
    <div class="panel-head title"><h2>{{ at.mandate.name }} <small>{{ at.mandate.strategy }}</small></h2></div>
    <div class="targets__presets" role="group" aria-label="Start with">
      <button type="button" class="button button--quiet button--small" @click="set({ texts: strategic })">Strategic targets</button>
      <button type="button" class="button button--quiet button--small" @click="set({ texts: toTexts(now, 2) })">Weights of today</button>
    </div>
    <div class="scroll targets__list">
      <div v-for="name in CLASSES" :key="name" class="targets__row">
        <label :for="`${id}-${name}`"><i class="swatch" :style="{ background: `var(--${partOf('class', name)})` }" />{{ name }}</label>
        <span class="targets__now num">{{ num(now[name] * 100, 1) }} %</span>
        <span class="targets__input">
          <input
            :id="`${id}-${name}`" class="input" inputmode="decimal" autocomplete="off" :value="draft.texts[name]" :aria-invalid="name in reading.errors"
            :aria-describedby="name in reading.errors ? `${id}-${name}-error` : undefined" @input="setText(name, valueOf($event))" @keydown="step($event, name)"
          /><span aria-hidden="true">%</span>
        </span>
        <span class="targets__bar" :style="{ '--share': now[name] / scale, '--aim': wanted(name) / scale, '--part': `var(--${partOf('class', name)})` }" aria-hidden="true"><i /><b /></span>
        <small v-if="name in reading.errors" :id="`${id}-${name}-error`" class="down" role="alert">{{ reading.errors[name] }}</small>
        <small v-else class="muted">{{ Math.abs(wanted(name) - now[name]) < 0.0005 ? 'No change' : `${signed((wanted(name) - now[name]) * 100, 1)} pt to the target` }}</small>
      </div>
    </div>
    <dl v-if="outlook" class="facts">
      <div><dt>Volatility</dt><dd>{{ num(outlook.after.volatility * 100, 1) }} %<small>now {{ num(outlook.before.volatility * 100, 1) }} %</small></dd></div>
      <div><dt>Largest drawdown</dt><dd>{{ signed(outlook.after.drawdown * 100, 1) }} %<small>now {{ signed(outlook.before.drawdown * 100, 1) }} %</small></dd></div>
      <div><dt>Traded</dt><dd>{{ num(outlook.traded * 100, 1) }} %<small>of the portfolio</small></dd></div>
    </dl>
    <div class="targets__sum" role="status">
      <template v-if="hasNumbers">
        <span>Together</span><strong>{{ num(reading.sum, reading.sum % 1 ? 1 : 0) }} %</strong>
        <span v-if="Math.abs(missing) < 0.005" class="pill pill--up">Adds up</span>
        <template v-else>
          <span class="pill pill--down">{{ num(Math.abs(missing), missing % 1 ? 1 : 0) }} {{ missing > 0 ? 'missing' : 'too much' }}</span>
          <button v-if="canUseCash" type="button" class="button button--quiet button--small" @click="restToCash">{{ missing > 0 ? 'Put it into cash' : 'Take it from cash' }}</button>
        </template>
      </template>
      <span v-else>Correct the marked numbers to see the trades.</span>
    </div>
    <div class="field targets__smallest">
      <label :for="`${id}-smallest`">Leave out trades below, in euros</label>
      <input :id="`${id}-smallest`" class="input" inputmode="numeric" autocomplete="off" :value="draft.smallest" :aria-invalid="'smallest' in reading.errors" :aria-describedby="reading.errors.smallest ? `${id}-smallest-error` : undefined" @input="set({ smallest: valueOf($event) })" />
      <small v-if="reading.errors.smallest" :id="`${id}-smallest-error`" class="down" role="alert">{{ reading.errors.smallest }}</small>
    </div>
  </form>
</template>
