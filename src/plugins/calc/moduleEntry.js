import { anyFilled, num, round } from './numbers.js'

// Erection / Alignment / Painting / Pre-Fabricated entry row, as in BITS: Total = Mark value x Mark Qty (3 decimals).
export function moduleRowValues(row) {
  if (!anyFilled(row.markWeight, row.markQty)) return { totalMarkWeight: '' }
  return { totalMarkWeight: round(num(row.markWeight) * num(row.markQty), 3) }
}
