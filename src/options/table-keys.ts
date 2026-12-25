/** Arrow keys, Home and End between the buttons of a table. Only one of them should be a stop for the
 * Tab key. */
export function moveInTable(e: KeyboardEvent): void {
  const rows = [...(e.currentTarget as HTMLTableElement).rows].map((row) => [...row.querySelectorAll<HTMLElement>('td button')]).filter((r) => r.length > 0)
  const r = rows.findIndex((row) => row.includes(e.target as HTMLElement))
  if (r < 0) return
  const c = rows[r].indexOf(e.target as HTMLElement)
  const next = {
    ArrowUp: rows[r - 1]?.[c], ArrowDown: rows[r + 1]?.[c], ArrowLeft: rows[r][c - 1], ArrowRight: rows[r][c + 1], Home: rows[r][0], End: rows[r].at(-1),
  }[e.key]
  if (!next) return
  e.preventDefault()
  next.focus()
}
