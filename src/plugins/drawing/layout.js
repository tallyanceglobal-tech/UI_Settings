// Drawing entry screens are built from drawing_entry_layout (columns, labels, order, widths per data module and UOM),
// and the order line's Data Module decides which screen opens, as in BITS.
import { useEffect, useState } from 'react'
import { fetchDrawingLayout, fetchLookupValues } from '../../api.js'
import { lookupMap } from '../calc/drawingEntry.js'
import { parseAttributeJson } from '../calc/index.js'

/** 'Pre-Fabricated', 'prefabricated', 'PREFABRICATED' -> 'PREFABRICATED'; blank -> ''. */
export function normalizeModule(value) {
  return String(value ?? '').toUpperCase().replace(/[^A-Z]/g, '')
}

export function lineModule(line) {
  return normalizeModule(line?.dataModule ?? line?.data_module)
}

/** The data module an entity is set up for: attribute_json {"dataModule":"FABRICATION"}. */
export function entityModule(entity) {
  return normalizeModule(parseAttributeJson(entity?.attributeJson).dataModule)
}

/** Values every saved entry of an entity gets: attribute_json {"defaults":{"raNo":"RA.NO"}}. */
export function entityDefaults(entity) {
  const defaults = parseAttributeJson(entity?.attributeJson).defaults
  return defaults && typeof defaults === 'object' && !Array.isArray(defaults) ? defaults : {}
}

/** The ui_config entity that stores a data module's entries (attribute_json {"layout":"MODULE_ENTRY","dataModule":...}). */
export function moduleEntityFor(catalog, dataModule) {
  const wanted = normalizeModule(dataModule)
  if (!wanted) return null
  return (
    (Array.isArray(catalog) ? catalog : []).find((entity) => {
      const attrs = parseAttributeJson(entity?.attributeJson)
      return String(attrs.layout || '').toUpperCase() === 'MODULE_ENTRY' && normalizeModule(attrs.dataModule) === wanted
    }) || null
  )
}

function flag(value) {
  return String(value ?? '').trim().toUpperCase() === 'Y'
}

/** A layout row as a grid / header column. */
export function toColumn(row) {
  const inputType = String(row.inputType || 'text').trim().toLowerCase()
  const computed = inputType.startsWith('computed')
  return {
    key: row.fieldName,
    label: row.label || row.fieldName,
    section: String(row.section || 'ROW').toUpperCase(),
    type: computed ? (inputType === 'computed_text' ? 'text' : 'number') : inputType,
    computed,
    text: inputType === 'computed_text',
    width: Number(row.widthPx) || undefined,
    required: flag(row.requiredFlag),
    upper: flag(row.upperFlag),
    placeholder: row.placeholder || undefined,
  }
}

/** { header, rows, loading, error } for a data module and UOM kind. */
export function useDrawingLayout(dataModule, uomKind) {
  const module = normalizeModule(dataModule)
  const [state, setState] = useState({ key: '', header: [], rows: [], loading: true, error: '' })
  const key = `${module}|${uomKind || ''}`
  const missing = module
    ? ''
    : 'This drawing entry has no data module. Set "dataModule" in its ui_config_entity attribute_json.'

  useEffect(() => {
    if (!module) return undefined
    let cancelled = false
    fetchDrawingLayout(module, uomKind)
      .then((list) => {
        if (cancelled) return
        const columns = list.map(toColumn).filter((col) => col.key)
        setState({
          key,
          header: columns.filter((col) => col.section === 'HEADER'),
          rows: columns.filter((col) => col.section !== 'HEADER'),
          loading: false,
          error: columns.length
            ? ''
            : `No drawing entry columns are set up for ${module}${uomKind ? ` (${uomKind})` : ''}. Add them in drawing_entry_layout.`,
        })
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ key, header: [], rows: [], loading: false, error: err.message || 'Unable to load the drawing entry columns.' })
        }
      })
    return () => {
      cancelled = true
    }
  }, [module, uomKind, key])

  if (missing) return { key, header: [], rows: [], loading: false, error: missing }
  return state.key === key ? state : { key, header: [], rows: [], loading: true, error: '' }
}

// UOM and Data Module lookups (Settings -> Core Lookup). A UOM row's attribute1 is its drawing entry kind
// (WEIGHT, METER, INCH, SQM, CUM, EACH) and attribute2 the BITS drawingentry_flag (MTR-Y, ...).
let setupCache = null

export function loadDrawingSetup() {
  return Promise.all([fetchLookupValues('UOM'), fetchLookupValues('DATA_MODULE')]).then(([uoms, modules]) => {
    setupCache = { uoms: lookupMap(uoms), modules: lookupMap(modules) }
    return setupCache
  })
}

/** { uoms, modules, ready, error }: lookup rows by code. */
export function useDrawingSetup(enabled = true) {
  const [state, setState] = useState(() =>
    setupCache
      ? { ...setupCache, ready: true, error: '' }
      : { uoms: new Map(), modules: new Map(), ready: false, error: '' },
  )
  useEffect(() => {
    if (!enabled) return undefined
    let cancelled = false
    loadDrawingSetup()
      .then((setup) => {
        if (!cancelled) setState({ ...setup, ready: true, error: '' })
      })
      .catch((err) => {
        if (!cancelled) setState((prev) => ({ ...prev, error: err.message || 'Unable to load the UOM list.' }))
      })
    return () => {
      cancelled = true
    }
  }, [enabled])
  return state
}

/** The Data Module's name from the lookup (Erection, Pre-Fabricated, ...), else its code. */
export function moduleName(setup, dataModule) {
  const code = normalizeModule(dataModule)
  for (const [key, row] of setup?.modules || []) {
    if (normalizeModule(key) === code) return row.meaning || key
  }
  return String(dataModule || '')
}
