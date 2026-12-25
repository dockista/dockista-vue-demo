<script setup lang="ts">
import Canvas from './Canvas.vue'
import type { Picture } from './Canvas.vue'

const props = defineProps<{ values: readonly number[]; tone: 'up' | 'down' | 'accent' }>()

function draw({ ctx, width, height, color }: Picture) {
  const { values, tone } = props
  const low = Math.min(...values)
  const range = Math.max(...values) - low || 1
  ctx.beginPath()
  values.forEach((v, i) => ctx.lineTo((i / (values.length - 1)) * width, height - 3 - ((v - low) / range) * (height - 6)))
  ctx.strokeStyle = color(tone)
  ctx.lineWidth = 1.5
  ctx.lineJoin = 'round'
  ctx.stroke()
}
</script>

<template>
  <Canvas label="Recent prices" :draw="draw" />
</template>
