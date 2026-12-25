<script setup lang="ts">
// The bar above the layout.
import { computed } from 'vue'
import { follow } from './follow'
import Icon from './Icon.vue'
import Segmented from './Segmented.vue'
import type { Shell } from './shell'

const { shell } = defineProps<{ shell: Shell<unknown>; name: string }>()
const { history } = shell
const canUndo = follow(history.subscribe, () => history.canUndo)
const canRedo = follow(history.subscribe, () => history.canRedo)
const theme = follow(shell.subscribe, shell.theme)
const current = follow(shell.subscribe, shell.workspace)
const workspace = computed({ get: () => current.value, set: shell.openWorkspace })
const isMac = navigator.platform.startsWith('Mac')
const appearance = computed(() => (theme.value === 'dark' ? 'Light appearance' : 'Dark appearance'))
</script>

<template>
  <header class="bar">
    <div class="bar__side">
      <div class="brand">
        <a href="../" aria-label="All demos">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path fill="#3b74e8" d="M22 5a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H8a6 6 0 0 1-6-6h17a3 3 0 0 0 3-3z" />
            <path fill="#f28c28" d="M8 8h9a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H2v-8a6 6 0 0 1 6-6z" />
          </svg>
        </a>
        <span>{{ name }}</span>
      </div>
      <button type="button" class="search-button" title="Find a panel" @click="shell.search">
        <Icon name="search" :size="14" /><span>Find a panel</span><kbd aria-hidden="true">{{ isMac ? '⌘' : 'Ctrl' }} K</kbd>
      </button>
    </div>
    <Segmented v-model="workspace" label="Workspace" :options="shell.workspaces" />
    <div class="bar__side bar__side--end">
      <slot />
      <button type="button" class="icon-button" title="Undo" aria-label="Undo" :disabled="!canUndo" @click="history.undo()"><Icon name="undo" /></button>
      <button type="button" class="icon-button" title="Redo" aria-label="Redo" :disabled="!canRedo" @click="history.redo()"><Icon name="redo" /></button>
      <button type="button" class="icon-button" title="Reset this workspace" aria-label="Reset this workspace" @click="shell.resetWorkspace"><Icon name="reset" /></button>
      <span class="divider" />
      <button type="button" class="icon-button" title="Panels" aria-label="Panels" @click="shell.openPanelMenu($event.currentTarget as HTMLElement)"><Icon name="plus" /></button>
      <button type="button" class="icon-button" :title="appearance" :aria-label="appearance" @click="shell.setTheme(theme === 'dark' ? 'light' : 'dark')"><Icon :name="theme === 'dark' ? 'sun' : 'moon'" /></button>
    </div>
  </header>
</template>
