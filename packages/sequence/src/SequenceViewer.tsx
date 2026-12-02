import { BrowserHost } from "@effect/ui/html"
import type { Renderer } from "@effect/ui"
import { Effect, Exit, Fiber, Schema, Scope } from "effect"
import { useEffect, useId, useMemo, useRef, useSyncExternalStore, type CSSProperties } from "react"

import { layoutSequence } from "./layout"
import { SequenceContent, SequenceContentProps } from "./render/SequenceContent"
import { SEQUENCE_SVG_STYLE } from "./render/SequenceDiagram"
import { sequenceSvgFrame } from "./render/svg"
import type { SequenceDocument } from "./schema"
import { onSequenceTextMetricsChange, sequenceTextMetricsVersion } from "./text"

export interface SequenceViewerProps {
  document: SequenceDocument
  className?: string | undefined
}

type ContentRoot = Renderer.Root<unknown, never, SequenceContentProps>

const decodeProps = Schema.decodeUnknownSync(SequenceContentProps)
const encodeProps = Schema.encodeSync(SequenceContentProps)

/**
 * The React mount entry of the sequence diagram, for a React host. It renders
 * the `<svg class="sequence-diagram">` where the host puts it, as the React
 * viewer did, so the host's DOM and CSS see the same element. The drawing
 * inside is the Effect UI `SequenceContent`, mounted with `BrowserHost` into
 * that svg in its own Scope, which unmount closes. The document crosses as
 * Schema data: encoded through `SequenceContentProps` here, decoded on the
 * Effect UI side.
 *
 * It exists while a React host embeds the diagram. Effect UI hosts call
 * `SequenceDiagram` directly.
 */
export function SequenceViewer({ document, className }: SequenceViewerProps) {
  const svg = useRef<SVGSVGElement>(null)
  // Each React mount is its own Effect UI root: the key keeps its element ids apart from the others on the page.
  const key = useId()
  const root = useRef<ContentRoot | undefined>(undefined)
  // The svg's size follows the text metrics, as the drawing inside does.
  const metrics = useSyncExternalStore(onSequenceTextMetricsChange, sequenceTextMetricsVersion, sequenceTextMetricsVersion)
  const frame = useMemo(() => sequenceSvgFrame(document, layoutSequence(document)), [document, metrics])
  const encoded = useMemo(() => encodeProps({ document }), [document])
  const latest = useRef(encoded)
  latest.current = encoded

  useEffect(() => {
    const node = svg.current
    if (node === null) return
    const scope = Scope.makeUnsafe("sequential")
    const initial = latest.current
    const fiber = Effect.runFork(
      BrowserHost.mountEffect(SequenceContent, decodeProps(initial), node, { head: false, key }).pipe(
        Effect.tap((mounted) => Effect.sync(() => {
          root.current = mounted as unknown as ContentRoot
          // Props that changed while the mount was starting.
          if (latest.current !== initial) root.current.setProps(decodeProps(latest.current))
        })),
        Scope.provide(scope)
      )
    )
    return () => {
      root.current = undefined
      Effect.runFork(Effect.andThen(Fiber.interrupt(fiber), Scope.close(scope, Exit.void)))
    }
  }, [key])

  // A new document re-renders the drawing in place.
  useEffect(() => {
    root.current?.setProps(decodeProps(encoded))
  }, [encoded])

  return (
    <svg
      ref={svg}
      xmlns="http://www.w3.org/2000/svg"
      className={className ? `sequence-diagram ${className}` : "sequence-diagram"}
      role="img"
      aria-label={frame.label}
      width={frame.width}
      height={frame.height}
      viewBox={frame.viewBox}
      style={{ ...frame.variables, ...SEQUENCE_SVG_STYLE } as CSSProperties}
    />
  )
}
