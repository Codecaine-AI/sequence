import { BrowserHost } from "@effect/ui/html"
import type { Renderer } from "@effect/ui"
import { Effect, Exit, Fiber, Schema, Scope } from "effect"
import { useEffect, useId, useMemo, useRef } from "react"

import { SequenceDiagram, SequenceDiagramProps } from "./render/SequenceDiagram"
import type { SequenceDocument } from "./schema"

export interface SequenceViewerProps {
  document: SequenceDocument
  className?: string | undefined
}

type DiagramRoot = Renderer.Root<unknown, never, SequenceDiagramProps>

const decodeProps = Schema.decodeUnknownSync(SequenceDiagramProps)
const encodeProps = Schema.encodeSync(SequenceDiagramProps)

/**
 * The React mount entry of the Effect UI `SequenceDiagram`: the read-only
 * sequence-diagram embed for a React host. It mounts the diagram with
 * `BrowserHost` into its own element, in its own Scope, and closes that Scope
 * on unmount, which removes the nodes and ends the diagram's Subscription.
 * The props cross as Schema data: the host's props are encoded through
 * `SequenceDiagramProps` and decoded on the Effect UI side.
 *
 * It exists while a React host embeds the diagram. Effect UI hosts call
 * `SequenceDiagram` directly.
 */
export function SequenceViewer({ document, className }: SequenceViewerProps) {
  const container = useRef<HTMLSpanElement>(null)
  // Each React mount is its own Effect UI root: the key keeps its element ids apart from the others on the page.
  const key = useId()
  const root = useRef<DiagramRoot | undefined>(undefined)
  const encoded = useMemo(
    () => encodeProps(className === undefined ? { document } : { document, className }),
    [document, className]
  )
  const latest = useRef(encoded)
  latest.current = encoded

  useEffect(() => {
    const node = container.current
    if (node === null) return
    const scope = Scope.makeUnsafe("sequential")
    const initial = latest.current
    const fiber = Effect.runFork(
      BrowserHost.mountEffect(SequenceDiagram, decodeProps(initial), node, { head: false, key }).pipe(
        Effect.tap((mounted) => Effect.sync(() => {
          root.current = mounted as unknown as DiagramRoot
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

  // A props change re-renders the diagram in place. Before the mount has
  // started, the mount applies the latest props itself.
  useEffect(() => {
    root.current?.setProps(decodeProps(encoded))
  }, [encoded])

  return <span ref={container} className="sequence-viewer" style={{ display: "contents" }} />
}
