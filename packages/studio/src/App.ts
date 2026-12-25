import { SequenceDocument, SequenceStylePatch } from "@codecaine-ai/sequence"
import { Command, Component, Head, Subscription, UiSchema } from "@effect/ui"
import { Html, HtmlCommand, HtmlHead, HtmlSubscription } from "@effect/ui/html"
import { Effect, Layer, Schema, Stream } from "effect"

import { InspectorClose, resolveNav, Shell, type NavSection } from "./_components/AppShell"
import { isToggleShortcut } from "./_components/AppShell/utils"
import { DraftEditor } from "./_components/EditorPage/_components/DraftEditor"
import { SaveNotice } from "./_components/EditorPage/_components/DraftEditor/_components/SaveNotice"
import { RailTab, StyleRail } from "./_components/EditorPage/_components/DraftEditor/_components/StyleRail"
import { RAIL_TABS } from "./_components/EditorPage/_components/DraftEditor/_components/StyleRail/constants"
import { TitleField, TitleInput } from "./_components/EditorPage/_components/DraftEditor/_components/TitleInput"
import {
  committedTitle,
  DraftRef,
  EditorState,
  formatProgram,
  openEditor,
  parseProgram,
  patchStyle,
  typedProgram,
  unsaved,
} from "./_components/EditorPage/_components/DraftEditor/editor"
import { StatusPage } from "./_components/EditorPage/_components/StatusPage"
import { GalleryPage } from "./_components/GalleryPage"
import { StyleToggle, StyleToggleButton } from "./_components/StyleToggle"
import { Theme, ThemeToggle } from "./_components/ThemeToggle"
import { StudioDraft } from "./shared/draft-store"
import { FixtureKey, MINIMAL_FIXTURE, STUDIO_FIXTURES, cloneSequenceDocument, nextDraftId } from "./shared/fixtures"
import { SECTION_KEY_PREFIX, SIDEBAR_KEY, STYLE_OPEN_KEY, THEME_KEY } from "./shared/prefs"
import { StudioStorage } from "./shared/StudioStorage"

/**
 * Sequence Studio: a gallery of examples and local drafts, and an editor for
 * one opened draft, inside the design-system app shell. The sidebar navigates
 * between the gallery and the drafts, the topbar holds the page title and
 * actions, and the Style rail is the inspector.
 *
 * The routing is in memory: the pages have no URLs, so nav rows are buttons
 * and their hrefs are virtual paths for resolveNav. App owns the open
 * editor's state, because the editor shows in three places of the shell: the
 * title field in the topbar, the save notice in the actions and the rail in
 * the inspector.
 */

const APP_NAME = "Sequence Studio"
const GALLERY_PATH = "/"
const DRAFT_PATH_PREFIX = "/drafts/"
const draftPath = (draftId: string): string => `${DRAFT_PATH_PREFIX}${encodeURIComponent(draftId)}`

export const Route = UiSchema.TaggedEnum({
  Gallery: {},
  /** The open draft: the id and the generation it had when it was opened. */
  Editor: { draft: DraftRef },
})
export type Route = typeof Route.Type

const Notice = Schema.Literals(["idle", "saved"])
type Notice = typeof Notice.Type

/** What the entry module read before the first paint: the stored drafts and preferences, and the platform. */
const AppProps = Schema.Struct({
  initialDrafts: Schema.Array(StudioDraft),
  initialTheme: Theme,
  initialStyleOpen: Schema.Boolean,
  initialSidebarCollapsed: Schema.Boolean,
  initialSectionsOpen: Schema.Record(Schema.String, Schema.Boolean),
  /** The sidebar shortcut's text for tooltips: ⌘\ or Ctrl+\. */
  shortcut: Schema.String,
})
type AppProps = typeof AppProps.Type

