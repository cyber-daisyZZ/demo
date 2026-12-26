/**
 * 轻量级 TypeScript / TSX / CSS 词法高亮器
 * 特性：
 * - 零第三方依赖，支持多行块注释与多行模板字符串跨行状态
 * - 按行输出 HighlightToken[][]，与 IDE 行号槽位严格 1:1 对齐
 * - 同时提供 Light（浅色柔和）与 Dark（深色护眼）两套语法配色
 */

export type TokenKind =
  | 'plain'
  | 'comment'
  | 'string'
  | 'number'
  | 'keyword'
  | 'control'
  | 'type'
  | 'function'
  | 'property'
  | 'tag'
  | 'operator'
  | 'punctuation'

export interface HighlightToken {
  kind: TokenKind
  text: string
}

export type CodeLanguage = 'ts' | 'tsx' | 'css'

const CONTROL_KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'default',
  'break',
  'continue',
  'return',
  'try',
  'catch',
  'finally',
  'throw',
  'import',
  'export',
  'from',
  'as',
  'async',
  'await',
  'yield',
])

const DECL_KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'class',
  'extends',
  'implements',
  'interface',
  'type',
  'enum',
  'new',
  'this',
  'super',
  'private',
  'public',
  'protected',
  'readonly',
  'static',
  'typeof',
  'keyof',
  'instanceof',
  'in',
  'of',
  'void',
  'delete',
  'true',
  'false',
  'null',
  'undefined',
  'declare',
  'global',
])

const BUILTIN_TYPES = new Set([
  'number',
  'string',
  'boolean',
  'any',
  'unknown',
  'never',
  'object',
  'symbol',
  'bigint',
  'Array',
  'Record',
  'Partial',
  'Required',
  'Readonly',
  'Map',
  'Set',
  'Promise',
  'HTMLElement',
  'HTMLDivElement',
  'HTMLInputElement',
  'HTMLImageElement',
  'HTMLTextAreaElement',
  'Event',
  'TouchEvent',
  'FocusEvent',
  'KeyboardEvent',
  'Node',
  'Window',
  'React',
  'ReactNode',
])

function isIdentStart(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36
}

function isIdentPart(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return (
    (c >= 65 && c <= 90) ||
    (c >= 97 && c <= 122) ||
    (c >= 48 && c <= 57) ||
    c === 95 ||
    c === 36
  )
}

function isDigit(ch: string): boolean {
  const c = ch.charCodeAt(0)
  return c >= 48 && c <= 57
}

function pushTokenWithLines(
  lines: HighlightToken[][],
  kind: TokenKind,
  rawText: string
) {
  if (!rawText) return
  if (!rawText.includes('\n')) {
    lines[lines.length - 1].push({ kind, text: rawText })
    return
  }
  const parts = rawText.split('\n')
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) lines.push([])
    if (parts[i].length > 0) {
      lines[lines.length - 1].push({ kind, text: parts[i] })
    }
  }
}

