// Excel template export and import for the drawing entry, with the same headers and formulas as BITS.
// ExcelJS is loaded only when the user exports or imports.
import { saveBlob } from '../../api.js'

const PINK = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC0CB' } }
const TEMPLATE_ROWS = 1000
const MAX_IMPORT_BYTES = 10 * 1024 * 1024

const H = (header, key, extra = {}) => ({ header, key, part: 'header', ...extra })
const B = (header, key, extra = {}) => ({ header, key, part: 'bom', ...extra })
const F = (header, key, formula, part = 'bom') => ({ header, key, part, formula })

const LENGTH_TEMPLATE_HEAD = (measureCol) => [
  H('Building Name', 'attribute2V'),
  H('Drawing No', 'drawingNo'),
  H('Mark No', 'markNo'),
  F('Each Mark Length', 'markWeight', (r) => `IF(ISNUMBER(${measureCol}${r}),${measureCol}${r},"")`, 'header'),
  H('Mark Qty', 'markedQty'),
  F('Total Mark Length', 'totalMarkedWgt', (r) => `IF(AND(ISNUMBER(D${r}),ISNUMBER(E${r})),D${r}*E${r},"")`, 'header'),
  B('Item No', 'attribute1N'),
  B('Section Code', 'lineType'),
  B('Section Name', 'sessionName'),
]

export const TEMPLATES = {
  WEIGHT: {
    sheet: 'ImportTemplate',
    file: 'Drawing_Entry_Data.xlsx',
    columns: [
      H('Building Name', 'attribute2V'),
      H('Drawing No', 'drawingNo'),
      H('Drawing Received Date', 'drawingReceivedDate', { date: true }),
      H('Target Date', 'targetDate', { date: true }),
      H('Mark No', 'markNo'),
      F('Mark Wgt', 'markWeight', (r) => `IF(ISNUMBER(Q${r}),SUM(Q${r}:Q${r}),"")`, 'header'),
      H('Mark Qty', 'markedQty'),
      F('Total Mark Weight', 'totalMarkedWgt', (r) => `IF(AND(ISNUMBER(F${r}),ISNUMBER(G${r})),F${r}*G${r},"")`, 'header'),
      B('Item No', 'attribute1N'),
      B('Section Code', 'lineType'),
      B('Section Name', 'sessionName'),
      B('Width (Default: 1000)', 'width'),
      B('Length', 'length'),
      B('Section Weight', 'sessionWeight'),
      F('Item Weight', 'itemWeight', (r) =>
        `IF(AND(ISNUMBER(M${r}),ISNUMBER(N${r})),(IF(L${r}="",1000,L${r})/1000)*(M${r}/1000)*N${r},"")`),
      B('Item Qty', 'itemQty'),
      F('Total Item Weight', 'totalItemWeight', (r) => `IF(AND(ISNUMBER(O${r}),ISNUMBER(P${r})),O${r}*P${r},"")`),
    ],
  },
  METER: {
    sheet: 'MTR Template',
    file: 'MTR_Entry_Template.xlsx',
    columns: [
      ...LENGTH_TEMPLATE_HEAD('L'),
      B('Length mm', 'lengthMm'),
      B('Item Qty', 'itemQtyNew'),
      F('Total Length', 'totalLengthMtr', (r) => `IF(AND(ISNUMBER(J${r}),ISNUMBER(K${r})),(J${r}/1000)*K${r},"")`),
      B('Remarks', 'remarks'),
    ],
  },
  INCH: {
    sheet: 'INM Template',
    file: 'INM_Entry_Template.xlsx',
    columns: [
      ...LENGTH_TEMPLATE_HEAD('M'),
      B('Length mm', 'lengthMm'),
      B('Dia mm', 'diaMm'),
      B('Item Qty', 'itemQtyNew'),
      F('Total Length', 'totalLengthMtr', (r) =>
        `IF(AND(ISNUMBER(J${r}),ISNUMBER(K${r}),ISNUMBER(L${r})),(J${r}/1000)*(K${r}/25)*L${r},"")`),
      B('Remarks', 'remarks'),
    ],
  },
  SQM: {
    sheet: 'SQM Template',
    file: 'SQM_Entry_Template.xlsx',
    columns: [
      ...LENGTH_TEMPLATE_HEAD('M'),
      B('Length mm', 'lengthMm'),
      B('Width mm', 'widthMm'),
      B('Item Qty', 'itemQtyNew'),
      F('Total Length', 'totalLengthMtr', (r) =>
        `IF(AND(ISNUMBER(J${r}),ISNUMBER(K${r}),ISNUMBER(L${r})),(J${r}/1000)*(K${r}/1000)*L${r},"")`),
      B('Remarks', 'remarks'),
    ],
  },
  CUM: {
    sheet: 'CUM Template',
    file: 'CUM_Entry_Template.xlsx',
    columns: [
      ...LENGTH_TEMPLATE_HEAD('N'),
      B('Length mm', 'lengthMm'),
      B('Width mm', 'widthMm'),
      B('Height mm', 'heightMm'),
      B('Item Qty', 'itemQtyNew'),
      F('Total Length', 'totalLengthMtr', (r) =>
        `IF(AND(ISNUMBER(J${r}),ISNUMBER(K${r}),ISNUMBER(L${r}),ISNUMBER(M${r})),(J${r}/1000)*(K${r}/1000)*(L${r}/1000)*M${r},"")`),
      B('Remarks', 'remarks'),
    ],
  },
  EACH: {
    sheet: 'NOS Template',
    file: 'NOS_EACH_Entry_Template.xlsx',
    columns: [
      H('Building Name', 'attribute2V'),
      H('Drawing No', 'drawingNo'),
      H('Mark No', 'markNo'),
      F('Each Mark Qty', 'markWeight', (r) => `IF(ISNUMBER(L${r}),L${r},"")`, 'header'),
      H('Mark Qty', 'markedQty'),
      F('Total Mark Qty', 'totalMarkedWgt', (r) => `IF(AND(ISNUMBER(D${r}),ISNUMBER(E${r})),D${r}*E${r},"")`, 'header'),
      B('Item No', 'attribute1N'),
      B('Section Code', 'lineType'),
      B('Section Name', 'sessionName'),
      B('Item Qty', 'itemQtyNew'),
      B('Qty', 'qty'),
      F('Total Qty', 'totalLengthMtr', (r) => `IF(AND(ISNUMBER(J${r}),ISNUMBER(K${r})),J${r}*K${r},"")`),
      B('Remarks', 'remarks'),
    ],
  },
}

