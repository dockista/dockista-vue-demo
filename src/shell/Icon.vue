<script setup lang="ts">
import { iconPath } from './icons'

const { size = 16 } = defineProps<{ name: string; size?: number }>()
</script>

<template>
  <svg viewBox="0 0 16 16" :width="size" :height="size" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="iconPath(name)" />
  </svg>
</template>
