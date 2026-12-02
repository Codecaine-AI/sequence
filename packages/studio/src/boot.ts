import { BrowserHost } from "@effect/ui/html"
import { Data, Effect, Layer } from "effect"

import { App } from "./App"
import { readStartup } from "./shared/startup"

class FontsUnavailable extends Data.TaggedError("FontsUnavailable")<{ readonly cause: unknown }> {}

// Dev only: the DevTools client logs each session to the machine's DevTools server
// (EFFECT_UI_DEVTOOLS_SERVER, else port 4774). A build folds import.meta.env.DEV to false,
// so it drops devLayer, its error class and the import: a production build holds no DevTools client.
const devLayer = () => {
  class DevLayerUnavailable extends Data.TaggedError("DevLayerUnavailable")<{ readonly cause: unknown }> {}
  return Layer.unwrap(
    Effect.tryPromise({
      try: () => import("@effect/ui-devtools"),
      catch: (cause) => new DevLayerUnavailable({ cause }),
    }).pipe(
      Effect.map(({ DevTools }) =>
        DevTools.layer({ server: import.meta.env.EFFECT_UI_DEVTOOLS_SERVER ?? "http://127.0.0.1:4774" }),
      ),
    ),
  )
}
const DevLive = import.meta.env.DEV ? devLayer() : Layer.empty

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
    return yield* Layer.launch(
      BrowserHost.mount(App, readStartup(), document.getElementById("root")!).pipe(Layer.provide(DevLive)),
    )
  }))
