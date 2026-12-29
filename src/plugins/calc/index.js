import { drawingEntry } from './drawingEntry.js'
import { orderHeader } from './orderHeader.js'
import { orderLine } from './orderLine.js'

const CALCULATORS = {
  ORDER_HEADER: orderHeader,
  ORDER_LINE: orderLine,
  DRAWING_ENTRY: drawingEntry,
}

export function parseAttributeJson(value) {
  if (!value) return {}
  if (typeof value === 'object') return value
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function calculatorFor(config) {
  const name = String(parseAttributeJson(config?.attributeJson).calc || '').trim().toUpperCase()
  return CALCULATORS[name] || null
}

export function lovFillFor(field) {
  const fill = parseAttributeJson(field?.attributeJson).lovFill
  return fill && typeof fill === 'object' ? fill : null
}
