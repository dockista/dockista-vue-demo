import { computed, shallowRef, triggerRef } from 'vue'
import { accordion } from '@dockista/dom'
import type { LayoutConfig, PanelNodeConfig, StackNodeConfig } from '@dockista/core'
import { num } from '../shell/format'
import { createShell } from '../shell/shell'
import type { PanelInfo } from '../shell/shell'
import { createMarket } from './market'
import type { Position, Underlying } from './market'

export const PANELS = {
  underlyings: { title: 'Underlyings', icon: 'list' },
  chain: { title: 'Option chain', icon: 'book' },
  strategy: { title: 'Strategy', icon: 'ticket' },
  payoff: { title: 'Payoff', icon: 'line' },
  greeks: { title: 'Greeks', icon: 'signal' },
  smile: { title: 'Smile', icon: 'surface' },
  term: { title: 'Term structure', icon: 'clock' },
  surface: { title: 'Surface', icon: 'layers' },
  scenarios: { title: 'Scenarios', icon: 'grid' },
  positions: { title: 'Positions', icon: 'wallet' },
  limits: { title: 'Limits', icon: 'shield' },
} satisfies Record<string, PanelInfo>
export type PanelType = keyof typeof PANELS

const panel = (type: PanelType, extra: Partial<PanelNodeConfig> = {}): PanelNodeConfig => ({ type: 'panel', id: type, panelType: type, ...PANELS[type], ...extra })
const stack = (types: (PanelType | PanelNodeConfig)[], extra: Partial<StackNodeConfig> = {}): StackNodeConfig =>
  ({ type: 'stack', children: types.map((t) => (typeof t === 'string' ? panel(t) : t)), ...extra })
/** The three views of volatility, as one group of tabs. */
const volatility = (types: PanelType[]): StackNodeConfig =>
  stack(types.map((t) => panel(t, { groupId: 'volatility' })), { groups: [{ id: 'volatility', title: 'Volatility', color: 'var(--accent)' }] })

const workspaces: Record<string, LayoutConfig> = {
  Chain: {
    root: {
      type: 'row', sizes: [{ size: 268, unit: 'px' }, 1, { size: 372, unit: 'px' }],
      children: [
        { type: 'column', sizes: [5, 3], children: [stack(['underlyings'], { snap: true }), stack(['term'], { snap: true })] },
        stack([panel('chain', { pinned: true }), 'positions'], { fill: true }),
        { type: 'column', sizes: [8, 5], children: [stack(['strategy']), stack(['payoff'], { snap: true })] },
      ],
    },
    edges: { right: { size: 440, collapsed: true, autoHide: true, stack: stack(['surface', 'scenarios', 'limits']) } },
  },
  Strategy: {
    root: {
      type: 'row', sizes: [{ size: 372, unit: 'px' }, 1],
      children: [
        { type: 'column', sizes: [5, 4], children: [stack(['strategy']), stack(['underlyings'], { snap: true })] },
        { type: 'column', sizes: [5, 4], children: [stack(['payoff'], { fill: true }), { type: 'row', sizes: [4, 5], children: [volatility(['smile', 'term', 'surface']), stack([panel('scenarios', { panelState: { scope: 'Strategy' } })])] }] },
      ],
    },
    floating: [{ x: 8, y: 44, anchorX: 'right', width: 408, height: 186, root: stack([panel('greeks', { panelState: { scope: 'Strategy' } })]) }],
  },
  Risk: {
    root: {
      type: 'row', sizes: [1, { size: 452, unit: 'px' }],
      children: [
        { type: 'column', sizes: [1, 1], children: [stack([panel('positions', { pinned: true }), 'chain'], { fill: true }), { type: 'row', sizes: [5, 4], children: [stack(['scenarios']), volatility(['surface', 'smile', 'term'])] }] },
        stack(['limits', 'greeks'], { mode: 'accordion', open: ['limits', 'greeks'] }),
      ],
    },
  },
}

export const shell = createShell({
  id: 'options', panels: PANELS, workspaces, theme: 'dark', features: [accordion()],
  createData() {
    const market = createMarket()
    market.start()
    return market
  },
})

/** The market. What reads `live.value` runs again with every step of it. */
export const live = shallowRef(shell.data)
const stop = shell.data.subscribe(() => triggerRef(live))
// The market lives in the main window. It must not call into one that is gone.
if (shell.isChild) window.addEventListener('pagehide', stop)

export const selected = computed(() => live.value.selected())
/** The selected underlying. A copy, because the market changes its own in place and Vue would not see that. */
export const underlying = computed(() => ({ ...live.value.get(selected.value.symbol) }))

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
/** +1.2M, −340.0K. Always with one digit after the point, so that columns line up. */
export const money = (value: number): string => compact.format(value).replace('-', '−')
export const strikeText = (u: Underlying, strike: number): string => num(strike, u.step % 1 ? 1 : 0)
export const priceText = (u: Underlying, price: number): string => num(price, u.isIndex ? 1 : 2)
/** 5,300 call 8 Jan */
export const contractText = ({ symbol, kind, strike, expiry }: Pick<Position, 'symbol' | 'kind' | 'strike' | 'expiry'>): string =>
  kind === 'shares' ? (shell.data.get(symbol).isIndex ? 'Index units' : 'Shares') : `${num(strike, strike % 1 ? 1 : 0)} ${kind} ${shell.data.expiries[expiry].label}`
