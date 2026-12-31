import { useEffect, useId, useState } from 'react'
import { productionApi } from '../../plugins/production/productionApi.js'

export default function RaNoField({ lineId, value, onChange, label = 'RA No', version = 0, scope = 'ENTRY' }) {
  const listId = useId()
  const [options, setOptions] = useState([])

  useEffect(() => {
    let cancelled = false
    productionApi
      .raNumbers(lineId, scope)
      .then((body) => {
        if (!cancelled) setOptions((body?.data || []).map((row) => row.raNo).filter(Boolean))
      })
      .catch(() => {
        if (!cancelled) setOptions([])
      })
    return () => {
      cancelled = true
    }
  }, [lineId, version, scope])

  return (
    <label className="prod-ra">
      <span className="field-label">
        {label}
        <em aria-hidden="true">*</em>
      </span>
      <input
        className="field-control"
        value={value}
        list={listId}
        maxLength={50}
        placeholder={`Enter ${label}`}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
    </label>
  )
}
