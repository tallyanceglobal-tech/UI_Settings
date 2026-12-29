// Mark + BOM drawing entry: which fields each UOM kind uses (the BITS calculation rules).
// Every label shown on screen comes from the DB (ui_config_details.prompt). A field can carry a different
// label per UOM kind in its attribute_json: {"labelByUom": {"METER": "Each Mark Length"}}.
// The labels written below are only used if a field has no prompt in the DB.
import { parseAttributeJson } from '../calc/index.js'

export const HEADER_FIELDS = [
  { key: 'attribute2V', label: 'Building Name', type: 'text' },
  { key: 'drawingNo', label: 'Drawing No', type: 'text', required: true },
  { key: 'drawingReceivedDate', label: 'Drawing Received Date', type: 'date' },
  { key: 'targetDate', label: 'Target Date', type: 'date' },
  { key: 'markNo', label: 'Mark No', type: 'text', required: true, upper: true },
  { key: 'markWeight', label: 'Mark Wgt', computed: true },
  { key: 'markedQty', label: 'Mark Qty', type: 'int', required: true },
  { key: 'totalMarkedWgt', label: 'Total Mark Weight', computed: true },
]

const ITEM_NO = { key: 'attribute1N', label: 'Item No', type: 'int', width: 112 }
const SECTION = { key: 'lineType', label: 'Section Code', type: 'section', width: 140 }
const SECTION_NAME = { key: 'sessionName', label: 'Section Name', computed: true, text: true, width: 136 }
const REMARKS = { key: 'remarks', label: 'Remarks', type: 'text', width: 180 }
const LENGTH_MM = { key: 'lengthMm', label: 'Length (mm)', type: 'number', width: 110 }
const ITEM_QTY_NEW = { key: 'itemQtyNew', label: 'Item Qty', type: 'int', width: 118 }

export const KINDS = {
  WEIGHT: {
    name: 'MT',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      { key: 'width', label: 'Width', type: 'number', placeholder: '1000', width: 112 },
      { key: 'length', label: 'Length', type: 'number', width: 96 },
      { key: 'sessionWeight', label: 'Section Weight', computed: true, width: 100 },
      { key: 'itemWeight', label: 'Item Weight', computed: true, width: 92 },
      { key: 'itemQty', label: 'Item Qty', type: 'int', width: 100 },
      { key: 'totalItemWeight', label: 'Total Item Weight', computed: true, width: 124 },
    ],
    totalKey: 'totalItemWeight',
    unit: 'MT',
  },
  METER: {
    name: 'Meter',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      LENGTH_MM,
      ITEM_QTY_NEW,
      { key: 'totalLengthMtr', label: 'Total Length (MTR)', computed: true, width: 140 },
      REMARKS,
    ],
    totalKey: 'totalLengthMtr',
    unit: 'MTR',
  },
  INCH: {
    name: 'Inch Meter',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      LENGTH_MM,
      { key: 'diaMm', label: 'Dia (mm)', type: 'number', width: 100 },
      ITEM_QTY_NEW,
      { key: 'totalLengthMtr', label: 'Total (INM)', computed: true, width: 130 },
      REMARKS,
    ],
    totalKey: 'totalLengthMtr',
    unit: 'INM',
  },
  SQM: {
    name: 'Square Meter',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      LENGTH_MM,
      { key: 'widthMm', label: 'Width (mm)', type: 'number', width: 100 },
      ITEM_QTY_NEW,
      { key: 'totalLengthMtr', label: 'Total (SQM)', computed: true, width: 130 },
      REMARKS,
    ],
    totalKey: 'totalLengthMtr',
    unit: 'SQM',
  },
  CUM: {
    name: 'Cubic Meter',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      LENGTH_MM,
      { key: 'widthMm', label: 'Width (mm)', type: 'number', width: 100 },
      { key: 'heightMm', label: 'Height (mm)', type: 'number', width: 100 },
      ITEM_QTY_NEW,
      { key: 'totalLengthMtr', label: 'Total (CUM)', computed: true, width: 130 },
      REMARKS,
    ],
    totalKey: 'totalLengthMtr',
    unit: 'CUM',
  },
  EACH: {
    name: 'Numbers',
    bom: [
      ITEM_NO,
      SECTION,
      SECTION_NAME,
      ITEM_QTY_NEW,
      { key: 'qty', label: 'Qty', type: 'int', width: 90 },
      { key: 'totalLengthMtr', label: 'Total Qty', computed: true, width: 120 },
      REMARKS,
    ],
    totalKey: 'totalLengthMtr',
    unit: 'NOS',
  },
}

export function kindSpec(kind) {
  return KINDS[kind] || KINDS.WEIGHT
}

/** Keys a user types into a BOM row (a row with none of these filled is empty and is not saved). */
export function inputKeys(kind) {
  return kindSpec(kind)
    .bom.filter((col) => !col.computed)
    .map((col) => col.key)
}

/** Label for a field, from the DB: its per-UOM label (attribute_json.labelByUom) if set, else its prompt. */
export function fieldLabel(column, kind, fieldsByName) {
  const field = fieldsByName?.get(column.key)
  const byUom = parseAttributeJson(field?.attributeJson).labelByUom
  if (byUom && typeof byUom === 'object' && byUom[kind]) return String(byUom[kind])
  return field?.prompt || column.label
}
