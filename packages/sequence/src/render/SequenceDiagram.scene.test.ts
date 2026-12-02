import { describe, expect, test } from "bun:test"
import { Locator, Scene, Story } from "@effect/ui/testing"
import { Effect, type Scope } from "effect"

import { layoutSequence } from "../layout"
import { loginFlow, minimal } from "../fixtures"
import { SequenceDiagramMessage, SequenceDiagramNoDeps } from "./SequenceDiagram.ts"

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) => Effect.runPromise(Effect.scoped(effect))

describe("SequenceDiagram", () => {
  test("scene: one accessible svg sized to the layout, with the drawing inside", () =>
    run(Effect.gen(function*() {
      const s = yield* Scene.make(SequenceDiagramNoDeps, { document: loginFlow, className: "fixture" })
      const layout = layoutSequence(loginFlow)
      const svg = Locator.tag("svg")
      s.expect(svg).toHaveAttribute("role", "img")
        .expect(svg).toHaveAttribute("aria-label", loginFlow.title ?? "Sequence diagram")
        .expect(svg).toHaveAttribute("class", "sequence-diagram fixture")
        .expect(svg).toHaveAttribute("viewBox", `0 0 ${layout.width} ${layout.height}`)
        .expect(Locator.text("Login page")).toExist()
        // The marker ids carry the instance's own id, so two diagrams keep their arrowheads apart.
        .expect(Locator.attr("data-seq-marker", "sync")).toHaveAttribute("id", /^seq-arrow-/)
    })))

  test("scene: a new document redraws the drawing", () =>
    run(Effect.gen(function*() {
      const s = yield* Scene.make(SequenceDiagramNoDeps, { document: minimal })
      s.expect(Locator.text("request")).toExist()
        .props({ document: { ...minimal, items: [] } })
        .expect(Locator.text("request")).toBeAbsent()
    })))

  test("story: a text-metrics change is kept as the layout version", () =>
    run(Effect.gen(function*() {
      const s = yield* Story.make(SequenceDiagramNoDeps, { document: minimal })
      expect(s.subscriptions).toEqual(["text-metrics"])
      s.send(SequenceDiagramMessage.ChangedTextMetrics({ version: 3 }))
      expect(s.model.metricsVersion).toBe(3)
    })))
})
