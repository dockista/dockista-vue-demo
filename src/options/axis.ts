/** Round values between two ends, about as many as wanted. */
export function ticks(low: number, high: number, count: number): number[] {
  const raw = (high - low) / Math.max(1, count)
  const unit = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= raw * 0.999)!
  const found: number[] = []
  // Multiples of the step and not a running sum, so that zero is really zero.
  for (let i = Math.ceil(low / step); i * step <= high; i++) found.push(i * step)
  return found
}