const AppModel = Schema.Struct({
  route: Route,
  /** The stored drafts, newest first, as last read. */
  drafts: Schema.Array(StudioDraft),
  creationFailed: Schema.Boolean,
  theme: Theme,
  styleOpen: Schema.Boolean,
  sidebarCollapsed: Schema.Boolean,
  sectionsOpen: Schema.Record(Schema.String, Schema.Boolean),
  railTab: RailTab,
  notice: Notice,
  /** The open draft's editor; null on the gallery. */
  editor: Schema.NullOr(EditorState),
})
type AppModel = typeof AppModel.Type

export const AppMessage = UiSchema.TaggedEnum({
  ClickedNavRow: { href: Schema.String },
  ClickedNewSequence: {},
  ClickedExampleCard: { key: FixtureKey },
  ClickedDraftCard: { draftId: Schema.String },
  ClickedRenameDraftCard: { draftId: Schema.String },
  ClickedDeleteDraftCard: { draftId: Schema.String },
  ClickedBackToGallery: {},
  SucceededCreateDraft: { draft: StudioDraft, drafts: Schema.Array(StudioDraft) },
  FailedCreateDraft: {},
  CompletedRenameDraftCard: { drafts: Schema.Array(StudioDraft) },
  CompletedDeleteDraftCard: { drafts: Schema.Array(StudioDraft) },
  ChangedStoredDrafts: {},
  CompletedReadDrafts: { drafts: Schema.Array(StudioDraft) },
  ClickedStyleToggle: {},
  ClickedCloseInspector: {},
  PressedInspectorEscape: {},
  ClickedThemeToggle: {},
  ClickedSidebarToggle: {},
  PressedSidebarShortcut: { repeat: Schema.Boolean },
  UpdatedProgram: { program: Schema.String },
  CompletedWaitBeforeParse: {},
  ClickedFormat: {},
  HidPage: {},
  UpdatedTitle: { title: Schema.String },
  PressedTitleEnter: {},
  PressedTitleEscape: {},
  BlurredTitle: {},
  SucceededRenameDraft: { draftId: Schema.String, title: Schema.String, drafts: Schema.Array(StudioDraft) },
  FailedRenameDraft: {},
  PatchedStyle: { style: SequenceStylePatch },
  ClickedRailTab: { tab: RailTab },
  ToggledRailSection: { id: Schema.String },
  SucceededSaveDraft: { draftId: Schema.String, snapshot: Schema.String, leaving: Schema.Boolean, drafts: Schema.Array(StudioDraft) },
  FailedSaveDraft: { leaving: Schema.Boolean },
  CompletedWaitBeforeHidingNotice: {},
})
export type AppMessage = typeof AppMessage.Type

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

/** Copies a document into a new draft with the lowest free `draft-N` id. */
export class CreateDraft extends Command.Service<CreateDraft>()("studio/CreateDraft", {
  args: { source: SequenceDocument, title: Schema.String },
  success: AppMessage,
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return Effect.fnUntraced(function*({ source, title }) {
      const copy = cloneSequenceDocument(source)
      copy.id = nextDraftId(yield* storage.listDrafts)
      const created = yield* storage.createDraft(copy, title)
      return created === undefined
        ? AppMessage.FailedCreateDraft()
        : AppMessage.SucceededCreateDraft({ draft: created, drafts: yield* storage.listDrafts })
    })
  }))
}

/** Asks for a draft's new title with the native prompt, and stores a changed one. */
class RenameDraftCard extends Command.Service<RenameDraftCard>()("studio/RenameDraftCard", {
  args: { draft: DraftRef, title: Schema.String },
  success: AppMessage,
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return Effect.fnUntraced(function*({ draft, title }) {
      const requested = (yield* storage.prompt("Rename draft", title))?.trim()
      if (requested !== undefined && requested !== "" && requested !== title) yield* storage.renameDraft(draft, requested)
      return AppMessage.CompletedRenameDraftCard({ drafts: yield* storage.listDrafts })
    })
  }))
}

