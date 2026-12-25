<script setup lang="ts" generic="T extends string">
defineProps<{ label: string; options: readonly T[]; small?: boolean }>()
const value = defineModel<T>({ required: true })
</script>

<template>
  <div class="segmented" :class="{ 'segmented--small': small }" role="group" :aria-label="label">
    <button v-for="option in options" :key="option" type="button" :aria-pressed="option === value" @click="value = option">{{ option }}</button>
  </div>
</template>
