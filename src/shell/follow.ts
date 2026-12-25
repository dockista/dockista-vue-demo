import { onScopeDispose, readonly, shallowRef } from 'vue'
import type { ShallowRef } from 'vue'
import { useDockista, usePanel } from '@dockista/vue'
import type { PanelNode } from '@dockista/core'

/** A value from outside of Vue as a ref that follows it. */
export function follow<T>(subscribe: (listener: () => void) => () => void, read: () => T): Readonly<ShallowRef<T>> {
  const value = shallowRef(read())
  onScopeDispose(subscribe(() => { value.value = read() }))
  return readonly(value) as Readonly<ShallowRef<T>>
}

/** What the user has set in a panel. It is kept in the layout, so it goes along when the panel moves
 * to another window. Returns the current values and a function that changes some of them. */
export function usePanelState<T extends object>(defaults: T): [state: Readonly<ShallowRef<T>>, change: (part: Partial<T>) => void] {
  const { engine } = useDockista()
  const { id, setState } = usePanel()
  const read = (): T => ({ ...defaults, ...((engine.findNode(id) as PanelNode | undefined)?.panelState as Partial<T> | null) })
  const state: ShallowRef<T> = shallowRef(read())
  onScopeDispose(engine.subscribe(() => { state.value = read() }))
  return [state, (part) => {
    setState({ ...state.value, ...part })
    // The engine tells its listeners one frame later. That is too late for an input.
    state.value = read()
  }]
}
