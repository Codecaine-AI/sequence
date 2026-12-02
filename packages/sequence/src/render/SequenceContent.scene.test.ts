import { describe, expect, test } from "bun:test"
import { Locator, Scene, Story } from "@effect/ui/testing"
import { Effect, type Scope } from "effect"

import { loginFlow, minimal } from "../fixtures"
import { SequenceContentMessage, SequenceContentNoDeps } from "./SequenceContent.ts"

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) => Effect.runPromise(Effect.scoped(effect))

describe("SequenceContent", () => {
  test("scene: the drawing in one group, with no svg of its own", () =>
    run(Effect.gen(function*() {
      const s = yield* Scene.make(SequenceContentNoDeps, { document: loginFlow })
      s.expect(Locator.tag("svg")).toBeAbsent()
        .expect(Locator.tag("defs")).toExist()
        .expect(Locator.text("Login page")).toExist()
    })))

  test("story: a text-metrics change is kept as the layout version", () =>
    run(Effect.gen(function*() {
      const s = yield* Story.make(SequenceContentNoDeps, { document: minimal })
      expect(s.subscriptions).toEqual(["text-metrics"])
      s.send(SequenceContentMessage.ChangedTextMetrics({ version: 2 }))
      expect(s.model.metricsVersion).toBe(2)
    })))
})
