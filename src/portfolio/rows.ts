/** For the body of a table whose rows can be chosen: up, down, Home and End go through the rows, Enter
 * and Space choose one. Only one row should be a stop for the Tab key. */
export function rowKeys(e: KeyboardEvent): void {
  const rows = [...(e.currentTarget as HTMLTableSectionElement).rows]
  const at = rows.indexOf(e.target as HTMLTableRowElement)
  if (at < 0) return
  const next = { ArrowUp: rows[at - 1], ArrowDown: rows[at + 1], Home: rows[0], End: rows.at(-1) }[e.key]
  if (next) next.focus()
  else if (e.key === 'Enter' || e.key === ' ') rows[at].click()
  else return
  e.preventDefault()
}
