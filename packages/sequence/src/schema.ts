import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { SequenceStyleSchema } from "./style-schema";
import { Data, Effect, Schema } from "effect"

export const ParticipantKind = Schema.Literals(["actor", "participant"])
export type ParticipantKind = typeof ParticipantKind.Type

export const SequenceParticipant = Schema.Struct({
  id: Schema.mutableKey(Schema.String),
  name: Schema.mutableKey(Schema.String),
  kind: Schema.mutableKey(ParticipantKind),
  label: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  stereotype: Schema.mutableKey(Schema.optionalKey(Schema.String))
})
export type SequenceParticipant = typeof SequenceParticipant.Type

export const MessageLine = Schema.Literals(["sync", "async", "return"])
export type MessageLine = typeof MessageLine.Type

export const SequenceMessage = Schema.Struct({
  kind: Schema.mutableKey(Schema.Literal("message")),
  id: Schema.mutableKey(Schema.String),
  from: Schema.mutableKey(Schema.String),
  to: Schema.mutableKey(Schema.String),
  line: Schema.mutableKey(MessageLine),
  text: Schema.mutableKey(Schema.String)
})
export type SequenceMessage = typeof SequenceMessage.Type

export const FragmentOp = Schema.Literals(["alt", "opt", "loop"])
export type FragmentOp = typeof FragmentOp.Type

export interface SequenceOperand {
  guard?: string;
  items: SequenceItem[];
}

export interface SequenceFragment {
  kind: "fragment";
  id: string;
  op: FragmentOp;
  operands: SequenceOperand[];
}

export const NoteSide = Schema.Literals(["left", "right", "over"])
export type NoteSide = typeof NoteSide.Type

export const SequenceNote = Schema.Struct({
  kind: Schema.mutableKey(Schema.Literal("note")),
  id: Schema.mutableKey(Schema.String),
  anchor: Schema.mutableKey(Schema.String),
  side: Schema.mutableKey(NoteSide),
  text: Schema.mutableKey(Schema.String)
})
export type SequenceNote = typeof SequenceNote.Type

export type SequenceItem = SequenceMessage | SequenceFragment | SequenceNote;

