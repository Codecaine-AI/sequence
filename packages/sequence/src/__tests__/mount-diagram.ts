import { expect } from "bun:test"
import { BrowserHost } from "@effect/ui/html"
import { Effect, Exit, Metric, Scope } from "effect"

import { SequenceDiagram, type SequenceDiagramProps } from "../render/SequenceDiagram"

export interface MountedDiagram {
  /** The host element the diagram's svg is mounted in. */
  readonly node: HTMLElement
  /** Fibers started minus fibers ended, for this mount. */
  readonly liveFibers: () => number
  readonly unmount: () => Promise<void>
}

const registry = Symbol.for("@codecaine-ai/text-measure/registry@1")

/** The listeners text-measure calls on a backend change. */
export const textMeasureListeners = (): number =>
  (globalThis as unknown as Record<symbol, { listeners: Set<unknown> } | undefined>)[registry]?.listeners.size ?? 0

/**
 * Mounts SequenceDiagram into a new element on the page, as an Effect UI host
 * does, in its own Scope. It returns once the diagram's text-metrics
 * subscription is live, which is a tick after the first render.
 */
export async function mountDiagram(props: SequenceDiagramProps, key = "diagram"): Promise<MountedDiagram> {
  let started = 0
  let ended = 0
  const fiberMetrics: Metric.FiberRuntimeMetricsService = {
    recordFiberStart: () => void started++,
    recordFiberEnd: () => void ended++,
  }
  const node = document.createElement("div")
  document.body.append(node)
  const listenersBefore = textMeasureListeners()
  const scope = Scope.makeUnsafe("sequential")
  await Effect.runPromise(
    BrowserHost.mountEffect(SequenceDiagram, props, node, { head: false, key }).pipe(
      Scope.provide(scope),
      Effect.provideService(Metric.FiberRuntimeMetrics, fiberMetrics),
    ),
  )
  await eventually(() => expect(textMeasureListeners()).toBeGreaterThan(listenersBefore))
  return {
    node,
    liveFibers: () => started - ended,
    unmount: async () => {
      await Effect.runPromise(Scope.close(scope, Exit.void))
      node.remove()
    },
  }
}

/** Retries `check` until it passes or `timeoutMs` ends; the last try reports its own failure. */
export async function eventually(check: () => void, timeoutMs = 2_000): Promise<void> {
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    try {
      check()
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
  check()
}
