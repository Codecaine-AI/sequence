import { Type } from "@sinclair/typebox";

export const SequenceSurfaceStyleSchema = Type.Object({
  background: Type.Optional(Type.String()),
  margin: Type.Optional(Type.Number()),
  columnGap: Type.Optional(Type.Number()),
  rowGap: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceParticipantStyleSchema = Type.Object({
  fill: Type.Optional(Type.String()),
  stroke: Type.Optional(Type.String()),
  text: Type.Optional(Type.String()),
  padding: Type.Optional(Type.Number()),
  cornerRadius: Type.Optional(Type.Number()),
  opacity: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceLifelineStyleSchema = Type.Object({
  stroke: Type.Optional(Type.String()),
  dash: Type.Optional(Type.Number()),
  opacity: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceMessageStyleSchema = Type.Object({
  stroke: Type.Optional(Type.String()),
  text: Type.Optional(Type.String()),
  labelGap: Type.Optional(Type.Number()),
  opacity: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceActivationStyleSchema = Type.Object({
  fill: Type.Optional(Type.String()),
  stroke: Type.Optional(Type.String()),
  width: Type.Optional(Type.Number()),
  opacity: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceFragmentStyleSchema = Type.Object({
  stroke: Type.Optional(Type.String()),
  labelFill: Type.Optional(Type.String()),
  labelText: Type.Optional(Type.String()),
  bodyOpacity: Type.Optional(Type.Number()),
  padding: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceNoteStyleSchema = Type.Object({
  fill: Type.Optional(Type.String()),
  stroke: Type.Optional(Type.String()),
  text: Type.Optional(Type.String()),
  padding: Type.Optional(Type.Number()),
  opacity: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const styleGroupSchemas = {
  surface: Type.Optional(SequenceSurfaceStyleSchema),
  participant: Type.Optional(SequenceParticipantStyleSchema),
  lifeline: Type.Optional(SequenceLifelineStyleSchema),
  message: Type.Optional(SequenceMessageStyleSchema),
  activation: Type.Optional(SequenceActivationStyleSchema),
  fragment: Type.Optional(SequenceFragmentStyleSchema),
  note: Type.Optional(SequenceNoteStyleSchema),
};

export const styleShortcutSchema = Type.Object({
  accent: Type.Optional(Type.String()),
  fragmentAccent: Type.Optional(Type.String()),
  participantFill: Type.Optional(Type.String()),
  scale: Type.Optional(Type.Number()),
}, { additionalProperties: false });

export const SequenceStyleSchema = Type.Object({
  ...styleShortcutSchema.properties,
  ...styleGroupSchemas,
}, { additionalProperties: false });
