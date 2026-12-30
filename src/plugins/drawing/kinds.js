// Fabrication drawing entry: the calculation group of each UOM kind (see plugins/calc/drawingEntry.js).
// Which columns are shown, their labels, order and widths come from the DB table drawing_entry_layout.

/** Values each kind's formula writes, saved with the row even when the column is not shown. */
const OUTPUT_KEYS = {
  WEIGHT: ['sessionName', 'sessionWeight', 'itemWeight', 'totalItemWeight'],
  METER: ['sessionName', 'totalLengthMtr'],
  INCH: ['sessionName', 'totalLengthMtr'],
  SQM: ['sessionName', 'totalLengthMtr'],
  CUM: ['sessionName', 'totalLengthMtr'],
  EACH: ['sessionName', 'totalLengthMtr'],
}

/** Every value a user can type into a BOM row, for any kind (a row with none of them filled is empty). */
const TYPED_KEYS = [
  'attribute1N',
  'lineType',
  'width',
  'length',
  'itemQty',
  'lengthMm',
  'diaMm',
  'widthMm',
  'heightMm',
  'itemQtyNew',
  'qty',
  'remarks',
]

export function inputKeys() {
  return TYPED_KEYS
}

export function outputKeys(kind) {
  return OUTPUT_KEYS[kind] || OUTPUT_KEYS.WEIGHT
}