/** Whole-diagram surface. Numeric fields are px (at scale = 1). */
export const SequenceSurfaceStyle = Schema.Struct({
  background: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  margin: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  columnGap: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  rowGap: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceSurfaceStyle = typeof SequenceSurfaceStyle.Type

/** Participant header boxes. Numeric fields are px; opacity is 0..1. */
export const SequenceParticipantStyle = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  text: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  cornerRadius: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceParticipantStyle = typeof SequenceParticipantStyle.Type

/** Lifelines. `dash` is the px dash-pattern length (0 = solid). */
export const SequenceLifelineStyle = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  dash: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceLifelineStyle = typeof SequenceLifelineStyle.Type

/** Message arrows and their labels. `labelGap` is px; opacity is 0..1. */
export const SequenceMessageStyle = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  text: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  labelGap: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceMessageStyle = typeof SequenceMessageStyle.Type

/** Activation bars. `width` is px; opacity is 0..1. */
export const SequenceActivationStyle = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  width: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceActivationStyle = typeof SequenceActivationStyle.Type

/** Combined fragments. `padding` is px; bodyOpacity is a 0..1 tint. */
export const SequenceFragmentStyle = Schema.Struct({
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  labelFill: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  labelText: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  bodyOpacity: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceFragmentStyle = typeof SequenceFragmentStyle.Type

/** Notes. `padding` is px; opacity is 0..1. */
export const SequenceNoteStyle = Schema.Struct({
  fill: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  stroke: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  text: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  padding: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  opacity: Schema.mutableKey(Schema.optionalKey(Schema.Number))
})
export type SequenceNoteStyle = typeof SequenceNoteStyle.Type

/**
 * Document style. The four shortcut fields are the coarse knobs and apply
 * first; per-element groups override them field by field.
 */
export const SequenceStyle = Schema.Struct({
  accent: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  fragmentAccent: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  participantFill: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  scale: Schema.mutableKey(Schema.optionalKey(Schema.Number)),
  surface: Schema.mutableKey(Schema.optionalKey(SequenceSurfaceStyle)),
  participant: Schema.mutableKey(Schema.optionalKey(SequenceParticipantStyle)),
  lifeline: Schema.mutableKey(Schema.optionalKey(SequenceLifelineStyle)),
  message: Schema.mutableKey(Schema.optionalKey(SequenceMessageStyle)),
  activation: Schema.mutableKey(Schema.optionalKey(SequenceActivationStyle)),
  fragment: Schema.mutableKey(Schema.optionalKey(SequenceFragmentStyle)),
  note: Schema.mutableKey(Schema.optionalKey(SequenceNoteStyle))
})
export type SequenceStyle = typeof SequenceStyle.Type

export interface SequenceDocument {
  version: 1;
  id: string;
  title?: string;
  participants: SequenceParticipant[];
  items: SequenceItem[];
  style: SequenceStyle;
}

/**
 * The Effect Schemas of the recursive parts and of the whole document. Effect
 * UI props take a SequenceDocument through `SequenceDocument`, so a document
 * crosses a component boundary as Schema data. `validateSequenceDocument`
 * stays the strict check for documents from outside (it also refuses unknown
 * keys).
 */
export const SequenceOperand: Schema.Codec<SequenceOperand> = Schema.Struct({
  guard: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  items: Schema.mutableKey(Schema.mutable(Schema.Array(Schema.suspend((): Schema.Codec<SequenceItem> => SequenceItem))))
})

export const SequenceFragment: Schema.Codec<SequenceFragment> = Schema.Struct({
  kind: Schema.mutableKey(Schema.Literal("fragment")),
  id: Schema.mutableKey(Schema.String),
  op: Schema.mutableKey(FragmentOp),
  operands: Schema.mutableKey(Schema.mutable(Schema.Array(SequenceOperand)))
})

export const SequenceItem: Schema.Codec<SequenceItem> = Schema.Union([SequenceMessage, SequenceFragment, SequenceNote])

export const SequenceDocument: Schema.Codec<SequenceDocument> = Schema.Struct({
  version: Schema.mutableKey(Schema.Literal(1)),
  id: Schema.mutableKey(Schema.String),
  title: Schema.mutableKey(Schema.optionalKey(Schema.String)),
  participants: Schema.mutableKey(Schema.mutable(Schema.Array(SequenceParticipant))),
  items: Schema.mutableKey(Schema.mutable(Schema.Array(SequenceItem))),
  style: Schema.mutableKey(SequenceStyle)
})

export const ParticipantKindSchema = Type.Union([
  Type.Literal("actor"),
  Type.Literal("participant"),
]);

export const SequenceParticipantSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  kind: ParticipantKindSchema,
  label: Type.Optional(Type.String()),
  stereotype: Type.Optional(Type.String()),
}, { additionalProperties: false });

export const MessageLineSchema = Type.Union([
  Type.Literal("sync"),
  Type.Literal("async"),
  Type.Literal("return"),
]);

export const FragmentOpSchema = Type.Union([
  Type.Literal("alt"),
  Type.Literal("opt"),
  Type.Literal("loop"),
]);

export const NoteSideSchema = Type.Union([
  Type.Literal("left"),
  Type.Literal("right"),
  Type.Literal("over"),
]);

export const SequenceMessageSchema = Type.Object({
  kind: Type.Literal("message"),
  id: Type.String(),
  from: Type.String(),
  to: Type.String(),
  line: MessageLineSchema,
  text: Type.String(),
}, { additionalProperties: false });

export const SequenceNoteSchema = Type.Object({
  kind: Type.Literal("note"),
  id: Type.String(),
  anchor: Type.String(),
  side: NoteSideSchema,
  text: Type.String(),
}, { additionalProperties: false });

export const SequenceItemSchema = Type.Recursive((This) => Type.Union([
  SequenceMessageSchema,
  Type.Object({
    kind: Type.Literal("fragment"),
    id: Type.String(),
    op: FragmentOpSchema,
    operands: Type.Array(Type.Object({
      guard: Type.Optional(Type.String()),
      items: Type.Array(This),
    }, { additionalProperties: false }), { minItems: 1 }),
  }, { additionalProperties: false }),
  SequenceNoteSchema,
]), { $id: "SequenceItem" });

export const SequenceOperandSchema = Type.Object({
  guard: Type.Optional(Type.String()),
  items: Type.Array(SequenceItemSchema),
}, { additionalProperties: false });

export const SequenceFragmentSchema = Type.Object({
  kind: Type.Literal("fragment"),
  id: Type.String(),
  op: FragmentOpSchema,
  operands: Type.Array(SequenceOperandSchema, { minItems: 1 }),
}, { additionalProperties: false });

export {
  SequenceSurfaceStyleSchema,
  SequenceParticipantStyleSchema,
  SequenceLifelineStyleSchema,
  SequenceMessageStyleSchema,
  SequenceActivationStyleSchema,
  SequenceFragmentStyleSchema,
  SequenceNoteStyleSchema,
  SequenceStyleSchema,
} from "./style-schema";

const _styleTypesMatch: MutuallyAssignable<Static<typeof SequenceStyleSchema>, SequenceStyle> = true;
void _styleTypesMatch;

export const SequenceDocumentSchema = Type.Object({
  version: Type.Literal(1),
  id: Type.String(),
  title: Type.Optional(Type.String()),
  participants: Type.Array(SequenceParticipantSchema),
  items: Type.Array(SequenceItemSchema),
  style: SequenceStyleSchema,
}, { additionalProperties: false });

type MutuallyAssignable<A, B> = A extends B ? (B extends A ? true : never) : never;
const _documentTypesMatch: MutuallyAssignable<Static<typeof SequenceDocumentSchema>, SequenceDocument> = true;
void _documentTypesMatch;

export function validateSequenceDocument(value: unknown): { ok: boolean; errors: string[] } {
  const errors = [...Value.Errors(SequenceDocumentSchema, value)].map((error) => {
    const path = error.path || "/";
    return `${path}: ${error.message}`;
  });
  if (errors.length === 0) {
    const document = value as SequenceDocument;
    const participantIds = new Set<string>();
    document.participants.forEach((participant, index) => {
      if (participantIds.has(participant.id)) {
        errors.push(`/participants/${index}/id: participant id ${JSON.stringify(participant.id)} is duplicated`);
      }
      participantIds.add(participant.id);
    });

    const itemIds = new Set<string>();
    const visitItems = (items: SequenceItem[], path: string): void => {
      items.forEach((item, index) => {
        const itemPath = `${path}/${index}`;
        if (itemIds.has(item.id)) {
          errors.push(`${itemPath}/id: item id ${JSON.stringify(item.id)} is duplicated`);
        }
        itemIds.add(item.id);
        if (item.kind === "message") {
          if (!participantIds.has(item.from)) {
            errors.push(`${itemPath}/from: unknown participant id ${JSON.stringify(item.from)}`);
          }
          if (!participantIds.has(item.to)) {
            errors.push(`${itemPath}/to: unknown participant id ${JSON.stringify(item.to)}`);
          }
          return;
        }
        if (item.kind === "note") {
          if (!participantIds.has(item.anchor)) {
            errors.push(`${itemPath}/anchor: unknown participant id ${JSON.stringify(item.anchor)}`);
          }
          return;
        }
        if (item.op !== "alt" && item.operands.length !== 1) {
          errors.push(`${itemPath}/operands: ${item.op} fragments require exactly one operand`);
        }
        if (item.operands[0]?.guard === undefined) {
          errors.push(`${itemPath}/operands/0/guard: the first fragment operand requires a guard`);
        }
        item.operands.forEach((operand, operandIndex) => {
          visitItems(operand.items, `${itemPath}/operands/${operandIndex}/items`);
        });
      });
    };
    visitItems(document.items, "/items");
  }
  return { ok: errors.length === 0, errors };
}

/** A value that is not a valid SequenceDocument. `errors` holds one line per problem. */
export class InvalidSequenceDocument extends Data.TaggedError("InvalidSequenceDocument")<{
  readonly message: string;
  readonly errors: ReadonlyArray<string>;
}> {}

/** Checks an unknown value as a SequenceDocument, or fails with InvalidSequenceDocument. */
export const decodeSequenceDocument = (value: unknown): Effect.Effect<SequenceDocument, InvalidSequenceDocument> => {
  const result = validateSequenceDocument(value);
  return result.ok
    ? Effect.succeed(value as SequenceDocument)
    : Effect.fail(new InvalidSequenceDocument({
      message: `Invalid SequenceDocument:\n${result.errors.join("\n")}`,
      errors: result.errors,
    }));
};

/** Asserts a SequenceDocument for sync callers. It throws InvalidSequenceDocument. */
export function assertSequenceDocument(value: unknown): asserts value is SequenceDocument {
  Effect.runSync(decodeSequenceDocument(value));
}
