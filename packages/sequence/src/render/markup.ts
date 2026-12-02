/**
 * The renderer's SVG markup as a tree, for a view to build as elements. The
 * markup comes only from svg.ts: elements with double-quoted attributes,
 * self-closing or closed, text, and the five XML entities escapeXml writes.
 */
interface SvgElementNode {
  readonly tag: string
  readonly attrs: Readonly<Record<string, string>>
  readonly children: ReadonlyArray<SvgNode>
}
export type SvgNode = SvgElementNode | string

const TOKEN = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g
const ATTR = /([\w:-]+)="([^"]*)"/g
const ENTITY = /&(amp|lt|gt|quot|apos);/g
const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }

const unescape = (text: string): string => text.replace(ENTITY, (_, name: string) => ENTITIES[name] ?? "")

interface Open {
  readonly tag: string
  readonly attrs: Record<string, string>
  readonly children: Array<SvgNode>
}

/** Parses svg.ts markup. A close tag that does not match its open tag ends the parse at that point. */
export function parseSvgMarkup(markup: string): ReadonlyArray<SvgNode> {
  const root: Open = { tag: "", attrs: {}, children: [] }
  const stack: Array<Open> = [root]
  for (const match of markup.matchAll(TOKEN)) {
    const top = stack[stack.length - 1]!
    const [, closing, tag, rawAttrs, selfClosing, text] = match
    if (text !== undefined) {
      top.children.push(unescape(text))
      continue
    }
    if (closing === "/") {
      if (stack.length > 1 && top.tag === tag) stack.pop()
      continue
    }
    const attrs: Record<string, string> = {}
    for (const [, name, value] of (rawAttrs ?? "").matchAll(ATTR)) attrs[name!] = unescape(value!)
    const node: Open = { tag: tag!, attrs, children: [] }
    top.children.push(node)
    if (selfClosing !== "/") stack.push(node)
  }
  return root.children
}
