// Pure helpers for the Mark + BOM drawing entry (no React), so they can be tested on their own.
import { idOf, markKey, rowMeasure, rowValues } from '../calc/drawingEntry.js'
import { isBlank, num, round } from '../calc/numbers.js'
import { inputKeys, outputKeys } from './kinds.js'

let seq = 0
export function newRowKey() {
  seq += 1
  return `r${Date.now().toString(36)}${seq}`
}

const ROW_FIELDS = [
  'attribute1N',
  'lineType',
  'sessionName',
  'sessionWeight',
  'width',
  'length',
  'itemQty',
  'itemWeight',
  'totalItemWeight',
  'lengthMm',
  'diaMm',
  'widthMm',
  'heightMm',
  'itemQtyNew',
  'qty',
  'totalLengthMtr',
  'remarks',
]

export const HEADER_KEYS = [
  'attribute2V',
  'drawingNo',
  'drawingReceivedDate',
  'targetDate',
  'markNo',
  'markedQty',
  'version',
]

const FILE_KEYS = ['fileName', 'fileType', 'attachedFileName', 'attachedFilePath', 'fileUrl']

function text(value) {
  return value == null ? '' : String(value)
}

function dateText(value) {
  const match = text(value).match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

export function emptyRow() {
  const row = { key: newRowKey(), id: '' }
  ROW_FIELDS.forEach((key) => {
    row[key] = ''
  })
  return row
}

export function emptyHeader() {
  return {
    attribute2V: '',
    drawingNo: '',
    drawingReceivedDate: '',
    targetDate: '',
    markNo: '',
    markedQty: '',
    version: '',
  }
}

/** Editor row from a saved database row. */
export function fromDbRow(dbRow) {
  const row = { key: newRowKey(), id: idOf(dbRow) }
  ROW_FIELDS.forEach((key) => {
    row[key] = text(dbRow?.[key])
  })
  return row
}

export function headerFromDbRow(dbRow) {
  return {
    attribute2V: text(dbRow?.attribute2V),
    drawingNo: text(dbRow?.drawingNo),
    drawingReceivedDate: dateText(dbRow?.drawingReceivedDate),
    targetDate: dateText(dbRow?.targetDate),
    markNo: text(dbRow?.markNo).toUpperCase(),
    markedQty: text(dbRow?.markedQty),
    version: text(dbRow?.version),
  }
}

export function fileFromDbRow(dbRow) {
  if (!dbRow || isBlank(dbRow.fileUrl)) return null
  const file = {}
  FILE_KEYS.forEach((key) => {
    file[key] = text(dbRow[key])
  })
  return file
}

/** Recalculate a row's computed cells (item weight / total length) after an input changed. */
export function computeRow(row, kind) {
  return { ...row, ...rowValues(row, kind) }
}

export function isRowEmpty(row) {
  return inputKeys().every((key) => isBlank(row[key]))
}

export function markTotals(rows, kind, markedQty) {
  const markWeight = round(
    rows.reduce((sum, row) => (isRowEmpty(row, kind) ? sum : sum + rowMeasure(row, kind)), 0),
    3,
  )
  return { markWeight, totalMarkedWgt: round(markWeight * num(markedQty), 3) }
}

/** Apply a section master entry ({ code, name, wgt }) to a row; unknown code clears name and weight. */
export function applySection(row, code, master) {
  const entry = master?.get(String(code || '').trim().toUpperCase())
  return {
    ...row,
    lineType: entry ? entry.code : code,
    sessionName: entry ? text(entry.name) : '',
    sessionWeight: entry ? text(entry.wgt) : '',
  }
}

/** Rows from an Excel import or a copied mark; section name and weight come from the master when the code is known. */
export function rowsFromValues(values, kind, master) {
  return values.map((value) => {
    let row = { ...emptyRow(), ...Object.fromEntries(ROW_FIELDS.map((key) => [key, text(value[key])])) }
    row.id = ''
    const entry = master?.get(String(row.lineType || '').trim().toUpperCase())
    if (entry) row = applySection(row, row.lineType, master)
    if (kind === 'WEIGHT' && isBlank(row.width)) row.width = '1000'
    return computeRow(row, kind)
  })
}

/**
 * Check the mark before saving, as BITS does. Returns a message or ''.
 * master: Map of known section codes (skipped when empty).
 */
export function validateMark(header, rows, kind, master) {
  if (isBlank(header.drawingNo)) return 'Please enter the Drawing No.'
  if (isBlank(header.markNo)) return 'Please enter the Mark No.'
  const qty = text(header.markedQty).trim()
  if (!/^\d+$/.test(qty) || Number(qty) <= 0) return 'Mark Qty must be a whole number greater than 0.'
  const filled = rows.filter((row) => !isRowEmpty(row, kind))
  if (!filled.length) return 'Please add at least one BOM row.'
  const problems = []
  rows.forEach((row, index) => {
    if (isRowEmpty(row, kind)) return
    const label = `Row ${index + 1}`
    if (!isBlank(row.attribute1N) && !/^\d+$/.test(text(row.attribute1N).trim())) {
      problems.push(`${label}: Item No must be a whole number.`)
    }
    if (isBlank(row.lineType)) {
      problems.push(`${label}: choose a Section Code.`)
    } else if (master?.size && !master.has(text(row.lineType).trim().toUpperCase())) {
      problems.push(`${label}: Section Code "${row.lineType}" is not in the section list.`)
    }
  })
  if (problems.length) {
    const more = problems.length > 5 ? ` (+${problems.length - 5} more)` : ''
    return problems.slice(0, 5).join(' ') + more
  }
  return ''
}

function stripEmpty(values) {
  const out = {}
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined) out[key] = value
  })
  return out
}

