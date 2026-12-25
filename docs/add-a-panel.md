# Add a panel or a desk

## A panel

1. Write it, one file per panel:

```vue
<!-- src/options/panels/Count.vue -->
<script setup lang="ts">
import { live } from '../desk'
</script>

<template>
  <div class="empty">{{ live.positions().length }} positions</div>
</template>
```

2. Give it a title and an icon in `PANELS` in `src/options/desk.ts`: `count: { title: 'Count', icon: 'list' },`
3. Import it in `src/options/App.vue` and add it to `panels`: `count: Count,`. TypeScript complains until you do.

It is in the menu behind every + now. To show it from the start, put its name into a `stack([...])` of a workspace in
`desk.ts`. A workspace you have changed is stored in the browser: press the reset button in the toolbar to see the new one.

**What the user types belongs to the layout.** `usePanelState(defaults)` in `src/shell/follow.ts` returns the values and a function that changes some of them. They are saved with the
layout and go along into another window. See `src/options/panels/Payoff.vue`.

## A desk

1. Copy `src/options` and the folder `options/` with its `index.html`, and change the paths in it.
2. Give it an `id` of its own in `createShell`, or both desks share their saved layouts.
3. Add a card to the start page `index.html`.

Vite finds every folder with an `index.html` by itself.

## Colours

`theme.css` sets the same variables for light and dark. `src/shell/shell.css` hands them on to dockista. Text needs a
contrast of 4.5 to 1, also `--text-2` and `--text-3` on `--card`, and green and red never stand alone: there is always a
sign, a word or an arrow.
