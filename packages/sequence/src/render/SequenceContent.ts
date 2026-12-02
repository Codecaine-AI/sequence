import { Component, Subscription, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Effect, Schema, Stream } from "effect"

import { layoutSequence } from "../layout"
import { SequenceDocument } from "../schema"
import { SequenceSvgContent, SequenceTextBackend } from "./SequenceDiagram"

export const SequenceContentProps = Schema.Struct({ document: SequenceDocument })
export type SequenceContentProps = typeof SequenceContentProps.Type

const SequenceContentModel = Schema.Struct({
  /** The text-measure version the layout was made with. */
  metricsVersion: Schema.Number,
})

export const SequenceContentMessage = UiSchema.TaggedEnum({
  ChangedTextMetrics: { version: Schema.Number },
})

/**
 * The drawing of a diagram whose `<svg>` element belongs to the host: the
 * React mount entry renders the `<svg>` where the host put it and mounts this
 * inside, so the host's DOM is the one it had with React.
 */
export const SequenceContentNoDeps = Html.component({
  name: "SequenceContent",
  props: SequenceContentProps,
  model: SequenceContentModel,
  message: SequenceContentMessage,
}).make({
  init: () => ({ metricsVersion: 0 }),
  update: {
    ChangedTextMetrics: ($, { version }) => $.evolve({ metricsVersion: version }),
  },
  subscriptions: () => [
    Subscription.make(
      "text-metrics",
      Stream.unwrap(Effect.map(SequenceTextBackend, (backend) => backend.versions)).pipe(
        Stream.map((version) => SequenceContentMessage.ChangedTextMetrics({ version })),
      ),
    ),
  ],
  view: (h) => {
    const diagram = h.props.document
    // One root element: the drawing sits in a <g> inside the host's <svg>.
    return h.g.children(...SequenceSvgContent(h, diagram, layoutSequence(diagram), h.id("diagram")))
  },
})

export const SequenceContent = SequenceContentNoDeps.pipe(Component.provide(SequenceTextBackend.layer))
