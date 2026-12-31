import { useMemo, useRef, useState } from 'react'
import { SkeletonTable } from '../Skeleton.jsx'
import { useAuth } from '../../auth/AuthContext.jsx'
import { parseAttributeJson } from '../../plugins/calc/index.js'
import { loadExcelJs } from '../../plugins/drawing/excel.js'
import { clearDependentValues } from '../../utils/fieldDependency.js'
import { tenantLabel } from '../../utils/displayNames.js'
import LovPicker from './LovPicker.jsx'
import ReportTable from './ReportTable.jsx'
import { buildColumns, excelValue, isNumeric, sortedFields, totalsLead, valueAt } from './reportColumns.js'
import { getJson, isEmptyValue, today } from './reportApi.js'

function dependencies(field) {
  return String(field.dependentOn || '')
    .split(',')
    .map((part) => part.split(':').map((item) => item.trim()))
    .filter(([parent]) => parent)
    .map(([parent, param]) => ({ parent, param: param || parent }))
}

function initialValues(fields) {
  const values = {}
  fields.forEach((field) => {
    const attrs = parseAttributeJson(field.attributeJson)
    if (String(field.fieldType || '').toUpperCase() === 'DATE' && attrs.defaultToday) values[field.javaName] = today()
  })
  return values
}

function fill(template, labels) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, name) => labels[name] || '')
}

