// Drawing entry screens are built from drawing_entry_layout (columns, labels, order, widths per data module and UOM),
// and the order line's Data Module decides which screen opens, as in BITS.
import { useEffect, useState } from 'react'
import { fetchDrawingLayout } from '../../api.js'
import { parseAttributeJson } from '../calc/index.js'

export const FABRICATION = 'FABRICATION'

/** 'Pre-Fabricated', 'prefabricated', 'PREFABRICATED' -> 'PREFABRICATED'; blank -> FABRICATION. */
export function normalizeModule(value) {
  const text = String(value ?? '').toUpperCase().replace(/[^A-Z]/g, '')
  return text || FABRICATION
}

export function lineModule(line) {
  return normalizeModule(line?.dataModule ?? line?.data_module)
}

/** The ui_config entity that stores a data module's entries (attribute_json {"layout":"MODULE_ENTRY","dataModule":...}). */
export function moduleEntityFor(catalog, dataModule) {
  const wanted = normalizeModule(dataModule)
  if (wanted === FABRICATION) return null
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

  useEffect(() => {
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

  return state.key === key ? state : { key, header: [], rows: [], loading: true, error: '' }
}
