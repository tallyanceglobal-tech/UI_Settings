import { apiFetch, apiRoot } from '../../api.js'
import { extractApiMessage } from '../../utils/friendlyError.js'

function base() {
  return `${apiRoot()}/production-management`
}

async function call(path, { method = 'GET', params, body } = {}) {
  const query = params
    ? new URLSearchParams(
        Object.entries(params).filter(([, value]) => value != null && String(value).trim() !== ''),
      ).toString()
    : ''
  const res = await apiFetch(`${base()}${path}${query ? `?${query}` : ''}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(extractApiMessage(data, 'Something went wrong. Please try again.'))
  }
  return data
}

export const productionApi = {
  line: (lineId) => call('/line', { params: { lineId } }),
  raNumbers: (lineId, scope) => call('/ra-numbers', { params: { lineId, scope } }),
  records: (lineId, raNo) => call('/records', { params: { lineId, raNo } }),
  deleteRecord: (params) => call('/records', { method: 'DELETE', params }),
  marks: (lineId) => call('/fabrication/marks', { params: { lineId } }),
  bom: (lineId, drawingNo, markNo) => call('/fabrication/bom', { params: { lineId, drawingNo, markNo } }),
  deleteBomRow: (lineId, entryId) =>
    call(`/fabrication/bom/${encodeURIComponent(entryId)}`, { method: 'DELETE', params: { lineId } }),
  submitFabrication: (body) => call('/fabrication/submit', { method: 'POST', body }),
  preview: (body) => call('/fabrication/preview', { method: 'POST', body }),
  sections: (lineId) => call('/fabrication/sections', { params: { lineId, size: 5000 } }),
  pool: (lineId) => call('/stage/pool', { params: { lineId } }),
  submitStage: (body) => call('/stage/submit', { method: 'POST', body }),
}

export function formatCell(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'number') return String(Number(value.toFixed(3)))
  const text = String(value)
  return /^-?\d+\.\d+$/.test(text) ? String(Number(text)) : text
}
