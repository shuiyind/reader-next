const ALLOWED_TAGS = new Set([
  'a',
  'b',
  'blockquote',
  'br',
  'code',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'i',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'small',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
])

const DROP_WITH_CONTENT = new Set([
  'base',
  'button',
  'embed',
  'form',
  'iframe',
  'input',
  'link',
  'math',
  'meta',
  'noscript',
  'object',
  'script',
  'select',
  'style',
  'svg',
  'template',
  'textarea',
])

const ALLOWED_ATTRIBUTES = new Set([
  'alt',
  'class',
  'colspan',
  'height',
  'href',
  'loading',
  'rel',
  'rowspan',
  'src',
  'start',
  'title',
  'width',
])

const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'br', 'dd', 'div', 'dl', 'dt',
  'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table',
  'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
])

const SKIP_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'template'])

function collectPlainText(node: Node, parts: string[]): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      parts.push(child.textContent || '')
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const element = child as Element
    const tag = element.tagName.toLowerCase()
    if (SKIP_TEXT_TAGS.has(tag)) continue
    // 只在块级元素/换行处补空格，行内标签不拆词（key<strong>word</strong> → keyword）
    const isBlock = BLOCK_TAGS.has(tag)
    if (isBlock) parts.push(' ')
    collectPlainText(element, parts)
    if (isBlock) parts.push(' ')
  }
}

export function htmlToPlainText(raw: string): string {
  if (!raw) return ''
  // DOMParser 文档没有 browsing context，本身不发请求；再塞 CSP 兜底（img-src 'none'）
  const document = new DOMParser().parseFromString(
    '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" ' +
    'content="default-src \'none\'; img-src \'none\'"></head><body>' + raw + '</body></html>',
    'text/html',
  )
  const parts: string[] = []
  if (document.body) collectPlainText(document.body, parts)
  return parts.join('').replace(/\s+/g, ' ').trim()
}

export function sanitizeReaderHtml(raw: string): string {
  if (!raw) return ''
  const document = new DOMParser().parseFromString(`<body>${raw}</body>`, 'text/html')
  return serializeChildren(document.body)
}

function serializeChildren(node: Node): string {
  let output = ''
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      output += escapeHtmlText(child.textContent || '')
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const element = child as Element
    const tag = element.tagName.toLowerCase()
    if (DROP_WITH_CONTENT.has(tag)) continue
    if (!ALLOWED_TAGS.has(tag)) {
      output += serializeChildren(element)
      continue
    }

    const attributes: string[] = []
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase()
      if (!ALLOWED_ATTRIBUTES.has(name)) continue
      const value = attribute.value.trim()
      if (!value) continue
      if (name === 'href' && !isSafeUrl(value)) continue
      if (name === 'src' && !isSafeUrl(value)) continue
      attributes.push(`${name}="${escapeAttribute(value)}"`)
    }

    if (tag === 'a') {
      attributes.push('rel="noopener noreferrer"')
    }
    if (tag === 'img') {
      attributes.push('loading="lazy"')
      attributes.push('referrerpolicy="no-referrer"')
    }

    const attrs = attributes.length ? ` ${attributes.join(' ')}` : ''
    if (tag === 'br') {
      output += `<br${attrs}>`
    } else {
      output += `<${tag}${attrs}>${serializeChildren(element)}</${tag}>`
    }
  }
  return output
}

function isSafeUrl(value: string): boolean {
  if (value.startsWith('#')) return true
  if (/^(?:\/(?!\/)|\.{1,2}\/)/.test(value)) return true
  try {
    const url = new URL(value, window.location.href)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function escapeHtmlText(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeAttribute(value: string): string {
  return escapeHtmlText(value).replaceAll('`', '&#96;')
}