/**
 * Bodies for the bulk save. Every row carries the mark header (as BITS stores it) and the mark totals.
 * allowed: Set of javaNames the form can write; other keys are left out.
 */
/**
 * columns: the BOM columns on screen (drawing_entry_layout ROW); headerKeys: the header fields on screen (HEADER).
 */
export function buildSavePayload({ header, rows, kind, base, file, allowed, flag, columns = [], headerKeys = [] }) {
  const totals = markTotals(rows, kind, header.markedQty)
  const shared = {
    ...base,
    attribute2V: header.attribute2V,
    drawingNo: header.drawingNo,
    drawingReceivedDate: header.drawingReceivedDate,
    targetDate: header.targetDate,
    markNo: text(header.markNo).trim().toUpperCase(),
    markedQty: text(header.markedQty).trim(),
    version: isBlank(header.version) ? '1' : header.version,
    markWeight: totals.markWeight,
    totalMarkedWgt: totals.totalMarkedWgt,
    drawingentryFlag: flag ?? '',
    ...(file || {}),
  }
  headerKeys.forEach((key) => {
    if (!(key in shared)) shared[key] = header[key]
  })
  const rowKeys = new Set([...columns.map((col) => col.key), ...outputKeys(kind)])
  const create = []
  const update = []
  rows.forEach((row) => {
    if (isRowEmpty(row, kind)) return
    const computed = computeRow(kind === 'WEIGHT' && isBlank(row.width) ? { ...row, width: '1000' } : row, kind)
    const body = { ...shared }
    rowKeys.forEach((key) => {
      body[key] = computed[key]
    })
    if (kind === 'WEIGHT') body.sessionWeight = computed.sessionWeight
    else body.totalItemWeight = totals.markWeight
    body.attribute1N = text(computed.attribute1N).trim()
    const filtered = Object.fromEntries(
      Object.entries(body).filter(([key]) => !allowed || allowed.has(key)),
    )
    if (row.id) {
      update.push(stripEmpty({ id: row.id, ...filtered }))
    } else {
      const stages = {}
      ;['cuttingStage', 'fitUpStage', 'weldingStage', 'finishingStage'].forEach((key) => {
        if (!allowed || allowed.has(key)) stages[key] = 'N'
      })
      create.push(stripEmpty({ ...filtered, ...stages }))
    }
  })
  return { create, update, totals }
}

/**
 * BITS "Proceed Anyway" for a duplicate mark: add the new quantity and weight onto every existing row of that mark.
 */
export function buildMergePayload({ existing, header, newMarkWeight, allowed }) {
  const addQty = num(header.markedQty)
  return existing.map((row) => {
    const body = {
      id: idOf(row),
      markedQty: String(num(row.markedQty) + addQty),
      totalMarkedWgt: round(num(row.totalMarkedWgt) + newMarkWeight * addQty, 3),
      drawingNo: header.drawingNo || row.drawingNo,
      attribute2V: header.attribute2V || row.attribute2V,
      drawingReceivedDate: header.drawingReceivedDate || dateText(row.drawingReceivedDate),
      targetDate: header.targetDate || dateText(row.targetDate),
    }
    return Object.fromEntries(
      Object.entries(body).filter(([key, value]) => key === 'id' || ((!allowed || allowed.has(key)) && value !== '')),
    )
  })
}

/** Saved rows grouped into marks, newest first, for the marks list. */
export function groupMarks(dbRows, kind) {
  const groups = new Map()
  ;(dbRows || []).forEach((row) => {
    const key = markKey(row.markNo) || '(NO MARK)'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  })
  return [...groups.entries()]
    .map(([mark, items]) => {
      const first = items[0]
      const measure = items.reduce((sum, row) => sum + rowMeasure(row, kind), 0)
      const markedQty = num(first.markedQty)
      const newestId = items.reduce((max, row) => Math.max(max, Number(idOf(row)) || 0), 0)
      return {
        mark,
        openId: idOf(first),
        items: items.length,
        drawingNo: text(first.drawingNo),
        building: text(first.attribute2V),
        markedQty,
        markWeight: round(isBlank(first.markWeight) ? measure : num(first.markWeight), 3),
        totalMarkedWgt: round(isBlank(first.totalMarkedWgt) ? measure * markedQty : num(first.totalMarkedWgt), 3),
        receivedDate: dateText(first.drawingReceivedDate),
        targetDate: dateText(first.targetDate),
        file: fileFromDbRow(items.find((row) => !isBlank(row.fileUrl))),
        rowIds: items.map(idOf),
        newestId,
      }
    })
    .sort((a, b) => b.newestId - a.newestId)
}
