// Sentences for the client, with the figures of the selected mandate and period.
import { num, signed } from '../shell/format'
import type { Book } from './data/book'
import { DAYS, LAST, startOf } from './data/market'
import type { Period } from './data/market'
import { dateText, euros } from './desk'

const IN_WORDS: Record<Period, string> = { '1M': 'Over the last month', '3M': 'Over the last three months', YTD: 'Since the start of the year', '1Y': 'Over the last twelve months', '3Y': 'Over the last three years' }
const share = (value: number, digits = 1) => `${num(Math.abs(value) * 100, digits)} %`

export const SENTENCES: Record<string, (book: Book) => string> = {
  Performance(book) {
    const { index, benchmark } = book.selected()
    const start = startOf(book.period())
    const own = index[LAST] / index[start] - 1
    const ahead = own - (benchmark[LAST] / benchmark[start] - 1)
    return `${IN_WORDS[book.period()]}, your portfolio ${own < 0 ? 'lost' : 'gained'} ${share(own)}. ${Math.abs(ahead) < 0.0005 ? 'The benchmark did the same.' : `That is ${num(Math.abs(ahead) * 100, 1)} percentage points ${ahead < 0 ? 'less' : 'more'} than the benchmark.`}`
  },
  Drivers(book) {
    const list = book.selected().positions.map((p) => ({ name: p.instrument.name, points: book.contribution(p) * 100 })).sort((a, b) => b.points - a.points)
    const [best, second, worst] = [list[0], list[1], list.at(-1)!]
    return `${best.name} (${signed(best.points)} points) and ${second.name} (${signed(second.points)}) helped most, while ${worst.name} ${worst.points < 0 ? 'cost' : 'added only'} ${num(Math.abs(worst.points))} points.`
  },
  Allocation(book) {
    const [equities] = book.limits()
    const target = book.selected().targets.Equities
    const drift = equities.used - target
    return `Equities now make up ${share(equities.used)} of the portfolio, ${num(Math.abs(drift) * 100, 1)} points ${drift < 0 ? 'below' : 'above'} the agreed ${share(target, 0)}.`
  },
  Risk(book) {
    const loss = book.limits().find((l) => l.name === 'Value at risk')!.used * book.selected().mandate.value
    return `On 19 of 20 trading days of the past year, the portfolio did not lose more than ${euros(loss)}.`
  },
  Payments(book) {
    const next = book.selected().calendar.find((e) => e.kind === 'Client')
    return next ? `Our plan includes the ${next.amount < 0 ? 'withdrawal' : 'deposit'} of ${euros(Math.abs(next.amount))} on ${dateText(next.date)}${next.amount < 0 ? ` for ${next.text.toLowerCase()}` : ''}.` : 'No payments are planned at the moment.'
  },
}

export function letter(book: Book): string {
  const [equities] = book.limits()
  const isFar = Math.abs(equities.used - book.selected().targets.Equities) > 0.03
  return `Dear members of the committee,

here is where your portfolio stands on ${dateText(DAYS[LAST])}.

${SENTENCES.Performance(book)} ${SENTENCES.Drivers(book)}

${SENTENCES.Allocation(book)} ${isFar ? 'We propose to bring the portfolio back to its targets, and will send you the trades for approval.' : 'We see no need to act.'}

${SENTENCES.Payments(book)}

With kind regards`
}
