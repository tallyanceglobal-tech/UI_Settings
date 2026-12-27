const TECHNICAL_FALLBACK = 'Please check the form and try again.'

function looksLikeJson(text) {
  const trimmed = String(text || '').trim()
  return (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  )
}

function parseJsonMessage(text) {
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim()
      }
      return ''
    }
  } catch {
    return ''
  }
  return ''
}

function fieldEntries(config) {
  return (config?.tabs || [])
    .flatMap((tab) => tab.fields || [])
    .filter((field) => field?.javaName && field?.prompt)
}

function replaceJavaNames(message, config) {
  let next = message
  for (const field of fieldEntries(config)) {
    const javaName = String(field.javaName).trim()
    const prompt = String(field.prompt).trim()
    if (!javaName || !prompt || javaName === prompt) continue
    const pattern = new RegExp(`\\b${javaName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g')
    next = next.replace(pattern, prompt)
  }
  return next
}

function softenTechnicalPhrases(message) {
  return message
    .replace(/\bmust be a boolean\b/gi, 'must be Yes or No')
    .replace(/\bmust be a date\b/gi, 'must be a valid date')
    .replace(/\bmust be an email\b/gi, 'must be a valid email address')
    .replace(/\bexceeds max length (\d+)\b/gi, 'cannot be longer than $1 characters')
    .replace(/\bMalformed JSON request body\b/gi, 'The request could not be read. Please try again.')
    .replace(/\bRequest failed \(\d+\)\b/gi, TECHNICAL_FALLBACK)
    .replace(/\bValidation failed\b/gi, TECHNICAL_FALLBACK)
}

function isTechnicalDump(message) {
  const text = String(message || '')
  if (!text.trim()) return true
  if (looksLikeJson(text)) return true
  if (/"timestamp"\s*:/.test(text) || /\btimestamp\b.+\bstatus\b/i.test(text)) return true
  if (/^(Bad Request|Unauthorized|Forbidden|Internal Server Error)$/i.test(text.trim())) return true
  return false
}

export function extractApiMessage(body, fallback = TECHNICAL_FALLBACK) {
  if (body == null) return fallback
  if (typeof body === 'string') return friendlyErrorMessage(body, fallback)
  if (typeof body.message === 'string' && body.message.trim()) {
    return friendlyErrorMessage(body.message, fallback)
  }
  return fallback
}

export function friendlyErrorMessage(error, fallback = TECHNICAL_FALLBACK) {
  const raw =
    typeof error === 'string'
      ? error
      : error?.message != null
        ? String(error.message)
        : ''

  let message = raw.trim()
  if (looksLikeJson(message)) {
    message = parseJsonMessage(message)
  }
  if (!message || isTechnicalDump(message)) {
    return fallback
  }

  message = softenTechnicalPhrases(message).trim()
  if (!message || isTechnicalDump(message)) {
    return fallback
  }
  return message
}

export function friendlyFormError(error, config, fallback = TECHNICAL_FALLBACK) {
  const message = friendlyErrorMessage(error, fallback)
  if (message === fallback) return fallback
  return softenTechnicalPhrases(replaceJavaNames(message, config)).trim() || fallback
}
