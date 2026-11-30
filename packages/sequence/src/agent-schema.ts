import { Type, type Static, type TObject, type TProperties } from "@sinclair/typebox";
import { styleGroupSchemas, styleShortcutSchema } from "./style-schema";

/**
 * setStyle payloads are PATCHES, not documents: every field may also be
 * `null`, which clears that field (or a whole element group) from the
 * stored style. Omitted fields are always preserved. Element groups merge
 * one level deep — sending `{ participant: { fill: "#fff" } }` keeps any
 * other participant fields already set.
 */
export interface SequenceSurfaceStylePatch {
  background?: string | null;
  margin?: number | null;
  columnGap?: number | null;
  rowGap?: number | null;
}

export interface SequenceParticipantStylePatch {
  fill?: string | null;
  stroke?: string | null;
  text?: string | null;
  padding?: number | null;
  cornerRadius?: number | null;
  opacity?: number | null;
}

export interface SequenceLifelineStylePatch {
  stroke?: string | null;
  dash?: number | null;
  opacity?: number | null;
}

export interface SequenceMessageStylePatch {
  stroke?: string | null;
  text?: string | null;
  labelGap?: number | null;
  opacity?: number | null;
}

export interface SequenceActivationStylePatch {
  fill?: string | null;
  stroke?: string | null;
  width?: number | null;
  opacity?: number | null;
}

export interface SequenceFragmentStylePatch {
  stroke?: string | null;
  labelFill?: string | null;
  labelText?: string | null;
  bodyOpacity?: number | null;
  padding?: number | null;
}

export interface SequenceNoteStylePatch {
  fill?: string | null;
  stroke?: string | null;
  text?: string | null;
  padding?: number | null;
  opacity?: number | null;
}

export interface SequenceStylePatch {
  accent?: string | null;
  fragmentAccent?: string | null;
  participantFill?: string | null;
  scale?: number | null;
  surface?: SequenceSurfaceStylePatch | null;
  participant?: SequenceParticipantStylePatch | null;
  lifeline?: SequenceLifelineStylePatch | null;
  message?: SequenceMessageStylePatch | null;
  activation?: SequenceActivationStylePatch | null;
  fragment?: SequenceFragmentStylePatch | null;
  note?: SequenceNoteStylePatch | null;
}

export type SequenceAgentPatchOperation =
  | { type: "setProgram"; program: string }
  | { type: "setStyle"; style: SequenceStylePatch }
  | { type: "setTitle"; title: string };

function nullableFields<Properties extends TProperties>(schema: TObject<Properties>) {
  // The union is optional as a whole. Its value branch has no optional marker.
  const required = Type.Required(schema);
  return Type.Mapped(
    Type.KeyOf(required),
    (key) => Type.Optional(Type.Union([Type.Index(required, key), Type.Null()])),
    { additionalProperties: false },
  );
}

function nullableGroup<Properties extends TProperties>(schema: TObject<Properties>) {
  return Type.Optional(Type.Union([nullableFields(schema), Type.Null()]));
}

function nullableGroups<Groups extends Record<string, TObject>>(groups: Groups) {
  // Object.fromEntries loses the link between each key and its schema type.
  return Object.fromEntries(
    Object.entries(groups).map(([key, schema]) => [key, nullableGroup(schema)]),
  ) as { [Key in keyof Groups]: ReturnType<typeof nullableGroup<Groups[Key]["properties"]>> };
}

const patchGroups = nullableGroups(styleGroupSchemas);
const styleGroupNames = Object.keys(styleGroupSchemas).join(", ");
const styleShortcutNames = Object.keys(styleShortcutSchema.properties).join(", ");

export const SequenceSurfaceStylePatchSchema = patchGroups.surface.anyOf[0];
export const SequenceParticipantStylePatchSchema = patchGroups.participant.anyOf[0];
export const SequenceLifelineStylePatchSchema = patchGroups.lifeline.anyOf[0];
export const SequenceMessageStylePatchSchema = patchGroups.message.anyOf[0];
export const SequenceActivationStylePatchSchema = patchGroups.activation.anyOf[0];
export const SequenceFragmentStylePatchSchema = patchGroups.fragment.anyOf[0];
export const SequenceNoteStylePatchSchema = patchGroups.note.anyOf[0];

export const SequenceStylePatchSchema = Type.Object({
  ...nullableFields(styleShortcutSchema).properties,
  ...patchGroups,
}, {
  additionalProperties: false,
  description: `Style patch deep-merged one level into the document style. Element groups (${styleGroupNames}) merge per-field; the shortcut fields (${styleShortcutNames}) merge as before. null clears a field or a whole group; omitted fields are preserved.`,
});

type MutuallyAssignable<A, B> = A extends B ? (B extends A ? true : never) : never;
const _stylePatchTypesMatch: MutuallyAssignable<
  Static<typeof SequenceStylePatchSchema>,
  SequenceStylePatch
> = true;
void _stylePatchTypesMatch;

export const SetProgramParamsSchema = Type.Object({
  program: Type.String({
    description: "The complete sequence program. Always send the whole program, never a patch or partial fragment.",
  }),
}, { additionalProperties: false });

export const SetStyleParamsSchema = Type.Object({
  style: SequenceStylePatchSchema,
}, { additionalProperties: false });

export const SetTitleParamsSchema = Type.Object({
  title: Type.String({ description: "The document title." }),
}, { additionalProperties: false });

export const SetProgramOperationSchema = Type.Object({
  type: Type.Literal("setProgram"),
  ...SetProgramParamsSchema.properties,
}, { additionalProperties: false });

export const SetStyleOperationSchema = Type.Object({
  type: Type.Literal("setStyle"),
  ...SetStyleParamsSchema.properties,
}, { additionalProperties: false });

export const SetTitleOperationSchema = Type.Object({
  type: Type.Literal("setTitle"),
  ...SetTitleParamsSchema.properties,
}, { additionalProperties: false });

export const SequenceAgentPatchOperationSchema = Type.Union([
  SetProgramOperationSchema,
  SetStyleOperationSchema,
  SetTitleOperationSchema,
]);

export const SEQUENCE_AGENT_PATCH_OPERATIONS: {
  type: string;
  description: string;
  params: TObject;
}[] = [
  {
    type: "setProgram",
    description: "Replace sequence structure using a complete whole-program rewrite. Send every participant and item; do not send patches. Styling is set separately with setStyle and must never appear in the program.",
    params: SetProgramParamsSchema,
  },
  {
    type: "setStyle",
    description: `Deep-merge visual style fields one level: element groups (${styleGroupNames}) merge per-field, shortcuts merge as before, and null clears a field or group. Omitted fields are preserved. Use this for styling; styling is deliberately absent from the sequence program.`,
    params: SetStyleParamsSchema,
  },
  {
    type: "setTitle",
    description: "Set the document title without changing sequence structure or style.",
    params: SetTitleParamsSchema,
  },
];

const _operationTypesMatch: MutuallyAssignable<
  Static<typeof SequenceAgentPatchOperationSchema>,
  SequenceAgentPatchOperation
> = true;
void _operationTypesMatch;