function tokenizeTsLike(code: string, isTsx: boolean): HighlightToken[][] {
  const lines: HighlightToken[][] = [[]]
  const len = code.length
  let i = 0
  let prevNonSpaceChar = ''

  while (i < len) {
    const ch = code[i]
    const next = i + 1 < len ? code[i + 1] : ''

    // 换行
    if (ch === '\n') {
      lines.push([])
      i++
      continue
    }

    // 空白符（合并成单个 plain token 减少 DOM 节点）
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      const start = i
      while (i < len && (code[i] === ' ' || code[i] === '\t' || code[i] === '\r')) {
        i++
      }
      lines[lines.length - 1].push({ kind: 'plain', text: code.slice(start, i) })
      continue
    }

    // 单行注释 //
    if (ch === '/' && next === '/') {
      const start = i
      while (i < len && code[i] !== '\n') i++
      lines[lines.length - 1].push({ kind: 'comment', text: code.slice(start, i) })
      continue
    }

    // 多行块注释 /* ... */
    if (ch === '/' && next === '*') {
      const start = i
      i += 2
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i++
      if (i < len) i += 2
      pushTokenWithLines(lines, 'comment', code.slice(start, i))
      continue
    }

    // 字符串 '...' 或 "..."
    if (ch === "'" || ch === '"') {
      const quote = ch
      const start = i
      i++
      while (i < len && code[i] !== quote && code[i] !== '\n') {
        if (code[i] === '\\' && i + 1 < len) i += 2
        else i++
      }
      if (i < len && code[i] === quote) i++
      lines[lines.length - 1].push({ kind: 'string', text: code.slice(start, i) })
      prevNonSpaceChar = quote
      continue
    }

    // 模板字符串 `...`（支持跨行）
    if (ch === '`') {
      const start = i
      i++
      while (i < len && code[i] !== '`') {
        if (code[i] === '\\' && i + 1 < len) i += 2
        else i++
      }
      if (i < len && code[i] === '`') i++
      pushTokenWithLines(lines, 'string', code.slice(start, i))
      prevNonSpaceChar = '`'
      continue
    }

    // TSX 标签名：<div, </div, <ItemCard
    if (isTsx && ch === '<') {
      let j = i + 1
      let isClosing = false
      if (code[j] === '/') {
        isClosing = true
        j++
      }
      if (j < len && isIdentStart(code[j])) {
        const nameStart = j
        while (j < len && (isIdentPart(code[j]) || code[j] === '.')) j++
        const tagName = code.slice(nameStart, j)
        const afterTag = code[j] || ''
        const looksLikeJsxTag =
          isClosing ||
          afterTag === '>' ||
          afterTag === '/' ||
          afterTag === ' ' ||
          afterTag === '\n' ||
          afterTag === '\t'
        if (looksLikeJsxTag) {
          lines[lines.length - 1].push({
            kind: 'punctuation',
            text: isClosing ? '</' : '<',
          })
          const isComponent = tagName[0] >= 'A' && tagName[0] <= 'Z'
          lines[lines.length - 1].push({
            kind: isComponent ? 'type' : 'tag',
            text: tagName,
          })
          i = j
          prevNonSpaceChar = tagName[tagName.length - 1]
          continue
        }
      }
    }

    // 数字字面量
    if (isDigit(ch) || (ch === '.' && isDigit(next))) {
      const start = i
      if (ch === '0' && (next === 'x' || next === 'X')) {
        i += 2
        while (i < len && /[0-9a-fA-F_]/.test(code[i])) i++
      } else {
        while (i < len && (isDigit(code[i]) || code[i] === '_' || code[i] === '.')) i++
      }
      lines[lines.length - 1].push({ kind: 'number', text: code.slice(start, i) })
      prevNonSpaceChar = '0'
      continue
    }

    // 标识符 / 关键字 / 类型 / 函数名 / 属性名
    if (isIdentStart(ch)) {
      const start = i
      while (i < len && isIdentPart(code[i])) i++
      const word = code.slice(start, i)

      // 往前看下一个非空格字符判断是否为函数调用
      let k = i
      while (k < len && code[k] === ' ') k++
      const nextChar = code[k] || ''

      let kind: TokenKind = 'plain'
      if (CONTROL_KEYWORDS.has(word)) {
        kind = 'control'
      } else if (DECL_KEYWORDS.has(word)) {
        kind = 'keyword'
      } else if (BUILTIN_TYPES.has(word)) {
        kind = 'type'
      } else if (nextChar === '(') {
        kind = 'function'
      } else if (word[0] >= 'A' && word[0] <= 'Z' && /[a-z]/.test(word)) {
        kind = 'type'
      } else if (prevNonSpaceChar === '.') {
        kind = 'property'
      }

      lines[lines.length - 1].push({ kind, text: word })
      prevNonSpaceChar = word[word.length - 1]
      continue
    }

    // 运算符
    if ('=+-*/%!&|<>?:'.includes(ch)) {
      const start = i
      while (i < len && '=+-*/%!&|<>?:'.includes(code[i]) && !(code[i] === '/' && (code[i + 1] === '/' || code[i + 1] === '*'))) {
        i++
      }
      lines[lines.length - 1].push({ kind: 'operator', text: code.slice(start, i) })
      prevNonSpaceChar = code[i - 1]
      continue
    }

    // 标点符号
    lines[lines.length - 1].push({ kind: 'punctuation', text: ch })
    prevNonSpaceChar = ch
    i++
  }

  return lines
}

