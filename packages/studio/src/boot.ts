import { BrowserHost } from "@effect/ui/html"
import { Data, Effect, Layer } from "effect"

import { App } from "./App"
import { readStartup } from "./shared/startup"

class FontsUnavailable extends Data.TaggedError("FontsUnavailable")<{ readonly cause: unknown }> {}

/** The font result main.ts started before this chunk loaded. */
type FontLoad = Promise<{ readonly backend: string; readonly reason?: string | undefined }>

/**
 * Mounts App once the fonts have loaded (or failed), with what the first
 * paint needs read from the page (readStartup), so App's init stays pure.
 */
export const boot = (fonts: FontLoad) =>
  Effect.runFork(Effect.gen(function*() {
    yield* Effect.tryPromise({ try: () => fonts, catch: (cause) => new FontsUnavailable({ cause }) }).pipe(
      Effect.flatMap(({ backend, reason }) =>
        reason ? Effect.logWarning(`Sequence Studio: text measurement stays on the ${backend} backend: ${reason}`) : Effect.void
      ),
      Effect.catchTag("FontsUnavailable", ({ cause }) => Effect.logWarning("Sequence Studio: the fonts did not load", cause)),
    )
    return yield* Layer.launch(BrowserHost.mount(App, readStartup(), document.getElementById("root")!))
  }))
