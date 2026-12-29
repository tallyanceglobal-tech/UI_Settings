import { entityApiKey, fetchEntityRecords, updateEntityRecord } from '../../api.js'
import { anyFilled, isBlank, num, round, sameNumber } from './numbers.js'

const KIND_BY_UOM = {
  MTR: 'METER',
  RM: 'METER',
  INM: 'INCH',
  INCH: 'INCH',
  SQM: 'SQM',
  CUM: 'CUM',
  NOS: 'EACH',
  NO: 'EACH',
  EA: 'EACH',
}

const FLAG_BY_KIND = {
  WEIGHT: null,
  METER: 'MTR-Y',
  INCH: 'INM-Y',
  SQM: 'SQM-Y',
  CUM: 'CUM-Y',
}

/** BITS drawingentry_flag for a UOM: MT has none, EA is EACH-Y, NOS/NO is NOS-Y. */
export function drawingFlag(uom) {
  const code = String(uom || 'MT').toUpperCase().trim()
  if (code === 'EA') return 'EACH-Y'
  if (code === 'NOS' || code === 'NO') return 'NOS-Y'
  return FLAG_BY_KIND[uomKind(code)] ?? null
}

export function uomKind(uom) {
  return KIND_BY_UOM[String(uom || 'MT').toUpperCase().trim()] || 'WEIGHT'
}

export function rowValues(values, kind) {
  if (kind === 'WEIGHT') {
    if (!anyFilled(values.width, values.length, values.itemQty)) {
      return { itemWeight: '', totalItemWeight: '' }
    }
    const width = num(values.width) || 1000
    const itemWeight = round((width / 1000) * (num(values.length) / 1000) * num(values.sessionWeight), 3)
    return { itemWeight, totalItemWeight: round(itemWeight * num(values.itemQty), 3) }
  }
  const qty = num(values.itemQtyNew)
  const inputs = {
    METER: [values.lengthMm, values.itemQtyNew],
    INCH: [values.lengthMm, values.diaMm, values.itemQtyNew],
    SQM: [values.lengthMm, values.widthMm, values.itemQtyNew],
    CUM: [values.lengthMm, values.widthMm, values.heightMm, values.itemQtyNew],
    EACH: [values.itemQtyNew, values.qty],
  }[kind]
  if (!anyFilled(...inputs)) return { totalLengthMtr: '' }
  const lengthM = num(values.lengthMm) / 1000
  const total = {
    METER: lengthM * qty,
    INCH: lengthM * (num(values.diaMm) / 25) * qty,
    SQM: lengthM * (num(values.widthMm) / 1000) * qty,
    CUM: lengthM * (num(values.widthMm) / 1000) * (num(values.heightMm) / 1000) * qty,
    EACH: qty * num(values.qty),
  }[kind]
  return { totalLengthMtr: round(total, 3) }
}

export function rowMeasure(row, kind) {
  return num(kind === 'WEIGHT' ? row.totalItemWeight : row.totalLengthMtr)
}

export function markKey(value) {
  return String(value ?? '').trim().toUpperCase()
}

export function idOf(row) {
  return String(row?.lineDrawingEntryId ?? row?.id ?? '')
}

function markSiblings(rows, values, recordId) {
  const mark = markKey(values.markNo)
  if (!mark) return []
  const ownId = String(recordId || '')
  return (rows || []).filter((row) => markKey(row.markNo) === mark && (!ownId || idOf(row) !== ownId))
}

function markTotals(own, siblings, kind, markedQty) {
  const markWeight = round(
    siblings.reduce((sum, row) => sum + rowMeasure(row, kind), rowMeasure(own, kind)),
    3,
  )
  const totals = { markWeight, totalMarkedWgt: round(markWeight * num(markedQty), 3) }
  if (kind !== 'WEIGHT') totals.totalItemWeight = markWeight
  return totals
}

export const drawingEntry = {
  computed: ['itemWeight', 'totalItemWeight', 'totalLengthMtr', 'markWeight', 'totalMarkedWgt'],

  loadKey(values) {
    return isBlank(values.lineId) ? '' : String(values.lineId)
  },

  async load(values, { config }) {
    if (isBlank(values.lineId)) return { rows: [] }
    const rows = await fetchEntityRecords(entityApiKey(config), {
      force: true,
      filterField: 'lineId',
      filterValue: values.lineId,
    })
    return { rows: Array.isArray(rows) ? rows : [] }
  },

  compute(values, { context, data, recordId }) {
    const patch = {}
    const lineUom = context?.line?.uom
    if (isBlank(values.uom) && !isBlank(lineUom)) patch.uom = String(lineUom).toUpperCase().trim()
    if (!isBlank(values.markNo) && values.markNo !== String(values.markNo).toUpperCase()) {
      patch.markNo = String(values.markNo).toUpperCase()
    }
    const merged = { ...values, ...patch }
    const kind = uomKind(merged.uom)
    const own = { ...merged, ...rowValues(merged, kind) }
    const siblings = markSiblings(data?.rows, merged, recordId)
    return { ...patch, ...rowValues(merged, kind), ...markTotals(own, siblings, kind, merged.markedQty) }
  },

  async afterSave(saved, { config, data, recordId }) {
    const savedId = idOf(saved) || String(recordId || '')
    const siblings = markSiblings(data?.rows, saved, savedId)
    if (!siblings.length) return
    const kind = uomKind(saved.uom)
    const shared = {
      markedQty: saved.markedQty,
      markWeight: saved.markWeight,
      totalMarkedWgt: saved.totalMarkedWgt,
    }
    if (kind !== 'WEIGHT') shared.totalItemWeight = saved.totalItemWeight
    const stale = siblings.filter((row) =>
      Object.entries(shared).some(([key, value]) => !sameNumber(row[key], value)),
    )
    await Promise.all(stale.map((row) => updateEntityRecord(entityApiKey(config), idOf(row), shared)))
  },
}
