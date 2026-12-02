// TODO(port:S-STRUCT) ShellSlots stays a TypeScript type: it uses the type HTMLElement, which has no Schema here.
/**
 * Elements in the app shell that the editor fills through portals: the topbar
 * title (the editable draft title), the topbar actions (the save notice) and
 * the inspector body (the Style rail). Null until the shell has mounted them.
 */
export type ShellSlots = {
  title: HTMLElement | null;
  actions: HTMLElement | null;
  inspector: HTMLElement | null;
};
