// What is paid in and out within the next twelve months.
import type { Mandate } from './mandates.ts'
import { DAYS, LAST, find } from './market.ts'

export type EntryKind = 'Income' | 'Redemption' | 'Client' | 'Fee' | 'Date'
export interface Entry { date: string; text: string; kind: EntryKind; amount: number; id?: string }

/** The next twelve months, as 2027-01. */
export const MONTHS: readonly string[] = Array.from({ length: 12 }, (_, i) => {
  const today = new Date(`${DAYS[LAST]}T00:00:00Z`)
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1 + i, 1)).toISOString().slice(0, 7)
})

/** A payment at a weekend is made on the Monday after it. */
function workingDay(date: string): string {
  const day = new Date(`${date}T00:00:00Z`)
  while (day.getUTCDay() % 6 === 0) day.setUTCDate(day.getUTCDate() + 1)
  return day.toISOString().slice(0, 10)
}

/** 0.35 percent a year, in four parts. */
const FEE = 0.0035 / 4

export function calendar(mandate: Mandate, holdings: readonly { id: string; units: number; value: number }[]): Entry[] {
  const entries: Entry[] = [
    ...mandate.flows.filter((f) => f.date > DAYS[LAST]).map((f): Entry => ({ ...f, kind: 'Client' })),
    ...mandate.dates.map((d): Entry => ({ ...d, kind: 'Date', amount: 0 })),
  ]
  for (const month of MONTHS) {
    const number = Number(month.slice(5))
    for (const { id, units, value } of holdings) {
      const x = find(id)
      if (x.maturity?.startsWith(month)) entries.push({ date: x.maturity, text: `${x.name} is paid back`, kind: 'Redemption', amount: units * 100, id })
      if (!x.months.includes(number) || (x.maturity && month > x.maturity)) continue
      // Always until the 18th: what is due in the month of the last close has then been paid.
      const day = 3 + ((id.charCodeAt(0) * 7 + id.charCodeAt(1) * 3) % 16)
      entries.push({ date: workingDay(`${month}-${String(day).padStart(2, '0')}`), text: x.name, kind: 'Income', amount: (value * x.income) / x.months.length, id })
    }
    if (number % 3 === 1) entries.push({ date: workingDay(`${month}-08`), text: 'Management fee', kind: 'Fee', amount: -mandate.value * FEE })
  }
  return entries.filter((e) => e.date.slice(0, 7) <= MONTHS[11] && e.date.slice(0, 7) >= MONTHS[0]).sort((a, b) => a.date.localeCompare(b.date))
}
