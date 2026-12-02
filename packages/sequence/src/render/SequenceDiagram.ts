import { Component, Mount, Subscription, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Context, Effect, Layer, Queue, Schema, Stream } from "effect"

import { layoutSequence } from "../layout"
import { SequenceDocument } from "../schema"
import { onSequenceTextMetricsChange, sequenceTextMetricsVersion, type SequenceMeasureInput } from "../text"
import { sequenceStyleToCssVars } from "../theme"
import { renderSequenceSvgContents, renderStandaloneSequenceSvg } from "./svg"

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
        Effect.sync(() => onSequenceTextMetricsChange(() => Queue.offerUnsafe(queue, sequenceTextMetricsVersion()))),
        (unsubscribe) => Effect.sync(unsubscribe)
      )
    )
  })
}

/**
 * Writes the diagram's SVG markup into its `<svg>` element, and again on each
 * change. The markup is a string from the same renderer as
 * `renderSequenceSvgString`, so the page and an export draw the same SVG.
 */
export const DrawSequence = Mount.make(
  "DrawSequence",
  { args: { markup: Schema.String } },
  (node: SVGSVGElement, _args, changes) =>
    Stream.runForEach(changes, ({ markup }) => Effect.sync(() => {
      node.innerHTML = markup
    })).pipe(Effect.as(Component.noop)),
  )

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
  init: () => ({ metricsVersion: 0 }),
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
    // The marker ids are the instance's own, so two diagrams on one page keep their arrowheads.
    const markup = renderSequenceSvgContents(diagram, layout, h.id("diagram"))
    return h.svg
      .attr("xmlns", "http://www.w3.org/2000/svg")
      .class("sequence-diagram")
      .class(className)
      .attr("role", "img")
      .attr("aria-label", diagram.title ?? "Sequence diagram")
      .attr("width", String(layout.width))
      .attr("height", String(layout.height))
      .attr("viewBox", `0 0 ${layout.width} ${layout.height}`)
      .style({ ...sequenceStyleToCssVars(diagram.style), display: "block", maxWidth: "100%", height: "auto" })
      .onMount(DrawSequence({ markup }))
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
