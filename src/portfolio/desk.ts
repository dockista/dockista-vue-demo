import { shallowRef, triggerRef } from 'vue'
import { accordion } from '@dockista/dom'
import type { LayoutConfig, PanelNodeConfig, StackNodeConfig } from '@dockista/core'
import { num, signed, tone } from '../shell/format'
import { createShell } from '../shell/shell'
import type { PanelInfo } from '../shell/shell'
import type { GroupBy } from './data/attribution'
import { createBook } from './data/book'
import { CLASSES, REGIONS } from './data/market'

export const PANELS = {
  mandates: { title: 'Mandates', icon: 'users' },
  performance: { title: 'Performance', icon: 'line' },
  allocation: { title: 'Allocation', icon: 'layers' },
  holdings: { title: 'Holdings', icon: 'list' },
  holding: { title: 'Holding', icon: 'chart' },
  attribution: { title: 'Attribution', icon: 'signal' },
  risk: { title: 'Risk', icon: 'surface' },
  limits: { title: 'Limits', icon: 'shield' },
  targets: { title: 'Targets', icon: 'grid' },
  trades: { title: 'Trades', icon: 'ticket' },
  cashflows: { title: 'Cash flows', icon: 'clock' },
  notes: { title: 'Client letter', icon: 'news' },
} satisfies Record<string, PanelInfo>
export type PanelType = keyof typeof PANELS

const panel = (type: PanelType, extra: Partial<PanelNodeConfig> = {}): PanelNodeConfig => ({ type: 'panel', id: type, panelType: type, ...PANELS[type], ...extra })
const stack = (types: (PanelType | PanelNodeConfig)[], extra: Partial<StackNodeConfig> = {}): StackNodeConfig =>
  ({ type: 'stack', children: types.map((t) => (typeof t === 'string' ? panel(t) : t)), ...extra })

const workspaces: Record<string, LayoutConfig> = {
  Overview: {
    root: {
      type: 'row', sizes: [{ size: 292, unit: 'px' }, 1, { size: 376, unit: 'px' }],
      children: [
        { type: 'column', sizes: [5, 4], children: [stack(['mandates'], { snap: true }), stack(['limits'], { snap: true })] },
        { type: 'column', sizes: [10, 9], children: [stack([panel('performance', { pinned: true }), 'holdings'], { fill: true }), { type: 'row', sizes: [1, 1], children: [stack(['allocation']), stack(['attribution'])] }] },
        { type: 'column', sizes: [10, 9], children: [stack(['risk'], { snap: true }), stack(['cashflows'], { snap: true })] },
      ],
    },
    edges: { right: { size: 460, collapsed: true, autoHide: true, stack: stack(['notes', 'holding']) } },
  },
  Holdings: {
    root: {
      type: 'row', sizes: [1, { size: 420, unit: 'px' }],
      children: [
        { type: 'column', sizes: [3, 2], children: [stack([panel('holdings', { pinned: true }), 'trades'], { fill: true }), stack(['attribution', 'performance', 'cashflows'])] },
        { type: 'column', sizes: [6, 5], children: [stack(['holding']), stack(['allocation'], { snap: true })] },
      ],
    },
    edges: { left: { size: 310, collapsed: true, autoHide: true, stack: stack(['mandates', 'limits']) } },
  },
  Rebalance: {
    root: {
      type: 'row', sizes: [{ size: 400, unit: 'px' }, 1, { size: 372, unit: 'px' }],
      children: [
        stack(['targets']),
        stack([panel('trades', { pinned: true }), 'holdings'], { fill: true }),
        stack(['limits', 'allocation', 'cashflows'], { mode: 'accordion', open: ['limits', 'allocation'] }),
      ],
    },
    edges: { left: { size: 310, collapsed: true, autoHide: true, stack: stack(['mandates']) } },
  },
  Review: {
    root: {
      type: 'row', sizes: [1, { size: 560, unit: 'px' }],
      children: [
        { type: 'column', sizes: [5, 4], children: [stack(['performance'], { fill: true }), stack(['cashflows', 'attribution', 'allocation'])] },
        stack(['notes']),
      ],
    },
    floating: [{ x: 28, y: 48, anchorX: 'right', anchorY: 'bottom', width: 500, height: 250, root: stack(['risk']) }],
    edges: { left: { size: 310, collapsed: true, autoHide: true, stack: stack(['mandates']) } },
  },
}

export const shell = createShell({ id: 'portfolio', panels: PANELS, workspaces, theme: 'light', features: [accordion()], createData: createBook })

/** The desk. What reads `live.value` runs again when something is selected or changed. */
export const live = shallowRef(shell.data)
const stop = shell.data.subscribe(() => triggerRef(live))
// The data lives in the main window. It must not call into one that is gone.
if (shell.isChild) window.addEventListener('pagehide', stop)

/** The day somebody points at. All charts over time show it. */
export const cursor = shallowRef<number | null>(null)

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** €248.6M. Always with one digit, so that the numbers of a column stand below each other. */
export const euros = (value: number): string => `${value < 0 ? '−' : ''}€${Math.abs(value) < 1000 ? num(Math.abs(value), 0) : compact.format(Math.abs(value))}`
export const signedEuros = (value: number): string => (value > 0 ? '+' : '') + euros(value)
/** For the large serif numbers: there the euro sign would touch the sign before it. */
export const largeSignedEuros = (value: number): string => signedEuros(value).replace('€', '\u200a€')
/** Points, from a share. A value that is shown as zero is neither good nor bad. */
export const points = (value: number): string => signed(value * 100)
export const pointsTone = (value: number): string => (Math.abs(value) < 0.00005 ? '' : tone(value))
/** 14 Mar 2026 */
export const dateText = (day: string, isShort = false): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(isShort ? {} : { year: 'numeric' }), timeZone: 'UTC' })
/** The two ways to look at a portfolio, and the group somebody has chosen in one of them. */
export const VIEWS = { 'Asset class': 'class', Region: 'region' } as const
export type View = keyof typeof VIEWS
export const isChosen = (by: GroupBy, name: string): boolean => live.value.group()?.by === by && live.value.group()?.name === name
export const toggleGroup = (by: GroupBy, name: string): void => live.value.select({ group: isChosen(by, name) ? null : { by, name } })
/** The colour of a group, as the name of a variable. */
export const partOf = (by: GroupBy, name: string): string => `part-${(by === 'class' ? CLASSES : REGIONS as readonly string[]).findIndex((n) => n === name) + 1}`