/** Deletes a draft once the native confirm says yes. */
class DeleteDraftCard extends Command.Service<DeleteDraftCard>()("studio/DeleteDraftCard", {
  args: { draft: DraftRef, title: Schema.String },
  success: AppMessage,
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return Effect.fnUntraced(function*({ draft, title }) {
      if (yield* storage.confirm(`Delete "${title}"?`)) yield* storage.deleteDraft(draft)
      return AppMessage.CompletedDeleteDraftCard({ drafts: yield* storage.listDrafts })
    })
  }))
}

/** Stores the title the editor's title field committed. */
class RenameDraft extends Command.Service<RenameDraft>()("studio/RenameDraft", {
  args: { draft: DraftRef, title: Schema.String },
  success: AppMessage,
  mode: "queue",
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return Effect.fnUntraced(function*({ draft, title }) {
      return (yield* storage.renameDraft(draft, title))
        ? AppMessage.SucceededRenameDraft({ draftId: draft.id, title, drafts: yield* storage.listDrafts })
        : AppMessage.FailedRenameDraft()
    })
  }))
}

/** Autosaves the editor's document. `leaving` marks the last save as the editor closes. */
export class SaveDraft extends Command.Service<SaveDraft>()("studio/SaveDraft", {
  args: { draft: DraftRef, document: SequenceDocument, leaving: Schema.Boolean },
  success: AppMessage,
  mode: "queue",
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return Effect.fnUntraced(function*({ draft, document, leaving }) {
      return (yield* storage.saveDraft(draft, document))
        ? AppMessage.SucceededSaveDraft({ draftId: draft.id, snapshot: JSON.stringify(document), leaving, drafts: yield* storage.listDrafts })
        : AppMessage.FailedSaveDraft({ leaving })
    })
  }))
}

/** Reads the stored drafts again: on a page change, and after another tab changed them. */
export class ReadDrafts extends Command.Service<ReadDrafts>()("studio/ReadDrafts", {
  success: AppMessage,
  mode: "switch",
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return () => Effect.map(storage.listDrafts, (drafts) => AppMessage.CompletedReadDrafts({ drafts }))
  }))
}

/** Stores one preference. Only an explicit choice is stored. */
export class StorePreference extends Command.Service<StorePreference>()("studio/StorePreference", {
  args: { key: Schema.String, value: Schema.String },
  success: Component.Noop,
}) {
  static readonly layer = this.toLayer(Effect.gen(function*() {
    const storage = yield* StudioStorage
    return ({ key, value }) => Effect.as(storage.writePreference(key, value), Component.noop)
  }))
}

/** The program's verdict waits for 150 ms of quiet; each keystroke starts the wait again. */
export const WaitBeforeParse = Command.make("WaitBeforeParse", { mode: "switch" }, () =>
  Effect.as(Effect.sleep("150 millis"), AppMessage.CompletedWaitBeforeParse()))

/** The "Saved" notice shows for 1.1 s after the last save or rename. */
export const WaitBeforeHidingNotice = Command.make("WaitBeforeHidingNotice", { mode: "switch" }, () =>
  Effect.as(Effect.sleep("1100 millis"), AppMessage.CompletedWaitBeforeHidingNotice()))

const focus = (ref: typeof StyleToggleButton | typeof InspectorClose) =>
  HtmlCommand.Focus.make({ ref, options: { preventScroll: true } }).pipe(Command.asNoop)

// ---------------------------------------------------------------------------
// The component
// ---------------------------------------------------------------------------

const AppDef = Html.component({
  name: "App",
  props: AppProps,
  model: AppModel,
  message: AppMessage,
})

/** The `$` an update handler gets. */
type Step = Component.Update<AppModel, AppMessage, never, AppProps>

/** The editor's draft as stored now, or undefined when another tab deleted it or reused its id. */
const currentDraft = (model: AppModel): StudioDraft | undefined =>
  model.route._tag === "Editor"
    ? findDraft(model.drafts, model.route.draft)
    : undefined

const findDraft = (drafts: ReadonlyArray<StudioDraft>, ref: DraftRef): StudioDraft | undefined =>
  drafts.find((draft) => draft.id === ref.id && draft.generation === ref.generation)