function tokenizeCss(code: string): HighlightToken[][] {
  const lines: HighlightToken[][] = [[]]
  const len = code.length
  let i = 0

  while (i < len) {
    const ch = code[i]
    const next = i + 1 < len ? code[i + 1] : ''

    if (ch === '\n') {
      lines.push([])
      i++
      continue
    }

    if (ch === '/' && next === '*') {
      const start = i
      i += 2
      while (i < len && !(code[i] === '*' && code[i + 1] === '/')) i++
      if (i < len) i += 2
      pushTokenWithLines(lines, 'comment', code.slice(start, i))
      continue
    }

    if (ch === "'" || ch === '"') {
      const quote = ch
      const start = i
      i++
      while (i < len && code[i] !== quote && code[i] !== '\n') i++
      if (i < len && code[i] === quote) i++
      lines[lines.length - 1].push({ kind: 'string', text: code.slice(start, i) })
      continue
    }

    if (ch === '@' || ch === '.' || ch === '#') {
      const start = i
      i++
      while (i < len && /[a-zA-Z0-9_-]/.test(code[i])) i++
      lines[lines.length - 1].push({
        kind: ch === '@' ? 'control' : 'tag',
        text: code.slice(start, i),
      })
      continue
    }

    if (isDigit(ch)) {
      const start = i
      while (i < len && /[0-9.a-zA-Z%]/.test(code[i])) i++
      lines[lines.length - 1].push({ kind: 'number', text: code.slice(start, i) })
      continue
    }

    if (/[a-zA-Z_-]/.test(ch)) {
      const start = i
      while (i < len && /[a-zA-Z0-9_-]/.test(code[i])) i++
      const word = code.slice(start, i)
      const isProp = code[i] === ':'
      lines[lines.length - 1].push({
        kind: isProp ? 'property' : 'plain',
        text: word,
      })
      continue
    }

    lines[lines.length - 1].push({ kind: 'punctuation', text: ch })
    i++
  }

  return lines
}

export function highlightCode(code: string, language: CodeLanguage): HighlightToken[][] {
  const normalized = code.replace(/\r\n/g, '\n')
  if (language === 'css') return tokenizeCss(normalized)
  return tokenizeTsLike(normalized, language === 'tsx')
}

export const LIGHT_TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-[#1E2433]',
  comment: 'text-[#94A3B8] italic',
  string: 'text-[#047857]',
  number: 'text-[#C2410C]',
  keyword: 'text-[#7C3AED]',
  control: 'text-[#6254FF]',
  type: 'text-[#0E7490]',
  function: 'text-[#2563EB]',
  property: 'text-[#334155]',
  tag: 'text-[#0F766E]',
  operator: 'text-[#64748B]',
  punctuation: 'text-[#64748B]',
}

export const DARK_TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-[#D8DEE9]',
  comment: 'text-[#636E88] italic',
  string: 'text-[#C3E88D]',
  number: 'text-[#F78C6C]',
  keyword: 'text-[#C792EA]',
  control: 'text-[#C792EA]',
  type: 'text-[#FFCB6B]',
  function: 'text-[#82AAFF]',
  property: 'text-[#B4C2DC]',
  tag: 'text-[#F07178]',
  operator: 'text-[#89DDFF]',
  punctuation: 'text-[#8995AD]',
}
