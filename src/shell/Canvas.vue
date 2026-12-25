<script lang="ts">
export interface Picture {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  /** A colour of the theme, for example `color('up')`. */
  color: (name: string) => string
}
</script>

<script setup lang="ts">
// A canvas that is sharp on every screen and always as large as its place.
import { onMounted, onUnmounted, shallowRef, useTemplateRef, watchPostEffect } from 'vue'

const props = defineProps<{
  /** Draws everything. Called again when something it has read changes, and with every new size and theme. */
  draw: (picture: Picture) => void
  /** Says in words what can be seen. */
  label: string
}>()
const canvas = useTemplateRef('canvas')
const outside = shallowRef(0)

watchPostEffect(() => {
  void outside.value
  const el = canvas.value
  const ctx = el?.getContext('2d')
  if (!el || !ctx) return
  const { clientWidth: width, clientHeight: height } = el
  if (!width || !height) return
  const ratio = el.ownerDocument.defaultView?.devicePixelRatio ?? 1
  const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)]
  if (el.width !== w || el.height !== h) Object.assign(el, { width: w, height: h })
  // Not ctx.reset(): after a change of the size, Chrome then sometimes shows an older picture.
  ctx.save()
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const style = getComputedStyle(el)
  ctx.font = `11px ${style.fontFamily}`
  props.draw({ ctx, width, height, color: (name) => style.getPropertyValue(`--${name}`) })
  // The next picture starts with the settings of a new canvas.
  ctx.restore()
})

const repaint = () => { outside.value++ }
const resized = new ResizeObserver(repaint)
const themed = new MutationObserver(repaint)
onMounted(() => {
  resized.observe(canvas.value!)
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
})
onUnmounted(() => {
  resized.disconnect()
  themed.disconnect()
})
</script>

<template>
  <canvas ref="canvas" role="img" :aria-label="label" />
</template>
