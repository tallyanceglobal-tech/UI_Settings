// Section codes for the BOM grid, read once from the Section Code field's lov_api (Line Type Master).
import { apiFetch, apiUrl } from '../../api.js'
import { lovFillFor } from '../calc/index.js'
import { pick } from '../lov/lovApi.js'
import { extractApiMessage } from '../../utils/friendlyError.js'

const cache = new Map()

function listUrl(lovApi) {
  const url = new URL(apiUrl(lovApi))
  ;['search', 'page', 'size'].forEach((param) => url.searchParams.delete(param))
  return url.toString()
}

/**
 * Returns { list: [{ code, name, wgt }], byCode: Map(UPPER code -> entry) }.
 * name and wgt follow the field's lovFill (sessionName / sessionWeight), so another master table can be used by config.
 */
export function loadSectionMaster(field) {
  const lovApi = field?.lovApi
  if (!lovApi) return Promise.resolve({ list: [], byCode: new Map() })
  const url = listUrl(lovApi)
  if (cache.has(url)) return cache.get(url)

  const fill = lovFillFor(field) || {}
  const nameKey = fill.sessionName || 'name'
  const wgtKey = fill.sessionWeight || 'wgt'
  const codeKey = field.lovKey || 'code'

  const request = (async () => {
    const res = await apiFetch(url)
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(extractApiMessage(body, 'Unable to load section codes.'))
    const rows = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : []
    const list = rows
      .map((row) => ({
        code: String(pick(row, codeKey) ?? '').trim(),
        name: pick(row, nameKey) ?? '',
        wgt: pick(row, wgtKey) ?? '',
      }))
      .filter((entry) => entry.code)
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    const byCode = new Map()
    list.forEach((entry) => {
      const key = entry.code.toUpperCase()
      if (!byCode.has(key)) byCode.set(key, entry)
    })
    return { list, byCode }
  })().catch((err) => {
    cache.delete(url)
    throw err
  })
  cache.set(url, request)
  return request
}
