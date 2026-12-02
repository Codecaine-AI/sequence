/**
 * The studio's stored preferences, each under its own localStorage key. A
 * blocked or full storage keeps the choice for this page only: a read falls
 * back, a write does nothing.
 */
export const THEME_KEY = "sequence-studio.theme"
export const SIDEBAR_KEY = "sequence-studio.sidebar"
export const STYLE_OPEN_KEY = "sequence-studio.showStyle"
// v2: bumped when the color controls were hidden, so no open state saved by
// the old rail carries over.
export const SECTION_KEY_PREFIX = "sequence-studio.styleRail.v2.section:"

/** The stored text of `key`, or null when nothing is stored or storage is blocked. */
export function readPreference(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writePreference(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Blocked or full: the choice lasts until the page reloads.
  }
}

/** Every stored rail section's open state, by section id. */
export function readSectionsOpen(): Record<string, boolean> {
  const sections: Record<string, boolean> = {}
  try {
    const storage = window.localStorage
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(SECTION_KEY_PREFIX)) sections[key.slice(SECTION_KEY_PREFIX.length)] = storage.getItem(key) === "true"
    }
  } catch {
    // Blocked storage: every section starts open.
  }
  return sections
}
