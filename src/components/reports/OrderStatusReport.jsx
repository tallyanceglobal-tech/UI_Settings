import { useMemo, useRef, useState } from 'react'
import { SkeletonTable } from '../Skeleton.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import DynamicField from '../DynamicField.jsx'
import { parseAttributeJson } from '../../plugins/calc/index.js'
import { loadExcelJs } from '../../plugins/drawing/excel.js'
import { clearDependentValues } from '../../utils/fieldDependency.js'
import { tenantLabel } from '../../utils/displayNames.js'
import MultiLovPicker from './MultiLovPicker.jsx'
import { fixed, getJson } from './reportApi.js'

function sortedFields(tab, position) {
  return (tab?.fields || [])
    .filter((field) => field?.javaName && field.visible !== 'N')
    .filter((field) => String(field.fieldPosition || '').toUpperCase() === position)
    .slice()
    .sort((a, b) => Number(a.fieldSeqNo || 0) - Number(b.fieldSeqNo || 0))
}

function today() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function expandColumns(columns, data) {
  const out = []
  columns.forEach((field) => {
    const attrs = parseAttributeJson(field.attributeJson)
    if (attrs.expand) {
      ;(data?.[attrs.expand] || []).forEach((key) => {
        out.push({ key: `${field.javaName}:${key}`, label: key, source: field.javaName, sub: key, number: true })
      })
      return
    }
    out.push({ key: field.javaName, label: field.prompt, source: field.javaName, number: attrs.format === 'number' })
  })
  return out
}

function cellValue(row, col) {
  return col.sub != null ? row?.[col.source]?.[col.sub] : row?.[col.source]
}