const routeTo = (drafts: ReadonlyArray<StudioDraft>, path: string): Route => {
  if (!path.startsWith(DRAFT_PATH_PREFIX)) return Route.Gallery()
  const id = decodeURIComponent(path.slice(DRAFT_PATH_PREFIX.length))
  const generation = drafts.find((draft) => draft.id === id)?.generation
  return Route.Editor({ draft: generation === undefined ? { id } : { id, generation } })
}

const sameRoute = (a: Route, b: Route): boolean =>
  a._tag === b._tag &&
  (a._tag === "Gallery" || (b._tag === "Editor" && a.draft.id === b.draft.id && a.draft.generation === b.draft.generation))

/**
 * Leaves the open editor: a program still waiting for its verdict is parsed
 * now, and a valid one is saved as the last save of this editor.
 */
const leaveEditor = ($: Step) => {
  const editor = $.model.editor
  if (editor === null || editor.parseState !== "pending") return undefined
  const parsed = parseProgram(editor)
  const changed = parsed.parseState === "valid" ? unsaved(parsed) : undefined
  return changed === undefined ? undefined : SaveDraft.make({ draft: editor.draft, document: changed, leaving: true })
}

/** Opens a route: the editor starts from the stored draft, and the nav reads the drafts again. */
const navigate = ($: Step, route: Route) => {
  const save = leaveEditor($)
  const same = sameRoute($.model.route, route)
  const draft = route._tag === "Editor" ? findDraft($.model.drafts, route.draft) : undefined
  const step = $.evolve({
    route,
    creationFailed: false,
    editor: same ? $.model.editor : draft === undefined ? null : openEditor(draft),
    notice: same ? $.model.notice : "idle",
  })
  const saved = save !== undefined && !same ? step.run(save) : step
  return saved.run(ReadDrafts.make())
}

/** The save of the editor's document, or undefined when the store already holds it. */
const autosave = (editor: EditorState) => {
  const changed = unsaved(editor)
  return changed === undefined ? undefined : SaveDraft.make({ draft: editor.draft, document: changed, leaving: false })
}

/** Changes the open editor, and saves a document that changed. */
const withEditor = ($: Step, change: (editor: EditorState) => EditorState) => {
  const editor = $.model.editor
  if (editor === null) return $.model
  const next = change(editor)
  const save = autosave(next)
  const step = $.evolve({ editor: next })
  return save === undefined ? step : step.run(save)
}

const storeStyleOpen = (open: boolean) => StorePreference.make({ key: STYLE_OPEN_KEY, value: String(open) })

/** Closing the inspector from inside it returns focus to the Style toggle. */
const closeStyle = ($: Step) =>
  $.evolve({ styleOpen: false }).run(storeStyleOpen(false)).run(focus(StyleToggleButton))

const toggleSidebar = ($: Step) => {
  const collapsed = !$.model.sidebarCollapsed
  return $.evolve({ sidebarCollapsed: collapsed }).run(StorePreference.make({ key: SIDEBAR_KEY, value: collapsed ? "collapsed" : "expanded" }))
}

