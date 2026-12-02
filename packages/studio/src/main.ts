import { useBrowserFonts } from "@codecaine-ai/text-measure/browser"
import { BrowserHost } from "@effect/ui/html"
import { Data, Effect, Layer } from "effect"

// The root stylesheet first: every view's styles.css comes after it.
import "./index.css"
import { App } from "./App"
import { readStartup } from "./shared/startup"

/**
 * The entry module. It reads what the first paint needs before it
 * (readStartup), and passes it to App as props, so App's init stays pure.
 *
 * Diagrams measure text with the bundled Inter faces. index.css declares them
 * through @codecaine-ai/design-system/fonts.css (the same woff2 files as
 * text-measure's), and useBrowserFonts loads the page's @font-face rules.
 * Loading them before the first render lays every diagram out once, with
 * exact widths. A diagram lays out again by itself on any later backend
 * switch; if loading fails, layout keeps text-measure's advance table.
 */
class FontsUnavailable extends Data.TaggedError("FontsUnavailable")<{ readonly cause: unknown }> {}

const loadFonts = Effect.tryPromise({
  try: () => useBrowserFonts({ timeoutMs: 5_000 }),
  catch: (cause) => new FontsUnavailable({ cause }),
}).pipe(
  Effect.flatMap(({ backend, reason }) =>
    reason ? Effect.logWarning(`Sequence Studio: text measurement stays on the ${backend} backend: ${reason}`) : Effect.void
  ),
  Effect.catchTag("FontsUnavailable", ({ cause }) => Effect.logWarning("Sequence Studio: the fonts did not load", cause)),
)

const start = Effect.gen(function*() {
  yield* loadFonts
  return yield* Layer.launch(
    BrowserHost.mount(
      App,
      readStartup(),
      document.getElementById("root")!,
    ),
  )
})

Effect.runFork(start)
