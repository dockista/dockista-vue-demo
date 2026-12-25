<script setup lang="ts">
// The period is the same in the whole desk.
import Segmented from '../shell/Segmented.vue'
import { PERIODS } from './data/market'
import { live } from './desk'
</script>

<template>
  <Segmented small label="Period" :options="PERIODS" :model-value="live.period()" @update:model-value="live.select({ period: $event })" />
</template>
