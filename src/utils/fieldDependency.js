export function parseDependentOn(dependentOn) {
  if (!dependentOn) return []
  return String(dependentOn)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const optional = part.endsWith('?')
      const [parent, queryParam] = part.replace(/\?$/, '').split(':').map((item) => item.trim())
      return {
        parent,
        queryParam: queryParam || parent,
        optional,
      }
    })
    .filter((item) => item.parent)
}

export function dependencyState(field, values = {}) {
  const deps = parseDependentOn(field?.dependentOn)
  if (!deps.length) {
    return { dependent: false, ready: true, missing: [], params: {} }
  }
  const missing = []
  const params = {}
  for (const dep of deps) {
    const raw = values?.[dep.parent]
    if (raw == null || String(raw).trim() === '') {
      if (!dep.optional) missing.push(dep.parent)
    } else {
      params[dep.queryParam] = String(raw).trim()
    }
  }
  return {
    dependent: true,
    ready: missing.length === 0,
    missing,
    params,
  }
}

export function buildDependentLovApi(lovApi, field, values = {}) {
  if (!lovApi) return lovApi
  const state = dependencyState(field, values)
  if (!state.dependent) return lovApi
  if (!state.ready) return lovApi
  const url = new URL(lovApi, 'http://local.invalid')
  for (const [key, value] of Object.entries(state.params)) {
    url.searchParams.set(key, value)
  }
  return `${url.pathname}${url.search}`
}

export function childFieldsOf(fields, parentJavaName) {
  return (fields || []).filter((field) =>
    parseDependentOn(field?.dependentOn).some((dep) => dep.parent === parentJavaName),
  )
}

export function clearDependentValues(values, fields, changedJavaName) {
  const next = { ...values }
  const queue = [changedJavaName]
  const seen = new Set()
  while (queue.length) {
    const parent = queue.shift()
    if (!parent || seen.has(parent)) continue
    seen.add(parent)
    for (const child of childFieldsOf(fields, parent)) {
      if (!child?.javaName) continue
      next[child.javaName] = ''
      queue.push(child.javaName)
    }
  }
  return next
}

export function missingParentPrompt(field, fields, values = {}) {
  const state = dependencyState(field, values)
  if (!state.dependent || state.ready) return ''
  const labels = state.missing.map((javaName) => {
    const parent = (fields || []).find((item) => item.javaName === javaName)
    return parent?.prompt || javaName
  })
  return `Select ${labels.join(' and ')} first`
}
