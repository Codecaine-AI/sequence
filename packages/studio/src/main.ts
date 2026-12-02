import { useBrowserFonts } from "@codecaine-ai/text-measure/browser"

// The root stylesheet first: every view's styles.css comes after it.
import "./index.css"

/**
 * The entry module: small on purpose. Diagrams measure text with the bundled
 * Inter faces. index.css declares them through
 * @codecaine-ai/design-system/fonts.css (the same woff2 files as
 * text-measure's), and useBrowserFonts loads the page's @font-face rules.
 * Starting that load here, before the app's chunk is evaluated, overlaps the
 * font fetch with it. Loading the fonts before the first render lays every
 * diagram out once, with exact widths; a diagram lays out again by itself on
 * any later backend switch, and if loading fails, layout keeps
 * text-measure's advance table.
 */
const fonts = useBrowserFonts({ timeoutMs: 5_000 })

// A chunk the browser keeps after a failed load fails every later load: reload the page.
window.addEventListener("vite:preloadError", () => window.location.reload())

void import("./boot").then(({ boot }) => boot(fonts))