function ReportDocument({ attrs, company, filters, nameOfWork, reportDate, columns, data, decimals, totalLabel, lead }) {
  const show = (row, col) => {
    const value = cellValue(row, col)
    if (col.number) return fixed(value ?? 0, decimals)
    return value == null || value === '' ? '-' : String(value)
  }
  return (
    <div className="report-doc">
      <header className="report-doc-head">
        <h2>{attrs.title || 'Report'}</h2>
        {company ? <p>{company}</p> : null}
      </header>
      <dl className="report-doc-info">
        {filters.map((item) => (
          <div key={item.label}>
            <dt>{item.label}:</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
        <div>
          <dt>{attrs.nameOfWorkLabel || 'Name of Work'}:</dt>
          <dd>{nameOfWork || attrs.nameOfWork || ''}</dd>
        </div>
        <div>
          <dt>{attrs.dateLabel || 'Date'}:</dt>
          <dd>{reportDate}</dd>
        </div>
      </dl>
      <table className="report-doc-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(data?.rows || []).length ? (
            <>
              {data.rows.map((row, index) => (
                <tr key={`${row.lineId ?? index}`}>
                  {columns.map((col) => (
                    <td key={col.key}>{show(row, col)}</td>
                  ))}
                </tr>
              ))}
              <tr className="report-total">
                <td colSpan={lead}>{totalLabel}</td>
                {columns.slice(lead).map((col) => (
                  <td key={col.key}>{col.number ? fixed(cellValue(data.totals, col) ?? 0, decimals) : ''}</td>
                ))}
              </tr>
            </>
          ) : (
            <tr>
              <td colSpan={columns.length}>No data available</td>
            </tr>
          )}
        </tbody>
      </table>
      <footer className="report-doc-sign">
        {company ? <div className="report-doc-company">For {company}</div> : null}
        <div className="report-doc-line" />
        <div className="report-doc-signtext">{attrs.signature || 'Authorized Signature'}</div>
      </footer>
    </div>
  )
}

export default function OrderStatusReport({ tab, onBack }) {
  const attrs = parseAttributeJson(tab?.attributeJson)
  const decimals = Number.isFinite(Number(attrs.decimals)) ? Number(attrs.decimals) : 3
  const totalLabel = attrs.totalLabel || 'TOTAL'
  const filterFields = useMemo(() => sortedFields(tab, 'FILTER'), [tab])
  const columnFields = useMemo(() => sortedFields(tab, 'COLUMN'), [tab])
  const { tenant } = useAuth()
  const company = attrs.companyName || tenantLabel(tenant) || ''

  const [values, setValues] = useState({})
  const [labels, setLabels] = useState({})
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [nameOfWork, setNameOfWork] = useState('')
  const [reportDate, setReportDate] = useState(today())
  const [preview, setPreview] = useState(false)
  const [downloading, setDownloading] = useState('')
  const docRef = useRef(null)

  const columns = useMemo(() => expandColumns(columnFields, data), [columnFields, data])
  const lead = Math.max(1, columns.findIndex((col) => col.number))

  function change(name, next, option) {
    setValues((current) => clearDependentValues({ ...current, [name]: next }, filterFields, name))
    setLabels((current) => ({ ...current, [name]: option?.label || '' }))
    setData(null)
  }

  function paramsFor(field) {
    const params = {}
    String(field.dependentOn || '')
      .split(',')
      .map((part) => part.split(':').map((s) => s.trim()))
      .forEach(([parent, param]) => {
        if (parent && values[parent] != null && String(values[parent]).trim() !== '') params[param || parent] = values[parent]
      })
    return params
  }

  const ready = filterFields.every((field) => {
    if (field.required !== 'Y') return true
    const value = values[field.javaName]
    return Array.isArray(value) ? value.length > 0 : String(value ?? '').trim() !== ''
  })

  async function search() {
    if (!ready || !attrs.api) return
    setBusy(true)
    setError('')
    try {
      const params = {}
      filterFields.forEach((field) => {
        const key = parseAttributeJson(field.attributeJson).param || field.javaName
        params[key] = values[field.javaName]
      })
      if (attrs.markTotals != null) params.markTotals = attrs.markTotals
      setData(await getJson(attrs.api, params))
    } catch (err) {
      setData(null)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function clear() {
    setValues({})
    setLabels({})
    setData(null)
    setError('')
    setNameOfWork('')
    setReportDate(today())
  }

  const activeFilters = filterFields
    .map((field) => {
      const attrsField = parseAttributeJson(field.attributeJson)
      let value = ''
      if (attrsField.multiple) {
        const picked = new Set((values[field.javaName] || []).map(String))
        const source = attrsField.resultKey ? data?.[attrsField.resultKey] || [] : []
        value = source
          .filter((item) => picked.has(String(item[field.lovKey])))
          .map((item) => item[field.lovValue] || item[field.lovKey])
          .join(', ')
      } else {
        value = labels[field.javaName] || (attrsField.resultKey ? data?.[attrsField.resultKey] : '') || ''
      }
      return { label: attrsField.reportLabel || field.prompt, value }
    })
    .filter((item) => item.value)

  const fileBase = `${String(attrs.fileName || tab?.tabName || 'Report').replace(/[^\w-]+/g, '-')}-${reportDate}`

  async function downloadPdf() {
    const node = docRef.current
    if (!node) return
    setDownloading('pdf')
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
      const canvas = await html2canvas(node, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false })
      const image = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const width = pageWidth - 20
      const height = (canvas.height * width) / canvas.width
      let left = height
      let position = 10
      pdf.addImage(image, 'PNG', 10, position, width, height)
      left -= pageHeight
      while (left >= 0) {
        position = left - height
        pdf.addPage()
        pdf.addImage(image, 'PNG', 10, position, width, height)
        left -= pageHeight
      }
      pdf.save(`${fileBase}.pdf`)
    } catch (err) {
      setError(err.message || 'Could not create the PDF.')
    } finally {
      setDownloading('')
    }
  }

  async function downloadExcel() {
    if (!data) return
    setDownloading('xlsx')
    try {
      const ExcelJS = await loadExcelJs()
      const wb = new ExcelJS.Workbook()
      wb.creator = 'Tallyance'
      const ws = wb.addWorksheet(String(tab?.tabName || 'Report').slice(0, 31))
      const width = columns.length
      const addLine = (text, bold = false) => {
        const row = ws.addRow([text])
        ws.mergeCells(row.number, 1, row.number, Math.max(width, 1))
        row.font = { bold }
        return row
      }
      const title = addLine(attrs.title || 'Report', true)
      title.font = { bold: true, size: 14 }
      title.alignment = { horizontal: 'center' }
      if (company) addLine(company).alignment = { horizontal: 'center' }
      activeFilters.forEach((item) => addLine(`${item.label}: ${item.value}`))
      addLine(`${attrs.nameOfWorkLabel || 'Name of Work'}: ${nameOfWork || attrs.nameOfWork || ''}`)
      addLine(`${attrs.dateLabel || 'Date'}: ${reportDate}`)
      ws.addRow([])
      const head = ws.addRow(columns.map((col) => col.label))
      head.font = { bold: true }
      head.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } }
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
      })
      const numFmt = decimals > 0 ? `0.${'0'.repeat(decimals)}` : '0'
      ;(data.rows || []).forEach((row) => {
        const line = ws.addRow(
          columns.map((col) => {
            const value = cellValue(row, col)
            return col.number ? Number(fixed(value ?? 0, decimals)) : value ?? ''
          }),
        )
        columns.forEach((col, index) => {
          if (col.number) line.getCell(index + 1).numFmt = numFmt
        })
      })
      if ((data.rows || []).length) {
        const totals = ws.addRow(
          columns.map((col, index) => {
            if (index === 0) return totalLabel
            if (index < lead) return ''
            return col.number ? Number(fixed(cellValue(data.totals, col) ?? 0, decimals)) : ''
          }),
        )
        totals.font = { bold: true }
        if (lead > 1) ws.mergeCells(totals.number, 1, totals.number, lead)
        columns.forEach((col, index) => {
          if (col.number) totals.getCell(index + 1).numFmt = numFmt
        })
      }
      ws.columns.forEach((column, index) => {
        column.width = index < lead ? (index === 0 ? 10 : 28) : 16
      })
      ws.addRow([])
      if (company) addLine(`For ${company}`, true)
      addLine(attrs.signature || 'Authorized Signature')
      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${fileBase}.xlsx`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message || 'Could not create the Excel file.')
    } finally {
      setDownloading('')
    }
  }

  const docProps = { attrs, company, filters: activeFilters, nameOfWork, reportDate, columns, data, decimals, totalLabel, lead }

  return (
    <div className="report">
      <div className="report-bar">
        <button type="button" className="btn ghost" onClick={onBack}>
          ← Back to reports
        </button>
        <h2>{tab?.prompt || tab?.tabName}</h2>
      </div>

      <form
        className="prod-filters"
        onSubmit={(event) => {
          event.preventDefault()
          search()
        }}
      >
        <div className="prod-filter-fields">
          {filterFields.map((field) =>
            parseAttributeJson(field.attributeJson).multiple ? (
              <MultiLovPicker
                key={field.configDetailsId || field.javaName}
                field={field}
                params={paramsFor(field)}
                value={values[field.javaName] || []}
                onChange={(next) => change(field.javaName, next)}
              />
            ) : (
              <DynamicField
                key={field.configDetailsId || field.javaName}
                field={field}
                value={values[field.javaName] ?? ''}
                onChange={(name, next, option) => change(name, next, option)}
                formValues={values}
                formFields={filterFields}
              />
            ),
          )}
        </div>
        <div className="prod-filter-actions">
          <button type="submit" className="btn primary" disabled={!ready || busy}>
            {busy ? 'Loading…' : 'Search'}
          </button>
          {data || Object.keys(values).length ? (
            <button type="button" className="btn ghost" onClick={clear}>
              Clear
            </button>
          ) : null}
          {data && (data.rows || []).length ? (
            <>
              <button type="button" className="btn ghost" onClick={() => setPreview(true)}>
                Preview
              </button>
              <button type="button" className="btn ghost" disabled={Boolean(downloading)} onClick={downloadExcel}>
                {downloading === 'xlsx' ? 'Preparing…' : 'Download Excel'}
              </button>
            </>
          ) : null}
        </div>
      </form>

      {error ? <div className="state error">{error}</div> : null}

      {activeFilters.length && data ? (
        <div className="report-chips">
          {activeFilters.map((item) => (
            <span key={item.label} className="prod-chip">
              <b>{item.label}:</b> {item.value}
            </span>
          ))}
        </div>
      ) : null}

      {busy ? <SkeletonTable cols={9} rows={6} label="Loading report" /> : null}
      {data && !busy ? (
        <>
          <div className="entity-grid-scroll report-table-wrap">
            <table className="entity-grid prod-grid report-table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className={col.number ? 'is-number' : undefined}>
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data.rows || []).length ? (
                  data.rows.map((row, index) => (
                    <tr key={`${row.lineId ?? index}`}>
                      {columns.map((col) => {
                        const value = cellValue(row, col)
                        return (
                          <td key={col.key} className={col.number ? 'is-number' : undefined}>
                            {col.number ? fixed(value ?? 0, decimals) : value == null || value === '' ? '-' : String(value)}
                          </td>
                        )
                      })}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={columns.length} className="prod-muted">
                      No data available for these filters.
                    </td>
                  </tr>
                )}
              </tbody>
              {(data.rows || []).length ? (
                <tfoot>
                  <tr className="report-total">
                    <td colSpan={lead}>{totalLabel}</td>
                    {columns.slice(lead).map((col) => (
                      <td key={col.key} className="is-number">
                        {col.number ? fixed(cellValue(data.totals, col) ?? 0, decimals) : ''}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
          {(data.rows || []).length ? (
            <div className="report-extra">
              <label className="field">
                <span className="field-label">{attrs.nameOfWorkLabel || 'Name of Work'}</span>
                <input
                  className="field-control"
                  value={nameOfWork}
                  placeholder={attrs.nameOfWork || 'Enter work name'}
                  onChange={(event) => setNameOfWork(event.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">{attrs.dateLabel || 'Date'}</span>
                <input
                  type="date"
                  className="field-control"
                  value={reportDate}
                  onChange={(event) => setReportDate(event.target.value)}
                />
              </label>
              <div className="report-sign">
                {company ? <div>For {company}</div> : null}
                <div className="report-doc-line" />
                <small>{attrs.signature || 'Authorized Signature'}</small>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {preview ? (
        <div className="report-modal" role="dialog" aria-modal="true" aria-label="Report preview">
          <div className="report-modal-card">
            <div className="report-modal-actions">
              <button type="button" className="btn primary" disabled={Boolean(downloading)} onClick={downloadPdf}>
                {downloading === 'pdf' ? 'Preparing…' : 'Download PDF'}
              </button>
              <button type="button" className="btn ghost" onClick={() => setPreview(false)}>
                Close
              </button>
            </div>
            <div ref={docRef} className="report-doc-frame">
              <ReportDocument {...docProps} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
