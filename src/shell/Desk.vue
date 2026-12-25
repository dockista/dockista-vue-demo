<script setup lang="ts">
// A whole desk: the bar and the layout. In a popped-out window only the panels, which the pop-out
// package puts into the page itself.
import type { Component } from 'vue'
import { Dockista } from '@dockista/vue'
import type { Shell } from './shell'
import Toolbar from './Toolbar.vue'

defineProps<{ shell: Shell<unknown>; name: string; panels: Record<string, Component> }>()
</script>

<template>
  <Toolbar v-if="!shell.isChild" :shell="shell" :name="name"><slot /></Toolbar>
  <main class="layout">
    <Dockista :engine="shell.engine" :renderer="shell.renderer" :panels="panels" :mount="!shell.isChild" />
  </main>
</template>