function ReportDocument({ attrs, title, company, filters, nameOfWork, reportDate, table, data, totalLabel, info }) {
  return (
    <div className="report-doc">
      <header className="report-doc-head">
        <h2>{title}</h2>
        {company ? <p>{company}</p> : null}
      </header>
      <dl className="report-doc-info">
        {[...filters, ...info].map((item) => (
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
      <ReportTable
        headerRows={table.headerRows}
        leaves={table.leaves}
        rows={data?.rows || []}
        totals={data?.totals}
        totalLabel={totalLabel}
        emptyText={attrs.emptyText || 'No data available'}
        tableClass="report-doc-table"
      />
      <footer className="report-doc-sign">
        {company ? <div className="report-doc-company">For {company}</div> : null}
        <div className="report-doc-line" />
        <div className="report-doc-signtext">{attrs.signature || 'Authorized Signature'}</div>
      </footer>
    </div>
  )
}

export default function ConfigReport({ tab, onBack }) {
  const attrs = useMemo(() => parseAttributeJson(tab?.attributeJson), [tab])
  const decimals = Number.isFinite(Number(attrs.decimals)) ? Number(attrs.decimals) : 3
  const totalLabel = attrs.totalLabel || 'TOTAL'
  const pageSize = Number(attrs.pageSize) > 0 ? Number(attrs.pageSize) : 50
  const filterFields = useMemo(() => sortedFields(tab, 'FILTER'), [tab])
  const columnFields = useMemo(() => sortedFields(tab, 'COLUMN'), [tab])
  const { tenant } = useAuth()
  const company = attrs.companyName || tenantLabel(tenant) || ''

  const [values, setValues] = useState(() => initialValues(filterFields))
  const [labels, setLabels] = useState({})
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [nameOfWork, setNameOfWork] = useState('')
  const [reportDate, setReportDate] = useState(today())
  const [preview, setPreview] = useState(false)
  const [downloading, setDownloading] = useState('')
  const [page, setPage] = useState(1)
  const docRef = useRef(null)

  const table = useMemo(() => buildColumns(columnFields, data, decimals), [columnFields, data, decimals])
  const rows = useMemo(() => data?.rows || [], [data])
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const shown = rows.slice((page - 1) * pageSize, page * pageSize)

  function pick(field, next, chosen, silent) {
    const label = (chosen || []).map((opt) => opt.label).join(', ')
    setLabels((current) => (current[field.javaName] === label ? current : { ...current, [field.javaName]: label }))
    if (silent) return
    setValues((current) => clearDependentValues({ ...current, [field.javaName]: next }, filterFields, field.javaName))
    setData(null)
    setError('')
  }

  function setPlain(field, next) {
    setValues((current) => clearDependentValues({ ...current, [field.javaName]: next }, filterFields, field.javaName))
    setLabels((current) => ({ ...current, [field.javaName]: next }))
    setData(null)
    setError('')
  }

  function lovParams(field) {
    const fieldAttrs = parseAttributeJson(field.attributeJson)
    const params = { ...(fieldAttrs.lovParams || {}) }
    dependencies(field).forEach(({ parent, param }) => {
      if (!isEmptyValue(values[parent])) params[param] = values[parent]
    })
    return params
  }

  function waiting(field) {
    const fieldAttrs = parseAttributeJson(field.attributeJson)
    if (!fieldAttrs.requireParent) return ''
    const missing = dependencies(field)
      .filter(({ parent }) => isEmptyValue(values[parent]))
      .map(({ parent }) => filterFields.find((item) => item.javaName === parent)?.prompt || parent)
    return missing.length ? `Select ${missing.join(' and ').toLowerCase()} first` : ''
  }

  const ready = filterFields.every((field) => field.required !== 'Y' || !isEmptyValue(values[field.javaName]))

  async function search() {
    if (!ready || !attrs.api) return
    setBusy(true)
    setError('')
    setPage(1)
    try {
      const params = { ...(attrs.params || {}) }
      if (attrs.markTotals != null) params.markTotals = attrs.markTotals
      filterFields.forEach((field) => {
        const fieldAttrs = parseAttributeJson(field.attributeJson)
        if (fieldAttrs.send === false) return
        const value = values[field.javaName]
        if (!isEmptyValue(value)) params[fieldAttrs.param || field.javaName] = value
      })
      setData(await getJson(attrs.api, params))
    } catch (err) {
      setData(null)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function clear() {
    setValues(initialValues(filterFields))
    setLabels({})
    setData(null)
    setError('')
    setNameOfWork('')
    setReportDate(today())
    setPage(1)
  }

  const activeFilters = filterFields
    .filter((field) => !isEmptyValue(values[field.javaName]))
    .map((field) => {
      const fieldAttrs = parseAttributeJson(field.attributeJson)
      const value = values[field.javaName]
      return {
        label: fieldAttrs.reportLabel || field.prompt,
        value: labels[field.javaName] || (Array.isArray(value) ? value.join(', ') : String(value)),
      }
    })

  const info = (Array.isArray(attrs.info) ? attrs.info : [])
    .filter((item) => data && data[item.key] != null && data[item.key] !== '')
    .map((item) => ({ label: item.label, value: `${data[item.key]}${item.suffix || ''}` }))

  const notes = (Array.isArray(attrs.notes) ? attrs.notes : []).filter(
    (item) => data && data[item.key] === item.equals && item.text,
  )

  const title = fill(attrs.title || tab?.prompt || 'Report', labels).replace(/\s+/g, ' ').trim()
  const fileBase = `${String(attrs.fileName || tab?.tabName || 'Report').replace(/[^\w-]+/g, '-')}-${reportDate}`
  const landscape = (attrs.orientation || (table.leaves.length > 9 ? 'landscape' : 'portrait')) === 'landscape'

  async function downloadPdf() {
    const node = docRef.current
    if (!node) return
    setDownloading('pdf')
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
      const canvas = await html2canvas(node, { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false })
      const image = canvas.toDataURL('image/png')
      const pdf = new jsPDF(landscape ? 'l' : 'p', 'mm', 'a4')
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
      const width = Math.max(table.leaves.length, 1)
      const addLine = (text, bold = false) => {
        const row = ws.addRow([text])
        ws.mergeCells(row.number, 1, row.number, width)
        row.font = { bold }
        return row
      }
      const head = addLine(title, true)
      head.font = { bold: true, size: 14 }
      head.alignment = { horizontal: 'center' }
      if (company) addLine(company).alignment = { horizontal: 'center' }
      ;[...activeFilters, ...info].forEach((item) => addLine(`${item.label}: ${item.value}`))
      addLine(`${attrs.nameOfWorkLabel || 'Name of Work'}: ${nameOfWork || attrs.nameOfWork || ''}`)
      addLine(`${attrs.dateLabel || 'Date'}: ${reportDate}`)
      ws.addRow([])
      const start = ws.rowCount + 1
      const taken = new Set()
      table.headerRows.forEach((cells, level) => {
        const rowNumber = start + level
        let col = 1
        cells.forEach((cell) => {
          while (taken.has(`${rowNumber}:${col}`)) col += 1
          const target = ws.getCell(rowNumber, col)
          target.value = cell.label
          const lastRow = rowNumber + cell.rowSpan - 1
          const lastCol = col + cell.colSpan - 1
          if (lastRow > rowNumber || lastCol > col) ws.mergeCells(rowNumber, col, lastRow, lastCol)
          for (let r = rowNumber; r <= lastRow; r += 1) {
            for (let c = col; c <= lastCol; c += 1) taken.add(`${r}:${c}`)
          }
          col = lastCol + 1
        })
      })
      for (let r = start; r < start + table.headerRows.length; r += 1) {
        for (let c = 1; c <= width; c += 1) {
          const cell = ws.getCell(r, c)
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5BB5' } }
          cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }
          cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
        }
      }
      const numFmt = (col) => (col.format === 'int' ? '0' : (col.decimals ?? decimals) > 0 ? `0.${'0'.repeat(col.decimals ?? decimals)}` : '0')
      rows.forEach((row) => {
        const line = ws.addRow(table.leaves.map((col) => excelValue(col, valueAt(row, col.path))))
        table.leaves.forEach((col, index) => {
          if (isNumeric(col)) line.getCell(index + 1).numFmt = numFmt(col)
        })
        if (row._type) line.font = { bold: true }
      })
      if (rows.length && data.totals) {
        const lead = totalsLead(table.leaves, data.totals)
        const totals = ws.addRow(
          table.leaves.map((col, index) => {
            if (index === 0) return totalLabel
            if (index < lead) return ''
            return excelValue(col, valueAt(data.totals, col.path))
          }),
        )
        totals.font = { bold: true }
        if (lead > 1) ws.mergeCells(totals.number, 1, totals.number, lead)
        table.leaves.forEach((col, index) => {
          if (isNumeric(col)) totals.getCell(index + 1).numFmt = numFmt(col)
        })
      }
      ws.columns.forEach((column, index) => {
        const col = table.leaves[index]
        column.width = col && isNumeric(col) ? 14 : 22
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

  return (
    <div className="report">
      <div className="report-bar">
        <button type="button" className="btn ghost" onClick={onBack}>
          ← Back to reports
        </button>
        <h2>{tab?.prompt || tab?.tabName}</h2>
      </div>

      <form
        className="prod-filters report-filters"
        onSubmit={(event) => {
          event.preventDefault()
          search()
        }}
      >
        <div className="prod-filter-fields">
          {filterFields.map((field) => {
            const fieldAttrs = parseAttributeJson(field.attributeJson)
            const key = field.configDetailsId || field.javaName
            if (String(field.fieldType || '').toUpperCase() === 'DATE') {
              return (
                <label key={key} className="field">
                  <span className="field-label">
                    {field.prompt}
                    {field.required === 'Y' ? <em aria-hidden="true">*</em> : null}
                  </span>
                  <input
                    type="date"
                    name={field.javaName}
                    className="field-control"
                    value={values[field.javaName] || ''}
                    onChange={(event) => setPlain(field, event.target.value)}
                  />
                </label>
              )
            }
            const hint = waiting(field)
            return (
              <LovPicker
                key={key}
                field={field}
                params={lovParams(field)}
                value={values[field.javaName]}
                multiple={Boolean(fieldAttrs.multiple)}
                selectAll={Boolean(fieldAttrs.selectAll)}
                autoSelect={Boolean(fieldAttrs.autoSelect)}
                disabled={Boolean(hint)}
                hint={hint}
                onChange={(next, chosen, silent) => pick(field, next, chosen, silent)}
              />
            )
          })}
        </div>
        <div className="prod-filter-actions">
          <button type="submit" className="btn primary" disabled={!ready || busy}>
            {busy ? 'Loading…' : 'Search'}
          </button>
          {data || activeFilters.length ? (
            <button type="button" className="btn ghost" onClick={clear}>
              Clear
            </button>
          ) : null}
          {data && rows.length ? (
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

      {data && (activeFilters.length || info.length) ? (
        <div className="report-chips">
          {[...activeFilters, ...info].map((item) => (
            <span key={item.label} className="prod-chip">
              <b>{item.label}:</b> {item.value}
            </span>
          ))}
        </div>
      ) : null}

      {notes.map((item) => (
        <div key={item.text} className="state report-note">
          {item.text}
        </div>
      ))}

      {busy ? <SkeletonTable cols={Math.min(Math.max(table.leaves.length, 6), 10)} rows={6} label="Loading report" /> : null}
      {data && !busy ? (
        <>
          <div className="report-title-line">
            <h3>{title}</h3>
            <span className="prod-muted">
              {rows.length} {rows.length === 1 ? 'row' : 'rows'}
            </span>
          </div>
          <div className="entity-grid-scroll report-table-wrap">
            <ReportTable
              headerRows={table.headerRows}
              leaves={table.leaves}
              rows={shown}
              offset={(page - 1) * pageSize}
              totals={page === pages ? data.totals : null}
              totalLabel={totalLabel}
              emptyText={attrs.emptyText || 'No data available for these filters.'}
              tableClass="entity-grid prod-grid report-table"
            />
          </div>
          {pages > 1 ? (
            <div className="report-pager">
              <button type="button" className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span>
                Page {page} of {pages}
              </span>
              <button type="button" className="btn ghost" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          ) : null}
          {rows.length ? (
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
          <div className={`report-modal-card${landscape ? ' is-wide' : ''}`}>
            <div className="report-modal-actions">
              <button type="button" className="btn primary" disabled={Boolean(downloading)} onClick={downloadPdf}>
                {downloading === 'pdf' ? 'Preparing…' : 'Download PDF'}
              </button>
              <button type="button" className="btn ghost" onClick={() => setPreview(false)}>
                Close
              </button>
            </div>
            <div ref={docRef} className={`report-doc-frame${landscape ? ' is-wide' : ''}`}>
              <ReportDocument
                attrs={attrs}
                title={title}
                company={company}
                filters={activeFilters}
                info={info}
                nameOfWork={nameOfWork}
                reportDate={reportDate}
                table={table}
                data={data}
                totalLabel={totalLabel}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
