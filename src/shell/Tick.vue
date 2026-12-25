<script setup lang="ts">
// A number that lights up when it changes.
import { shallowRef, watch } from 'vue'

const props = defineProps<{ value: number }>()
const change = shallowRef({ tone: '', count: 0 })
watch(() => props.value, (now, before) => {
  change.value = { tone: now > before ? 'tick-up' : 'tick-down', count: change.value.count + 1 }
})
</script>

<template>
  <!-- With a new key the animation starts again. -->
  <span :key="change.count" :class="change.tone"><slot /></span>
</template>