export const AppNoDeps = AppDef.make({
  init: ($) => ({
    route: Route.Gallery(),
    drafts: $.props.initialDrafts,
    creationFailed: false,
    theme: $.props.initialTheme,
    styleOpen: $.props.initialStyleOpen,
    sidebarCollapsed: $.props.initialSidebarCollapsed,
    sectionsOpen: $.props.initialSectionsOpen,
    railTab: RAIL_TABS[0] ?? "layout",
    notice: "idle",
    editor: null,
  }),
  update: {
    ClickedNavRow: ($, { href }) => navigate($, routeTo($.model.drafts, href)),
    ClickedBackToGallery: ($) => navigate($, Route.Gallery()),
    ClickedDraftCard: ($, { draftId }) => navigate($, routeTo($.model.drafts, draftPath(draftId))),
    ClickedNewSequence: ($) => $.run(CreateDraft.make({ source: MINIMAL_FIXTURE.document, title: "Untitled sequence" })),
    ClickedExampleCard: ($, { key }) => {
      const fixture = STUDIO_FIXTURES.find((entry) => entry.key === key) ?? MINIMAL_FIXTURE
      return $.run(CreateDraft.make({ source: fixture.document, title: fixture.label }))
    },
    SucceededCreateDraft: ($, { draft, drafts }) =>
      $.evolve({
        drafts,
        route: Route.Editor({ draft: draft.generation === undefined ? { id: draft.id } : { id: draft.id, generation: draft.generation } }),
        creationFailed: false,
        editor: openEditor(draft),
        notice: "idle",
      }),
    FailedCreateDraft: ($) => $.evolve({ creationFailed: true }),
    ClickedRenameDraftCard: ($, { draftId }) => {
      const draft = $.model.drafts.find((entry) => entry.id === draftId)
      return draft === undefined ? $.model : $.run(RenameDraftCard.make({ draft: refOf(draft), title: draft.title }))
    },
    ClickedDeleteDraftCard: ($, { draftId }) => {
      const draft = $.model.drafts.find((entry) => entry.id === draftId)
      return draft === undefined ? $.model : $.run(DeleteDraftCard.make({ draft: refOf(draft), title: draft.title }))
    },
    CompletedRenameDraftCard: ($, { drafts }) => $.evolve({ drafts }),
    CompletedDeleteDraftCard: ($, { drafts }) => $.evolve({ drafts }),
    ChangedStoredDrafts: ($) => $.run(ReadDrafts.make()),
    CompletedReadDrafts: ($, { drafts }) => $.evolve({ drafts }),
    ClickedStyleToggle: ($) =>
      $.model.styleOpen
        ? closeStyle($)
        : $.evolve({ styleOpen: true }).run(storeStyleOpen(true)).run(focus(InspectorClose)),
    ClickedCloseInspector: closeStyle,
    PressedInspectorEscape: closeStyle,
    ClickedThemeToggle: ($) => {
      const theme = $.model.theme === "dark" ? "light" : "dark"
      return $.evolve({ theme }).run(StorePreference.make({ key: THEME_KEY, value: theme }))
    },
    ClickedSidebarToggle: toggleSidebar,
    PressedSidebarShortcut: ($, { repeat }) => (repeat ? $.model : toggleSidebar($)),
    UpdatedProgram: ($, { program }) =>
      $.model.editor === null ? $.model : $.evolve({ editor: typedProgram($.model.editor, program) }).run(WaitBeforeParse.make()),
    CompletedWaitBeforeParse: ($) =>
      $.model.editor?.parseState === "pending" ? withEditor($, parseProgram) : $.model,
    HidPage: ($) =>
      $.model.editor?.parseState === "pending" ? withEditor($, parseProgram) : $.model,
    ClickedFormat: ($) => {
      const editor = $.model.editor
      if (editor === null) return $.model
      const formatted = formatProgram(editor)
      const step = $.evolve({ editor: formatted })
      return formatted.parseState === "pending" ? step.run(WaitBeforeParse.make()) : step
    },
    UpdatedTitle: ($, { title }) => ($.model.editor === null ? $.model : $.evolve({ editor: { ...$.model.editor, title } })),
    PressedTitleEnter: ($) => $.run(HtmlCommand.Blur.make({ ref: TitleField }).pipe(Command.asNoop)),
    PressedTitleEscape: ($) =>
      $.model.editor === null
        ? $.model
        : $.evolve({ editor: { ...$.model.editor, title: $.model.editor.savedTitle } })
          .run(HtmlCommand.Blur.make({ ref: TitleField }).pipe(Command.asNoop)),
    BlurredTitle: ($) => {
      const editor = $.model.editor
      if (editor === null) return $.model
      const title = committedTitle(editor)
      return title === undefined
        ? $.evolve({ editor: { ...editor, title: editor.savedTitle } })
        : $.run(RenameDraft.make({ draft: editor.draft, title }))
    },
    SucceededRenameDraft: ($, { draftId, title, drafts }) => {
      const editor = $.model.editor
      const renamed = editor !== null && editor.draft.id === draftId ? { ...editor, title, savedTitle: title } : editor
      return $.evolve({ drafts, editor: renamed, notice: "saved" }).run(WaitBeforeHidingNotice.make())
    },
    FailedRenameDraft: ($) => $.evolve({ notice: "idle" }),
    PatchedStyle: ($, { style }) => withEditor($, (editor) => patchStyle(editor, style)),
    ClickedRailTab: ($, { tab }) => $.evolve({ railTab: tab }),
    ToggledRailSection: ($, { id }) => {
      const open = !($.model.sectionsOpen[id] ?? true)
      return $.evolve({ sectionsOpen: { ...$.model.sectionsOpen, [id]: open } })
        .run(StorePreference.make({ key: `${SECTION_KEY_PREFIX}${id}`, value: String(open) }))
    },
    SucceededSaveDraft: ($, { draftId, snapshot, leaving, drafts }) => {
      const editor = $.model.editor
      const saved = editor !== null && editor.draft.id === draftId ? { ...editor, savedSnapshot: snapshot } : editor
      // The last save of an editor refreshes the nav; a save while editing keeps its order, as it was opened.
      return leaving
        ? $.evolve({ editor: saved, drafts })
        : $.evolve({ editor: saved, notice: "saved" }).run(WaitBeforeHidingNotice.make())
    },
    FailedSaveDraft: ($, { leaving }) => (leaving ? $.model : $.evolve({ notice: "idle" })),
    CompletedWaitBeforeHidingNotice: ($) => $.evolve({ notice: "idle" }),
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onDocument(
      "keydown",
      (key) => (!key.defaultPrevented && isToggleShortcut(key) ? AppMessage.PressedSidebarShortcut({ repeat: key.repeat }) : undefined),
      { preventDefault: true },
    ),
    Subscription.make(
      "draft-changes",
      Stream.unwrap(Effect.map(StudioStorage, (storage) => storage.draftChanges)).pipe(Stream.map(() => AppMessage.ChangedStoredDrafts())),
    ),
    // A program still waiting for its verdict lands before the page goes away. It listens
    // while an editor is open, so the first keystroke does not have to start it in time.
    model.editor !== null &&
      Subscription.make(
        "page-hide",
        Stream.unwrap(Effect.map(StudioStorage, (storage) => storage.pageHides)).pipe(Stream.map(() => AppMessage.HidPage())),
      ),
  ],
  head: ({ model }) => [
    // The document title is the page's h1 (layout.md rule 10).
    Head.title(pageTitle(model)),
    // tokens.css and every --ds-* alias in index.css follow data-theme on <html>.
    HtmlHead.htmlData("data-theme", model.theme),
  ],
  view: (h, model) => {
    const draft = currentDraft(model)
    // The one answer to "does the open draft exist": the topbar, the inspector
    // and the page all follow it, so a draft deleted in another tab gives the
    // not-found page, never a mix of not-found chrome and a live editor.
    const editor = draft !== undefined ? model.editor : null
    const sections: NavSection[] = [
      {
        id: "primary",
        label: "Primary",
        items: [
          {
            id: "gallery",
            label: "Gallery",
            href: GALLERY_PATH,
            icon: "gallery",
            children: model.drafts.map((entry) => ({ id: entry.id, label: entry.title, href: draftPath(entry.id) })),
          },
        ],
      },
    ]
    const path = model.route._tag === "Editor" ? draftPath(model.route.draft.id) : GALLERY_PATH
    const theme = ThemeToggle(h, { theme: model.theme, onToggle: AppMessage.ClickedThemeToggle() })
    return Shell(h, {
      appName: APP_NAME,
      sections: resolveNav(sections, path),
      lane: model.route._tag === "Editor" ? "full" : undefined,
      collapsed: model.sidebarCollapsed,
      shortcut: h.props.shortcut,
      onToggleSidebar: AppMessage.ClickedSidebarToggle(),
      onNavigate: (href) => AppMessage.ClickedNavRow({ href }),
      title: [
        editor !== null
          ? h.span.class("studio-title-slot").children(
            TitleInput(h, {
              value: editor.title,
              onInput: (title) => AppMessage.UpdatedTitle({ title }),
              onKeyDown: ({ key }) =>
                key === "Enter" ? AppMessage.PressedTitleEnter() : key === "Escape" ? AppMessage.PressedTitleEscape() : undefined,
              onBlur: AppMessage.BlurredTitle(),
            }),
          )
          : pageTitle(model),
      ],
      actions: editor !== null
        ? [
          h.span.key("save-notice").class("studio-actions-slot").children(SaveNotice(h, model.notice === "saved")),
          StyleToggle(h, { open: model.styleOpen, onToggle: AppMessage.ClickedStyleToggle() }),
          theme,
        ]
        : model.route._tag === "Editor"
        ? [theme]
        : [
          h.button
            .key("new-sequence")
            .attr("type", "button")
            .class("btn btn-primary")
            .on("click", AppMessage.ClickedNewSequence())
            .children(h.span.attr("aria-hidden", "true").children("+"), " New sequence"),
          theme,
        ],
      inspector: editor !== null
        ? {
          title: "Style",
          open: model.styleOpen,
          onClose: AppMessage.ClickedCloseInspector(),
          // An Escape that cancels IME composition is not a close.
          onKeyDown: ({ key, composing }) => (key === "Escape" && !composing ? AppMessage.PressedInspectorEscape() : undefined),
          content: [h.div.class("studio-inspector-slot").children(
            StyleRail(h, {
              style: editor.doc.style,
              onPatch: (style) => AppMessage.PatchedStyle({ style }),
              tab: model.railTab,
              onSelectTab: (tab) => AppMessage.ClickedRailTab({ tab }),
              sections: { open: model.sectionsOpen, onToggle: (id) => AppMessage.ToggledRailSection({ id }) },
            }),
          )],
        }
        : undefined,
      children: [
        model.creationFailed &&
          h.p.key("creation-failed").attr("role", "alert").children(
            "Could not create the draft. Check browser storage or free up space, then try again.",
          ),
        model.route._tag === "Gallery"
          ? GalleryPage(h, {
              drafts: model.drafts,
              onOpenExample: (key) => AppMessage.ClickedExampleCard({ key }),
              onOpenDraft: (draftId) => AppMessage.ClickedDraftCard({ draftId }),
              onRenameDraft: (draftId) => AppMessage.ClickedRenameDraftCard({ draftId }),
              onDeleteDraft: (draftId) => AppMessage.ClickedDeleteDraftCard({ draftId }),
            }).key("gallery")
          : editor !== null
          ? DraftEditor(h, {
            editor,
            onProgramInput: (program) => AppMessage.UpdatedProgram({ program }),
            onFormat: AppMessage.ClickedFormat(),
          }).key(`editor:${editor.draft.id}:${editor.draft.generation ?? ""}`)
          : StatusPage(h, { message: "This draft was not found.", onBack: AppMessage.ClickedBackToGallery() }).key("missing"),
      ],
    })
  },
})

function refOf(draft: StudioDraft): DraftRef {
  return draft.generation === undefined ? { id: draft.id } : { id: draft.id, generation: draft.generation }
}

function pageTitle(model: AppModel): string {
  return model.route._tag === "Gallery" ? APP_NAME : (currentDraft(model)?.title ?? "Draft not found")
}

export const App = AppNoDeps.pipe(
  Component.provide(
    Layer.mergeAll(
      CreateDraft.layer,
      RenameDraftCard.layer,
      DeleteDraftCard.layer,
      RenameDraft.layer,
      SaveDraft.layer,
      ReadDrafts.layer,
      StorePreference.layer,
    ).pipe(Layer.provideMerge(StudioStorage.layer)),
  ),
)
