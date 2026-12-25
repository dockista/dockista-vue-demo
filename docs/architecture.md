# How it is built

```
src/shell/     the frame of every desk: windows, workspaces, theme, undo, toolbar, building blocks
src/<desk>/    data (plain TypeScript, tested), theme.css with the colours, one file per panel
<desk>/        the page
```

`src/shell/shell.ts` is the place to start for your own app. It creates the engine and the renderer
with all optional features and knows nothing of Vue. `Desk.vue` puts it on the page, and
`usePanelState` in `follow.ts` keeps what the user sets in a panel with the layout.

The prices of the options are from Black and Scholes, see `src/options/pricing.ts`. The tests check them
against put-call parity, and the greeks against the slope of the price.

Besides dockista and Vue there are no runtime dependencies: the charts are drawn on a canvas, the icons
are paths, and the fonts are those of the system.

## The shell

| File in `src/shell` | What it does |
| --- | --- |
| `shell.ts` | windows, workspaces, theme, undo. Knows nothing of Vue, and is the same file in the React and Angular demos |
| `Desk.vue` | the toolbar and the layout, all a new desk needs |
| `follow.ts` | `usePanelState` and refs that follow a value from outside |
| `Canvas.vue` | a sharp canvas that follows size and theme |
| `shell.css` | the look all desks share |

`createShell` creates the engine, the renderer with all optional features, and undo. It saves each workspace as the user
leaves it, under `dockista-demo:<desk>` in localStorage. Only what the user did is saved and can be undone, not what
the code did.

## Windows

The pop-out button opens the same page in a new window, so the code runs once in each. `shell.isChild` says which one it
is. A popped-out window has no toolbar, shows only its panels, and takes the data of the window that opened it:
all windows show the same prices.

## Data

The data of a desk is plain TypeScript with a `subscribe` function, without a framework and without the DOM. That is why
`node --test` can test it, and why several windows can share it. Random numbers have a fixed seed, so the first picture is
the same after every reload.

To connect real data, replace `createData` in `desk.ts`. The panels only know the functions of that object.
