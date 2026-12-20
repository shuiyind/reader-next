export interface HttpErrorSummaryOptions {
  fallback: string
  status?: number
  maxLength?: number
}

export function summarizeHttpErrorBody(raw: string, {
  fallback,
  status,
  maxLength = 260,
}: HttpErrorSummaryOptions) {
  const statusText = status ? ` (${status})` : ''
  const trimmed = raw.trim()
  if (!trimmed) return `${fallback}${statusText}`

  if (looksLikeHtml(trimmed)) {
    const title = extractHtmlTitle(trimmed)
    const code = extractHtmlErrorCode(trimmed) || (status ? String(status) : '')
    return [
      `${fallback}${statusText}`,
      `服务返回 HTML 错误页${code ? `，错误码 ${code}` : ''}${title ? `：${title}` : ''}`,
    ].join('，')
  }

  const text = collapseWhitespace(trimmed)
  if (text.length > maxLength) {
    return `${fallback}${statusText}：${text.slice(0, maxLength)}...`
  }
  return text || `${fallback}${statusText}`
}

export function summarizeDisplayError(raw: string, maxLength = 180) {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  if (looksLikeHtml(trimmed)) {
    const title = extractHtmlTitle(trimmed)
    const code = extractHtmlErrorCode(trimmed)
    return `服务返回 HTML 错误页${code ? `，错误码 ${code}` : ''}${title ? `：${title}` : ''}`
  }

  const text = collapseWhitespace(trimmed)
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text
}

export function collapseWhitespace(value: string) {
  return decodeHtmlEntities(value).replace(/\s+/g, ' ').trim()
}

function looksLikeHtml(value: string) {
  return /^\s*<(?:!doctype\s+html|html|head|body|div|span|p|h1)\b/i.test(value)
    || /<html[\s>]/i.test(value)
    || /<\/(?:html|body|head)>/i.test(value)
}

function extractHtmlTitle(value: string) {
  const match = value.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match ? collapseWhitespace(stripTags(match[1])) : ''
}

function extractHtmlErrorCode(value: string) {
  const match = value.match(/(?:Error code|errorcode[_-])\s*(\d{3})/i)
    || value.match(/\b([45]\d{2})\b/)
  return match?.[1] || ''
}

function stripTags(value: string) {
  return value.replace(/<[^>]*>/g, ' ')
}

const HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'",
}

function decodeHtmlEntities(value: string) {
  // 单遍解码：&amp;lt; 只解一层成 &lt;，不会被链式 replace 再变成 <
  return value.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    const key = entity.toLowerCase()
    if (Object.hasOwn(HTML_ENTITIES, key)) return HTML_ENTITIES[key]
    if (key.startsWith('#x') || key.startsWith('#')) {
      const code = key.startsWith('#x')
        ? Number.parseInt(key.slice(2), 16)
        : Number.parseInt(key.slice(1), 10)
      // String.fromCodePoint 对 > 0x10FFFF 会抛 RangeError，越界时保留原样
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match
    }
    return match
  })
}
