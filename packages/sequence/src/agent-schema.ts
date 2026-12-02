import { Type, type Static, type TObject, type TProperties } from "@sinclair/typebox";
import { styleGroupSchemas, styleShortcutSchema } from "./style-schema";
import { Schema } from "effect"

/**
 * setStyle payloads are PATCHES, not documents: every field may also be
 * `null`, which clears that field (or a whole element group) from the
 * stored style. Omitted fields are always preserved. Element groups merge
 * one level deep — sending `{ participant: { fill: "#fff" } }` keeps any
 * other participant fields already set.
 */
export const SequenceSurfaceStylePatch = Schema.Struct({
  background: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  margin: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  columnGap: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  rowGap: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceSurfaceStylePatch = typeof SequenceSurfaceStylePatch.Type

export const SequenceParticipantStylePatch = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  text: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  cornerRadius: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceParticipantStylePatch = typeof SequenceParticipantStylePatch.Type

export const SequenceLifelineStylePatch = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  dash: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceLifelineStylePatch = typeof SequenceLifelineStylePatch.Type

export const SequenceMessageStylePatch = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  text: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  labelGap: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceMessageStylePatch = typeof SequenceMessageStylePatch.Type

export const SequenceActivationStylePatch = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  width: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceActivationStylePatch = typeof SequenceActivationStylePatch.Type

export const SequenceFragmentStylePatch = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  labelFill: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  labelText: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  bodyOpacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceFragmentStylePatch = typeof SequenceFragmentStylePatch.Type

export const SequenceNoteStylePatch = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  text: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number)))
})
export type SequenceNoteStylePatch = typeof SequenceNoteStylePatch.Type

export const SequenceStylePatch = Schema.Struct({
  accent: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  fragmentAccent: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  participantFill: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.String))),
  scale: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(Schema.Number))),
  surface: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceSurfaceStylePatch))),
  participant: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceParticipantStylePatch))),
  lifeline: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceLifelineStylePatch))),
  message: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceMessageStylePatch))),
  activation: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceActivationStylePatch))),
  fragment: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceFragmentStylePatch))),
  note: Schema.mutableKey(Schema.optionalKey(Schema.NullOr(SequenceNoteStylePatch)))
})
export type SequenceStylePatch = typeof SequenceStylePatch.Type

export const SequenceAgentPatchOperation = Schema.Union([Schema.Struct({ type: Schema.mutableKey(Schema.Literal("setProgram")), program: Schema.mutableKey(Schema.String) }), Schema.Struct({ type: Schema.mutableKey(Schema.Literal("setStyle")), style: Schema.mutableKey(SequenceStylePatch) }), Schema.Struct({ type: Schema.mutableKey(Schema.Literal("setTitle")), title: Schema.mutableKey(Schema.String) })])
export type SequenceAgentPatchOperation = typeof SequenceAgentPatchOperation.Type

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
