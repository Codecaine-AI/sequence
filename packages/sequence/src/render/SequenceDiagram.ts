import { Component, Subscription, UiSchema, type View } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Context, Effect, Layer, Queue, Schema, Stream } from "effect"

import { layoutSequence, type SequenceLayout } from "../layout"
import { SequenceDocument } from "../schema"
import { onSequenceTextMetricsChange, sequenceTextMetricsVersion, type SequenceMeasureInput } from "../text"
import { parseSvgMarkup, type SvgNode } from "./markup"
import { renderSequenceSvgContents, renderStandaloneSequenceSvg, sequenceSvgFrame } from "./svg"

/** How an on-page diagram sits in its box: as a block, never wider than it, at its own aspect ratio. */
export const SEQUENCE_SVG_STYLE = { display: "block", maxWidth: "100%", height: "auto" } as const

/**
 * The text-measure backend switches (fonts loaded, HarfBuzz ready). A layout
 * made with the default metrics before a switch is stale, so the diagram lays
 * out again on each one.
 */
export class SequenceTextBackend extends Context.Service<SequenceTextBackend, {
  /** The metrics version now, then each new version. */
  readonly versions: Stream.Stream<number>
}>()("@codecaine-ai/sequence/SequenceTextBackend") {
  static readonly layer = Layer.succeed(this, {
    versions: Stream.callback<number>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const offer = () => Queue.offerUnsafe(queue, sequenceTextMetricsVersion())
          const unsubscribe = onSequenceTextMetricsChange(offer)
          // The Stream starts a tick after the first render: a switch in between shows in the version now.
          offer()
          return unsubscribe
        }),
        (unsubscribe) => Effect.sync(unsubscribe)
      )
    )
  })
}

/** The view of svg.ts markup: each element and text node, as the browser would parse it. */
const SvgNodes = <M>(h: Html.H<M>, nodes: ReadonlyArray<SvgNode>): Array<View.Input<M>> =>
  nodes.map((node) =>
    typeof node === "string"
      ? node
      // h.el types its requirements as unknown, for any host element. These are
      // plain SVG elements with attributes and text, which need no service.
      : h.el(node.tag).attrs(node.attrs).children(...SvgNodes(h, node.children)) as View.Input<M>
  )

/**
 * The diagram's drawing, the children of its `<svg>`, built as elements from
 * the same renderer as `renderSequenceSvgString`. The view builds it, so a
 * change patches only the nodes that differ, in the render that caused it.
 * `id` keeps the marker ids of two diagrams on one page apart.
 */
export const SequenceSvgContent = <M>(h: Html.H<M>, diagram: SequenceDocument, layout: SequenceLayout, id: string) =>
  SvgNodes(h, parseSvgMarkup(renderSequenceSvgContents(diagram, layout, id)))

export const SequenceDiagramProps = Schema.Struct({
  document: SequenceDocument,
  className: Schema.optionalKey(Schema.String)
})
export type SequenceDiagramProps = typeof SequenceDiagramProps.Type

export const SequenceDiagramModel = Schema.Struct({
  /** The text-measure version the layout was made with. */
  metricsVersion: Schema.Number
})
export type SequenceDiagramModel = typeof SequenceDiagramModel.Type

export const SequenceDiagramMessage = UiSchema.TaggedEnum({
  ChangedTextMetrics: { version: Schema.Number }
})
export type SequenceDiagramMessage = typeof SequenceDiagramMessage.Type

const SequenceDiagramDef = Html.component({
  name: "SequenceDiagram",
  props: SequenceDiagramProps,
  model: SequenceDiagramModel,
  message: SequenceDiagramMessage
})

/** The read-only sequence diagram: one accessible `<svg>`, laid out with the default text metrics. */
export const SequenceDiagramNoDeps = SequenceDiagramDef.make({
  init: () => ({ metricsVersion: sequenceTextMetricsVersion() }),
  update: {
    ChangedTextMetrics: ($, { version }) => $.evolve({ metricsVersion: version })
  },
  subscriptions: () => [
    Subscription.make(
      "text-metrics",
      Stream.unwrap(Effect.map(SequenceTextBackend, (backend) => backend.versions)).pipe(
        Stream.map((version) => SequenceDiagramMessage.ChangedTextMetrics({ version }))
      )
    )
  ],
  view: (h) => {
    const { document: diagram, className } = h.props
    const layout = layoutSequence(diagram)
    const frame = sequenceSvgFrame(diagram, layout)
    return h.svg
      .attr("xmlns", "http://www.w3.org/2000/svg")
      .class("sequence-diagram")
      .class(className)
      .attr("role", "img")
      .attr("aria-label", frame.label)
      .attr("width", frame.width)
      .attr("height", frame.height)
      .attr("viewBox", frame.viewBox)
      .style({ ...frame.variables, ...SEQUENCE_SVG_STYLE })
      // The marker ids are the instance's own, so two diagrams on one page keep their arrowheads.
      .children(...SequenceSvgContent(h, diagram, layout, h.id("diagram")))
  }
})

export const SequenceDiagram = SequenceDiagramNoDeps.pipe(Component.provide(SequenceTextBackend.layer))

/**
 * Standalone SVG markup; `measure` is the same optional input `layoutSequence`
 * takes. With the default metrics, call it after the host has loaded fonts
 * (`useHarfBuzz()` in Bun / Node). The measured widths hold only where the
 * SVG paints with the bundled Inter: inline in a page that loads
 * text-measure's fonts.css. Shown through `<img>`, a data URL or a file, the
 * SVG cannot reach page fonts and paints with whatever Inter or fallback font
 * the viewer has.
 */
export function renderSequenceSvgString(
  diagram: SequenceDocument,
  measure?: SequenceMeasureInput,
): string {
  return renderStandaloneSequenceSvg(diagram, layoutSequence(diagram, measure))
}
