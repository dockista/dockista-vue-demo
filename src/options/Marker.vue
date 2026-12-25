<script setup lang="ts">
// A line over a chart to read values at. Drag it, click beside it, or use the arrow keys.
import { computed, useTemplateRef } from 'vue'

const { min, max, step } = defineProps<{ min: number; max: number; step: number; label: string; text: string }>()
const value = defineModel<number>({ required: true })
const thumb = useTemplateRef('thumb')
const share = computed(() => (value.value - min) / (max - min))

const set = (next: number) => { value.value = Math.min(max, Math.max(min, Math.round(next / step) * step)) }

function press(e: PointerEvent) {
  const track = e.currentTarget as HTMLElement
  if (e.type === 'pointerdown') {
    track.setPointerCapture(e.pointerId)
    thumb.value?.focus({ preventScroll: true })
    e.preventDefault()
  }
  if (!(e.buttons & 1)) return
  const { left, width } = track.getBoundingClientRect()
  set(min + ((e.clientX - left) / width) * (max - min))
}

function key(e: KeyboardEvent) {
  const by = step * (e.shiftKey ? 10 : 1)
  const next = { ArrowLeft: value.value - by, ArrowDown: value.value - by, ArrowRight: value.value + by, ArrowUp: value.value + by, PageDown: value.value - 10 * step, PageUp: value.value + 10 * step, Home: min, End: max }[e.key]
  if (next === undefined) return
  e.preventDefault()
  set(next)
}
</script>

<template>
  <div class="marker" @pointerdown="press" @pointermove="press">
    <div
      ref="thumb" class="marker__thumb" role="slider" tabindex="0" :aria-label="label" :aria-valuemin="min" :aria-valuemax="max" :aria-valuenow="value" :aria-valuetext="text"
      :style="{ left: `${share * 100}%` }" @keydown="key"
    />
  </div>
</template>
