import { BrowserHost } from "@effect/ui/html"
import { Effect, Exit, Scope } from "effect"

import { App } from "../src/App"
import { readStartup } from "../src/shared/startup"

const mounted: Array<{ node: HTMLElement; scope: Scope.Closeable }> = []

/** Mounts the whole app, as main.ts does, on the test's DOM with the real draft store. */
export async function mountApp(): Promise<HTMLElement> {
  const node = document.createElement("div")
  document.body.append(node)
  const scope = Scope.makeUnsafe("sequential")
  await Effect.runPromise(BrowserHost.mountEffect(App, readStartup(), node, { head: false }).pipe(Scope.provide(scope)))
  mounted.push({ node, scope })
  // Subscriptions start on the scheduler after the first render: wait for them, so the app hears page events.
  await new Promise((resolve) => setTimeout(resolve, 50))
  return node
}

/** Unmounts every app a test mounted, and clears the storage. */
export async function unmountApps(): Promise<void> {
  for (const { node, scope } of mounted.splice(0)) {
    await Effect.runPromise(Scope.close(scope, Exit.void))
    node.remove()
  }
  document.body.innerHTML = ""
  window.localStorage.clear()
}
