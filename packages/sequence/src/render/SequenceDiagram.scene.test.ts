import { describe, expect, test } from "bun:test"
import { Locator, Scene, Story } from "@effect/ui/testing"
import { Effect } from "effect"

import { layoutSequence } from "../layout"
import { loginFlow, minimal } from "../fixtures"
import { DrawSequence, SequenceDiagramMessage, SequenceDiagramNoDeps } from "./SequenceDiagram.ts"
import { renderSequenceSvgContents } from "./svg"

const run = <A>(effect: Effect.Effect<A, never, import("effect").Scope.Scope>) => Effect.runPromise(Effect.scoped(effect))

// h.id("diagram") of the root instance, whose path is /SequenceDiagram: each field escaped to [A-Za-z0-9].
const rootId = "_1b_SequenceDiagram-diagram"
const markupOf = (document: typeof minimal, id: string) => renderSequenceSvgContents(document, layoutSequence(document), id)

describe("SequenceDiagram", () => {
  test("scene: one accessible svg sized to the layout, drawn by its mount", () =>
    run(Effect.gen(function*() {
      const s = yield* Scene.make(SequenceDiagramNoDeps, { document: loginFlow, className: "fixture" })
      const layout = layoutSequence(loginFlow)
      const svg = Locator.tag("svg")
      s.expect(svg).toHaveAttribute("role", "img")
        .expect(svg).toHaveAttribute("aria-label", loginFlow.title ?? "Sequence diagram")
        .expect(svg).toHaveAttribute("class", "sequence-diagram fixture")
        .expect(svg).toHaveAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`)
      const markup = markupOf(loginFlow, rootId)
      // The marker ids carry the instance's own id, so two diagrams keep their arrowheads apart.
      expect(markup).toContain(`seq-arrow-`)
      expect(markup).toContain("Login page")
      s.expectMount(DrawSequence({ markup }))
    })))

  test("story: a text-metrics change is kept as the layout version", () =>
    run(Effect.gen(function*() {
      const s = yield* Story.make(SequenceDiagramNoDeps, { document: minimal })
      expect(s.subscriptions).toEqual(["text-metrics"])
      s.send(SequenceDiagramMessage.ChangedTextMetrics({ version: 3 }))
      expect(s.model.metricsVersion).toBe(3)
    })))
})
