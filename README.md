# dockista demos for Vue

Two finance desks built with [dockista](https://github.com/dockista/dockista) and Vue 3: options with their risk, and portfolio management.
All data is simulated in the browser.

**[Try it in the browser](https://dockista.github.io/dockista-vue-demo/)** · [Run it](#run-it) · [What to try](#what-to-try) · [Documentation](docs/README.md) · [dockista](https://github.com/dockista/dockista)

[![CI](https://github.com/dockista/dockista-vue-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/dockista/dockista-vue-demo/actions/workflows/ci.yml)

### Options and risk

[![Options and risk: strategy builder, payoff, volatility smile and scenarios](public/options.webp)](https://dockista.github.io/dockista-vue-demo/options/)

### Portfolio

[![Portfolio: performance, allocation, attribution, risk and cash flows](public/portfolio.webp)](https://dockista.github.io/dockista-vue-demo/portfolio/)

## Run it

```bash
pnpm install
pnpm dev       # http://localhost:5173
pnpm test
pnpm build     # static files in ./dist, for any path on any web server
```

You need Node.js 22.18 or newer and pnpm 10.

## What to try

- Click an ask in the option chain to buy, a bid to sell. The strategy, its payoff and the limits follow.
- Drag the line in the payoff, or move it with the arrow keys. Then let some days pass below it.
- Choose a scenario in the table. The positions show the profit or loss of each contract in it.
- In the portfolio desk, choose a mandate, then type new targets in Rebalance. The trades follow.
- Pop the payoff out into a browser window. It keeps its settings, and follows the strategy in the main window.
- Drag a tab: onto a field of the compass, between two tabs, onto a splitter, or with Shift to let it float.
- Switch between the workspaces. Each one remembers how you arranged it.
- Ctrl+K finds a panel, Ctrl+F7 docks the current one with the arrow keys.

## Use it for your own app

1. Copy `src/shell`. It wires everything dockista can do: windows, workspaces, theme, undo, search, menus.
2. Write a `desk` with your panels and layouts, as in `src/options/desk.ts`.
3. Set your colours in a `theme.css`.

[Add a panel or a desk](docs/add-a-panel.md) shows each step. Working with an AI agent? It finds what it needs in
[AGENTS.md](AGENTS.md).

Besides dockista and Vue there are no runtime dependencies: the charts are drawn on a canvas, the icons are
paths, and the fonts are those of the system.

## License

[MIT](LICENSE)
