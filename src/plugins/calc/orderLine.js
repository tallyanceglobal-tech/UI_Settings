import { anyFilled, num, round, toFlag } from './numbers.js'

export function parseGstRate(gstSelection) {
  if (!gstSelection) return 0
  const matches = String(gstSelection).match(/(\d+(?:\.\d+)?)/g)
  if (!matches) return 0
  if (gstSelection.includes('CGST') && gstSelection.includes('SGST')) {
    return matches.length >= 2
      ? Number.parseFloat(matches[0]) + Number.parseFloat(matches[1])
      : Number.parseFloat(matches[0]) * 2
  }
  return Number.parseFloat(matches[0])
}

export function lineGst(amountValue, gstSelection, rcmApplicable) {
  const amount = num(amountValue)
  if (rcmApplicable || !gstSelection || !amount) {
    return { gstType: '', subTotal: round(amount, 2), cgstTotal: 0, sgstTotal: 0, totalIncGst: round(amount, 2) }
  }
  const rate = parseGstRate(gstSelection)
  let cgstTotal = 0
  let sgstTotal = 0
  let totalIncGst = amount
  if (gstSelection.includes('CGST') && gstSelection.includes('SGST')) {
    cgstTotal = (amount * (rate / 2)) / 100
    sgstTotal = (amount * (rate / 2)) / 100
    totalIncGst = amount + cgstTotal + sgstTotal
  } else {
    totalIncGst = amount + (amount * rate) / 100
  }
  return {
    gstType: gstSelection,
    subTotal: round(amount, 2),
    cgstTotal: round(cgstTotal, 2),
    sgstTotal: round(sgstTotal, 2),
    totalIncGst: round(totalIncGst, 2),
  }
}

export const orderLine = {
  computed: ['totalPrice', 'gstType', 'subTotal', 'cgstTotal', 'sgstTotal', 'totalIncGst'],
  compute(values, { context }) {
    if (!anyFilled(values.qty, values.unitPrice)) {
      return { totalPrice: '', gstType: '', subTotal: '', cgstTotal: '', sgstTotal: '', totalIncGst: '' }
    }
    const totalPrice = round(num(values.qty) * num(values.unitPrice), 2)
    const header = context?.parent || {}
    return {
      totalPrice,
      ...lineGst(totalPrice, header.gstSelection, toFlag(header.rcmApplicable)),
    }
  },
}