export function templateFor(kind) {
  return TEMPLATES[kind] || TEMPLATES.WEIGHT
}

export async function loadExcelJs() {
  const mod = await import('exceljs')
  return mod.default || mod
}

function excelValue(value, column) {
  if (value == null || value === '') return null
  if (column.date) {
    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (match) return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  }
  const text = String(value).trim()
  if (text !== '' && /^-?\d+(\.\d+)?$/.test(text)) return Number(text)
  return text
}

/**
 * Download the BITS template for this UOM kind: 1000 rows, formula columns pink and locked.
 * When header/rows are given (an existing mark), they are filled in so the file can be edited and imported again.
 */
export async function exportTemplate(kind, { header = null, rows = [] } = {}) {
  const ExcelJS = await loadExcelJs()
  const template = templateFor(kind)
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Tallyance'
  const ws = wb.addWorksheet(template.sheet, {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { defaultColWidth: 15 },
  })
  ws.columns = template.columns.map((col, index) => ({ header: col.header, key: `c${index + 1}`, width: 20 }))
  const headerRow = ws.getRow(1)
  headerRow.font = { bold: true }
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
  headerRow.height = 22

  const total = Math.max(TEMPLATE_ROWS, rows.length)
  for (let r = 2; r <= total + 1; r += 1) {
    const row = ws.getRow(r)
    const dataRow = rows[r - 2]
    template.columns.forEach((col, index) => {
      const cell = row.getCell(index + 1)
      if (col.formula) {
        cell.value = { formula: col.formula(r), result: null }
        cell.fill = PINK
        cell.protection = { locked: true }
        return
      }
      cell.protection = { locked: false }
      const source = col.part === 'header' ? (r === 2 ? header : null) : dataRow
      const value = source ? excelValue(source[col.key], col) : null
      cell.value = value
      if (col.date && value instanceof Date) cell.numFmt = 'yyyy-mm-dd'
    })
    row.commit()
  }

  await ws.protect('', {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatCells: false,
    formatColumns: true,
    formatRows: false,
    insertRows: false,
    deleteRows: false,
    sort: false,
    autoFilter: false,
  })

  const buffer = await wb.xlsx.writeBuffer()
  saveBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    template.file,
  )
}

