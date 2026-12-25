<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { usePanelState } from '../../shell/follow'
import { DAYS, LAST } from '../data/market'
import { dateText, live } from '../desk'
import { SENTENCES, letter } from '../letter'

/** By mandate. What is not in here is still the first draft. */
const [state, change] = usePanelState<{ texts: Record<string, string> }>({ texts: {} })
const area = useTemplateRef('area')
const message = shallowRef('')
const mandate = computed(() => live.value.selected().mandate)
const text = computed(() => state.value.texts[mandate.value.id] ?? letter(live.value))
const words = computed(() => text.value.split(/\s+/).filter(Boolean).length)
watch(mandate, () => { message.value = '' })

function write(next: string) {
  message.value = ''
  change({ texts: { ...state.value.texts, [mandate.value.id]: next } })
}
/** At the cursor, as a paragraph of its own if there is no text around it. */
async function insert(sentence: string) {
  const { selectionStart: start, selectionEnd: end } = area.value!
  const before = text.value.slice(0, start)
  const added = (before && !/\s$/.test(before) ? ' ' : '') + sentence
  write(before + added + text.value.slice(end))
  await nextTick()
  area.value?.focus()
  area.value?.setSelectionRange(start + added.length, start + added.length)
}
function startAgain() {
  const { [mandate.value.id]: _, ...others } = state.value.texts
  change({ texts: others })
  message.value = 'Back to the first draft.'
}
async function copy() {
  try {
    await area.value!.ownerDocument.defaultView!.navigator.clipboard.writeText(text.value)
    message.value = 'Copied.'
  } catch {
    message.value = 'The browser does not allow copying. Select the text and press Ctrl+C.'
  }
}
</script>

<template>
  <div class="panel letter">
    <div class="panel-head title">
      <h2>{{ mandate.name }} <small>{{ dateText(DAYS[LAST]) }}</small></h2>
      <span class="letter__actions">
        <button v-if="mandate.id in state.texts" type="button" class="button button--quiet button--small" @click="startAgain">Start again</button>
        <button type="button" class="button button--small" @click="copy">Copy text</button>
      </span>
    </div>
    <div class="letter__insert" role="group" aria-label="Insert a sentence with the current figures">
      <span class="muted">Insert</span>
      <button v-for="(say, name) in SENTENCES" :key="name" type="button" class="button button--quiet button--small" @mousedown.prevent @click="insert(say(live))">{{ name }}</button>
    </div>
    <textarea ref="area" class="fill" :aria-label="`Letter to ${mandate.name}`" :value="text" @input="write(($event.target as HTMLTextAreaElement).value)" />
    <p class="legend letter__foot"><span>{{ words }} words</span><span role="status">{{ message || (mandate.id in state.texts ? 'Kept with this workspace.' : 'First draft with the figures of today.') }}</span></p>
  </div>
</template>