function plainValue(value) {
  if (value == null) return ''
  if (value instanceof Date) return value
  if (typeof value === 'object') {
    if ('result' in value) return plainValue(value.result)
    if ('formula' in value || 'sharedFormula' in value) return ''
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text || '').join('')
    if ('text' in value) return String(value.text ?? '')
    if ('error' in value) return ''
  }
  return value
}

function pad(n) {
  return String(n).padStart(2, '0')
}

/** Excel date cell, serial number or text (yyyy-mm-dd, dd-mm-yyyy, dd/mm/yyyy) to yyyy-mm-dd. */
export function toIsoDate(value) {
  if (value == null || value === '') return ''
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`
  }
  if (typeof value === 'number') {
    return toIsoDate(new Date(Math.round((value - 25569) * 86400 * 1000)))
  }
  const text = String(value).trim()
  let match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (match) return `${match[1]}-${pad(match[2])}-${pad(match[3])}`
  match = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  if (match) return `${match[3]}-${pad(match[2])}-${pad(match[1])}`
  return ''
}

function textOf(value) {
  if (value == null) return ''
  if (value instanceof Date) return toIsoDate(value)
  if (typeof value === 'number') return String(Number(value.toFixed(6)))
  return String(value).trim()
}

/**
 * Read an .xlsx made from the template. Returns { header, rows } with the values typed by the user;
 * formula columns are ignored because the screen recalculates them.
 */
export async function parseWorkbook(file, kind) {
  if (!file) throw new Error('Please choose a file first.')
  if (!/\.xlsx$/i.test(file.name)) {
    throw new Error(/\.xls$/i.test(file.name)
      ? 'Old .xls files cannot be read. Open the file in Excel and save it as .xlsx, then import again.'
      : 'Please choose an Excel file (.xlsx).')
  }
  if (file.size > MAX_IMPORT_BYTES) throw new Error('The Excel file must be 10 MB or smaller.')

  const ExcelJS = await loadExcelJs()
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(await file.arrayBuffer())
  } catch {
    throw new Error('This file could not be read as an Excel workbook.')
  }
  const ws = wb.worksheets[0]
  if (!ws) throw new Error('The Excel file has no sheet.')

  const template = templateFor(kind)
  const headerCells = []
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    headerCells[col] = textOf(plainValue(cell.value))
  })
  const positions = new Map()
  headerCells.forEach((text, col) => {
    if (text && !positions.has(text)) positions.set(text, col)
  })
  const missing = template.columns.filter((col) => !positions.has(col.header)).map((col) => col.header)
  if (missing.length) {
    throw new Error(
      `The Excel headers do not match the template. Missing: ${missing.join(', ')}. Use Export to download the right template.`,
    )
  }

  const inputs = template.columns.filter((col) => !col.formula)
  const records = []
  for (let r = 2; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r)
    const record = {}
    let filled = false
    for (const col of inputs) {
      const raw = plainValue(row.getCell(positions.get(col.header)).value)
      const value = col.date ? toIsoDate(raw) : textOf(raw)
      record[col.key] = value
      if (value !== '') filled = true
    }
    if (filled) records.push(record)
  }
  if (!records.length) throw new Error('No data rows were found in the Excel file.')

  const header = {}
  template.columns
    .filter((col) => col.part === 'header' && !col.formula)
    .forEach((col) => {
      header[col.key] = records[0][col.key] ?? ''
    })
  const bomKeys = inputs.filter((col) => col.part === 'bom').map((col) => col.key)
  const rows = records
    .map((record) => Object.fromEntries(bomKeys.map((key) => [key, record[key] ?? ''])))
    .filter((row) => Object.values(row).some((value) => value !== ''))
  if (!rows.length) throw new Error('No BOM rows were found in the Excel file.')
  return { header, rows }
}
