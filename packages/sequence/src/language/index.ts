import { fromMarkdown } from "mdast-util-from-markdown";

import type {
  FragmentOp,
  MessageLine,
  NoteSide,
  SequenceDocument,
  SequenceFragment,
  SequenceItem,
  SequenceMessage,
  SequenceNote,
  SequenceOperand,
  SequenceParticipant,
} from "../schema";
import { Cause, Data, Effect, Option, Schema } from "effect"

import { invariant } from "../lib/invariant";

export { WRITING_GUIDE } from "./writing-guide";

const INDENT = "  ";
const SAFE_VALUE = /^[A-Za-z0-9_()-]*$/;
const PARTICIPANT_KINDS = new Set(["actor", "participant"] as const);
const FRAGMENT_OPS = ["alt", "opt", "loop"] as const;
const RETURN_ARROW = "-->";
const MESSAGE_ARROWS = [
  { line: "return", token: RETURN_ARROW },
  { line: "async", token: "->" },
  { line: "sync", token: ">" },
] as const satisfies readonly { line: MessageLine; token: string }[];
const NOTE_SIDES = new Set(["over", "left", "right"] as const);

export const SequenceProgramError = Schema.Struct({
  line: Schema.mutableKey(Schema.Number),
  message: Schema.mutableKey(Schema.String)
})
export type SequenceProgramError = typeof SequenceProgramError.Type

export type ParseSequenceProgramResult =
  | { ok: true; document: SequenceDocument }
  | { ok: false; errors: SequenceProgramError[] };

const SourceLine = Schema.Struct({
  indent: Schema.mutableKey(Schema.Number),
  content: Schema.mutableKey(Schema.String),
  line: Schema.mutableKey(Schema.Number)
})
type SourceLine = typeof SourceLine.Type

const Cursor = Schema.Struct({
  source: Schema.mutableKey(Schema.String),
  offset: Schema.mutableKey(Schema.Number),
  line: Schema.mutableKey(Schema.Number)
})
type Cursor = typeof Cursor.Type

interface ParseState {
  errors: SequenceProgramError[];
  participants: SequenceParticipant[];
  participantIds: Map<number, string>;
  nextMessage: number;
  nextFragment: number;
  nextNote: number;
}

/** One program line that does not parse. The parser records it and goes on with the next line. */
class LineParseError extends Data.TaggedError("LineParseError")<{ readonly line: number; readonly message: string }> {}

const fail = (line: number, message: string): Effect.Effect<never, LineParseError> =>
  Effect.fail(new LineParseError({ line, message }));

/** A JSON-quoted token as its string value, or none for malformed JSON or a non-string. */
const decodeJsonString = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.String));

function quoted(value: string): string {
  return JSON.stringify(value);
}

function valueToken(value: string): string {
  return SAFE_VALUE.test(value) ? value : quoted(value);
}

function skipSpaces(cursor: Cursor): void {
  while (cursor.source[cursor.offset] === " ") cursor.offset += 1;
}

const readJsonString = Effect.fnUntraced(function*(cursor: Cursor) {
  skipSpaces(cursor);
  if (cursor.source[cursor.offset] !== '"') {
    return yield* fail(cursor.line, "expected a JSON-quoted string.");
  }
  const start = cursor.offset;
  let escaped = false;
  cursor.offset += 1;
  while (cursor.offset < cursor.source.length) {
    const character = cursor.source[cursor.offset];
    cursor.offset += 1;
    if (escaped) {
      escaped = false;
    } else if (character === "\\") {
      escaped = true;
    } else if (character === '"') {
      const decoded = decodeJsonString(cursor.source.slice(start, cursor.offset));
      if (Option.isNone(decoded)) return yield* fail(cursor.line, "malformed JSON string.");
      return decoded.value;
    }
  }
  return yield* fail(cursor.line, "unterminated JSON string.");
});

function readWord(cursor: Cursor): string {
  skipSpaces(cursor);
  const start = cursor.offset;
  while (cursor.offset < cursor.source.length && cursor.source[cursor.offset] !== " ") {
    cursor.offset += 1;
  }
  return cursor.source.slice(start, cursor.offset);
}

const readValue = Effect.fnUntraced(function*(cursor: Cursor) {
  if (cursor.source[cursor.offset] === '"') return yield* readJsonString(cursor);
  const start = cursor.offset;
  while (cursor.offset < cursor.source.length && cursor.source[cursor.offset] !== " ") {
    cursor.offset += 1;
  }
  const value = cursor.source.slice(start, cursor.offset);
  if (!SAFE_VALUE.test(value)) {
    return yield* fail(cursor.line, `unsafe value ${quoted(value)} must be JSON-quoted.`);
  }
  return value;
});

const readPositiveInteger = Effect.fnUntraced(function*(cursor: Cursor, description: string) {
  skipSpaces(cursor);
  const start = cursor.offset;
  while (/\d/.test(cursor.source[cursor.offset] ?? "")) cursor.offset += 1;
  const token = cursor.source.slice(start, cursor.offset);
  const value = Number(token);
  if (!/^[1-9]\d*$/.test(token) || !Number.isSafeInteger(value)) {
    return yield* fail(cursor.line, `expected a positive integer ${description}.`);
  }
  return value;
});

const expectKey = Effect.fnUntraced(function*(cursor: Cursor, key: string) {
  skipSpaces(cursor);
  if (!cursor.source.startsWith(`${key}=`, cursor.offset)) {
    return yield* fail(cursor.line, `expected \`${key}=\`.`);
  }
  cursor.offset += key.length + 1;
});

function tryKey(cursor: Cursor, key: string): boolean {
  skipSpaces(cursor);
  if (!cursor.source.startsWith(`${key}=`, cursor.offset)) return false;
  cursor.offset += key.length + 1;
  return true;
}

const assertEnd = Effect.fnUntraced(function*(cursor: Cursor) {
  skipSpaces(cursor);
  if (cursor.offset !== cursor.source.length) {
    return yield* fail(cursor.line, `unexpected text ${quoted(cursor.source.slice(cursor.offset))}.`);
  }
});

/**
 * Runs the parser of one line. Its LineParseError, or any defect, becomes an
 * entry of state.errors and the result is none, so the next line still parses.
 */
const recordLine = <A>(
  state: ParseState,
  fallbackLine: number,
  parse: Effect.Effect<A, LineParseError>,
): Effect.Effect<Option.Option<A>> =>
  parse.pipe(
    Effect.map(Option.some),
    Effect.catchCause((cause) =>
      Effect.sync(() => {
        const error = Cause.findErrorOption(cause);
        state.errors.push(Option.isSome(error)
          ? { line: error.value.line, message: error.value.message }
          : { line: fallbackLine, message: "could not parse this line." });
        return Option.none<A>();
      })
    ),
  );

function sourceLines(source: string, errors: SequenceProgramError[]): SourceLine[] {
  const lines: SourceLine[] = [];
  source.replace(/\r\n?/g, "\n").split("\n").forEach((raw, index) => {
    const line = index + 1;
    if (raw.includes("\t")) {
      errors.push({ line, message: "tabs are not valid indentation or content." });
      return;
    }
    if (raw.trim() === "") return;
    const leading = raw.length - raw.trimStart().length;
    if (leading % INDENT.length !== 0 || /[^ ]/.test(raw.slice(0, leading))) {
      errors.push({ line, message: "indentation must use exactly 2 spaces per level." });
      return;
    }
    lines.push({ indent: leading / INDENT.length, content: raw.slice(leading).trimEnd(), line });
  });
  return lines;
}

const parseTitle = Effect.fnUntraced(function*(line: SourceLine) {
  if (line.indent !== 0) return yield* fail(line.line, "the title line must not be indented.");
  const cursor: Cursor = { source: line.content.slice("title".length), offset: 0, line: line.line };
  const title = yield* readJsonString(cursor);
  yield* assertEnd(cursor);
  return title;
});

const parseParticipant = Effect.fnUntraced(function*(line: SourceLine, state: ParseState) {
  if (line.indent !== 0) return yield* fail(line.line, "participant declarations must not be indented.");
  const cursor: Cursor = {
    source: line.content.slice("participant".length),
    offset: 0,
    line: line.line,
  };
  const ordinal = yield* readPositiveInteger(cursor, "participant number");
  yield* expectKey(cursor, "text");
  const name = yield* readValue(cursor);
  let kind: SequenceParticipant["kind"] = "participant";
  let label: string | undefined;
  let stereotype: string | undefined;
  if (tryKey(cursor, "kind")) {
    const candidate = readWord(cursor);
    if (!PARTICIPANT_KINDS.has(candidate as "actor" | "participant")) {
      return yield* fail(line.line, `unknown participant kind ${quoted(candidate)}.`);
    }
    kind = candidate as SequenceParticipant["kind"];
  }
  if (tryKey(cursor, "label")) label = yield* readValue(cursor);
  if (tryKey(cursor, "stereotype")) stereotype = yield* readValue(cursor);
  yield* assertEnd(cursor);

  const expected = state.participants.length + 1;
  if (ordinal !== expected) {
    state.errors.push({
      line: line.line,
      message: `participant numbers must be dense and in declaration order; expected ${expected}, received ${ordinal}.`,
    });
  }
  if (state.participantIds.has(ordinal)) {
    state.errors.push({ line: line.line, message: `participant number ${ordinal} is declared more than once.` });
    return;
  }
  const id = `p${ordinal}`;
  state.participantIds.set(ordinal, id);
  state.participants.push({
    id,
    name,
    kind,
    ...(label !== undefined ? { label } : {}),
    ...(stereotype !== undefined ? { stereotype } : {}),
  });
});

const participantReference = Effect.fnUntraced(function*(ordinal: number, line: number, state: ParseState) {
  const id = state.participantIds.get(ordinal);
  if (id === undefined) {
    return yield* fail(line, `reference to unknown participant number ${ordinal}.`);
  }
  return id;
});

const parseMessage = Effect.fnUntraced(function*(line: SourceLine, state: ParseState) {
  const cursor: Cursor = { source: line.content, offset: 0, line: line.line };
  const fromNumber = yield* readPositiveInteger(cursor, "message sender");
  skipSpaces(cursor);
  const arrow = MESSAGE_ARROWS.find(({ token }) => cursor.source.startsWith(token, cursor.offset));
  if (!arrow) return yield* fail(line.line, "expected a message arrow (`>`, `->`, or `-->`).");
  cursor.offset += arrow.token.length;
  const toNumber = yield* readPositiveInteger(cursor, "message recipient");
  yield* expectKey(cursor, "text");
  const text = yield* readValue(cursor);
  yield* assertEnd(cursor);
  const from = yield* participantReference(fromNumber, line.line, state);
  const to = yield* participantReference(toNumber, line.line, state);
  const message: SequenceMessage = {
    kind: "message",
    id: `m${state.nextMessage}`,
    from,
    to,
    line: arrow.line,
    text,
  };
  state.nextMessage += 1;
  return message;
});

const parseNote = Effect.fnUntraced(function*(line: SourceLine, state: ParseState) {
  const cursor: Cursor = { source: line.content.slice("note".length), offset: 0, line: line.line };
  skipSpaces(cursor);
  const sideStart = cursor.offset;
  while (/[A-Za-z]/.test(cursor.source[cursor.offset] ?? "")) cursor.offset += 1;
  const side = cursor.source.slice(sideStart, cursor.offset) as NoteSide;
  if (!NOTE_SIDES.has(side)) return yield* fail(line.line, `unknown note side ${quoted(side)}.`);
  if (cursor.source[cursor.offset] !== "=") return yield* fail(line.line, "expected `=` after the note side.");
  cursor.offset += 1;
  const anchorNumber = yield* readPositiveInteger(cursor, "note anchor");
  yield* expectKey(cursor, "text");
  const text = yield* readValue(cursor);
  yield* assertEnd(cursor);
  const note: SequenceNote = {
    kind: "note",
    id: `n${state.nextNote}`,
    anchor: yield* participantReference(anchorNumber, line.line, state),
    side,
    text,
  };
  state.nextNote += 1;
  return note;
});

const parseFragmentHeader = Effect.fnUntraced(function*(line: SourceLine, op: FragmentOp) {
  const cursor: Cursor = { source: line.content.slice(op.length), offset: 0, line: line.line };
  yield* expectKey(cursor, "guard");
  const guard = yield* readValue(cursor);
  yield* assertEnd(cursor);
  return guard;
});

const parseElseHeader = Effect.fnUntraced(function*(line: SourceLine) {
  const cursor: Cursor = { source: line.content.slice("else".length), offset: 0, line: line.line };
  let guard: string | undefined;
  skipSpaces(cursor);
  if (cursor.offset < cursor.source.length) {
    yield* expectKey(cursor, "guard");
    guard = yield* readValue(cursor);
  }
  yield* assertEnd(cursor);
  return guard;
});

interface ParsedItems {
  items: SequenceItem[];
  next: number;
}

const parseItems = (
  lines: SourceLine[],
  start: number,
  expectedIndent: number,
  state: ParseState,
  stopAtElse: boolean,
): Effect.Effect<ParsedItems> => Effect.gen(function*() {
  const items: SequenceItem[] = [];
  let next = start;
  while (next < lines.length) {
    const line = lines[next]!;
    if (line.indent < expectedIndent) break;
    if (line.indent > expectedIndent) {
      state.errors.push({
        line: line.line,
        message: `expected ${expectedIndent * INDENT.length} spaces of indentation.`,
      });
      next += 1;
      continue;
    }
    if (line.content === "else" || line.content.startsWith("else ")) {
      if (stopAtElse) break;
      state.errors.push({ line: line.line, message: "`else` is only legal directly after an `alt` operand." });
      next += 1;
      continue;
    }

    if (/^[1-9]\d*(?: |$)/.test(line.content)) {
      const message = yield* recordLine(state, line.line, parseMessage(line, state));
      if (Option.isSome(message)) items.push(message.value);
      next += 1;
      continue;
    }

    if (line.content === "note" || line.content.startsWith("note ")) {
      const note = yield* recordLine(state, line.line, parseNote(line, state));
      if (Option.isSome(note)) items.push(note.value);
      next += 1;
      continue;
    }

    const op = FRAGMENT_OPS.find(
      (candidate) => line.content === candidate || line.content.startsWith(`${candidate} `),
    );
    if (op) {
      const guard = yield* recordLine(state, line.line, parseFragmentHeader(line, op));
      if (Option.isNone(guard)) {
        next += 1;
        continue;
      }
      const fragment: SequenceFragment = {
        kind: "fragment",
        id: `f${state.nextFragment}`,
        op,
        operands: [],
      };
      state.nextFragment += 1;
      const first = yield* parseItems(lines, next + 1, expectedIndent + 1, state, op === "alt");
      fragment.operands.push({ guard: guard.value, items: first.items });
      next = first.next;
      if (op === "alt") {
        while (
          next < lines.length
          && lines[next]!.indent === expectedIndent
          && (lines[next]!.content === "else" || lines[next]!.content.startsWith("else "))
        ) {
          const elseLine = lines[next]!;
          const elseHeader = yield* recordLine(state, elseLine.line, parseElseHeader(elseLine));
          if (Option.isNone(elseHeader)) {
            next += 1;
            continue;
          }
          const elseGuard = elseHeader.value;
          const operand = yield* parseItems(lines, next + 1, expectedIndent + 1, state, true);
          fragment.operands.push({ ...(elseGuard !== undefined ? { guard: elseGuard } : {}), items: operand.items });
          next = operand.next;
        }
      }
      items.push(fragment);
      continue;
    }

    state.errors.push({ line: line.line, message: `unknown sequence item ${quoted(line.content)}.` });
    next += 1;
  }
  return { items, next };
});

/** Parse the disposable, indentation-nested sequence program. Bad input never throws. */
export function parseSequenceProgram(source: string): ParseSequenceProgramResult {
  return Effect.runSync(parseProgram(source));
}

const parseProgram = Effect.fnUntraced(function*(source: string) {
  const errors: SequenceProgramError[] = [];
  const lines = sourceLines(source, errors);
  const state: ParseState = {
    errors,
    participants: [],
    participantIds: new Map(),
    nextMessage: 1,
    nextFragment: 1,
    nextNote: 1,
  };
  let next = 0;
  let title: string | undefined;

  if (lines[next] && (lines[next]!.content === "title" || lines[next]!.content.startsWith("title "))) {
    const parsedTitle = yield* recordLine(state, lines[next]!.line, parseTitle(lines[next]!));
    if (Option.isSome(parsedTitle)) title = parsedTitle.value;
    next += 1;
  }

  while (next < lines.length && lines[next]!.content !== "seq") {
    const line = lines[next]!;
    if (line.content === "participant" || line.content.startsWith("participant ")) {
      yield* recordLine(state, line.line, parseParticipant(line, state));
    } else {
      state.errors.push({ line: line.line, message: "expected a participant declaration or the `seq` header." });
    }
    next += 1;
  }

  let items: SequenceItem[] = [];
  if (next >= lines.length) {
    const line = lines.length > 0 ? lines[lines.length - 1]!.line : 1;
    state.errors.push({ line, message: "missing `seq` header." });
  } else {
    const header = lines[next]!;
    if (header.indent !== 0) {
      state.errors.push({ line: header.line, message: "the `seq` header must not be indented." });
    }
    next += 1;
    const parsed = yield* parseItems(lines, next, 1, state, false);
    items = parsed.items;
    next = parsed.next;
    while (next < lines.length) {
      const line = lines[next]!;
      state.errors.push({ line: line.line, message: "unexpected content after the sequence body." });
      next += 1;
    }
  }

  const result: ParseSequenceProgramResult = state.errors.length > 0
    ? { ok: false, errors: state.errors }
    : {
      ok: true,
      document: {
        version: 1,
        id: "sequence",
        ...(title !== undefined ? { title } : {}),
        participants: state.participants,
        items,
        style: {},
      },
    };
  return result;
});

function participantNumbers(document: SequenceDocument): Map<string, number> {
  const numbers = new Map<string, number>();
  document.participants.forEach((participant, index) => {
    invariant(!numbers.has(participant.id), `Duplicate participant id ${quoted(participant.id)} cannot be serialized.`);
    numbers.set(participant.id, index + 1);
  });
  return numbers;
}

function reference(numbers: Map<string, number>, id: string): number {
  const number = numbers.get(id);
  invariant(number !== undefined, `Unknown participant id ${quoted(id)} cannot be serialized.`);
  return number;
}

function serializeItems(
  items: SequenceItem[],
  depth: number,
  numbers: Map<string, number>,
  lines: string[],
): void {
  const prefix = INDENT.repeat(depth);
  for (const item of items) {
    if (item.kind === "message") {
      const arrow = MESSAGE_ARROWS.find(({ line }) => line === item.line)?.token ?? RETURN_ARROW;
      lines.push(`${prefix}${reference(numbers, item.from)} ${arrow} ${reference(numbers, item.to)} text=${valueToken(item.text)}`);
      continue;
    }
    if (item.kind === "note") {
      lines.push(`${prefix}note ${item.side}=${reference(numbers, item.anchor)} text=${valueToken(item.text)}`);
      continue;
    }
    const first = item.operands[0];
    invariant(first !== undefined, `${item.op} fragment ${quoted(item.id)} must have at least one operand.`);
    invariant(
      item.op === "alt" || item.operands.length === 1,
      `${item.op} fragment ${quoted(item.id)} must have exactly one operand.`,
    );
    invariant(first.guard !== undefined, `${item.op} fragment ${quoted(item.id)} must have a guard on its first operand.`);
    lines.push(`${prefix}${item.op} guard=${valueToken(first.guard)}`);
    serializeItems(first.items, depth + 1, numbers, lines);
    for (const operand of item.operands.slice(1)) {
      lines.push(`${prefix}else${operand.guard === undefined ? "" : ` guard=${valueToken(operand.guard)}`}`);
      serializeItems(operand.items, depth + 1, numbers, lines);
    }
  }
}

/**
 * Serialize a document's structure to the one canonical sequence program form.
 * The document must pass validateSequenceDocument. An invalid one throws InvariantViolation.
 */
export function serializeSequenceProgram(document: SequenceDocument): string {
  const lines: string[] = [];
  if (document.title !== undefined) lines.push(`title ${quoted(document.title)}`);
  document.participants.forEach((participant, index) => {
    let line = `participant ${index + 1} text=${valueToken(participant.name)}`;
    if (participant.kind === "actor") line += " kind=actor";
    if (participant.label !== undefined) line += ` label=${valueToken(participant.label)}`;
    if (participant.stereotype !== undefined) line += ` stereotype=${valueToken(participant.stereotype)}`;
    lines.push(line);
  });
  lines.push("");
  lines.push("seq");
  serializeItems(document.items, 1, participantNumbers(document), lines);
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// docs-system page → Markdown. Unknown block types and attributes fail with
// UnsupportedDocPage, so a grammar page the renderer cannot carry fails the
// write instead of losing text.

/** A docs-system page holds a block type or text attribute that the Markdown renderer cannot carry. */
export class UnsupportedDocPage extends Data.TaggedError("UnsupportedDocPage")<{ readonly message: string }> {}

/** A Markdown file has no top-level `## ` section with the heading prefix. */
export class MissingMarkdownSection extends Data.TaggedError("MissingMarkdownSection")<{ readonly message: string }> {}

const unsupported = (message: string): Effect.Effect<never, UnsupportedDocPage> =>
  Effect.fail(new UnsupportedDocPage({ message }));

const Run = Schema.Struct({
  insert: Schema.mutableKey(Schema.String),
  attributes: Schema.mutableKey(Schema.optionalKey(Schema.Record(Schema.String, Schema.mutableKey(Schema.Unknown))))
})
type Run = typeof Run.Type
const Cell = Schema.Union([Schema.String, Schema.mutable(Schema.Array(Run))])
type Cell = typeof Cell.Type
const Block = Schema.Struct({
  id: Schema.mutableKey(Schema.String),
  type: Schema.mutableKey(Schema.String),
  props: Schema.mutableKey(Schema.Record(Schema.String, Schema.mutableKey(Schema.Unknown))),
  text: Schema.mutableKey(Schema.optionalKey(Schema.mutable(Schema.Array(Run)))),
  children: Schema.mutableKey(Schema.mutable(Schema.Array(Schema.String)))
})
type Block = typeof Block.Type
export const DocPage = Schema.Struct({
  title: Schema.mutableKey(Schema.String),
  root: Schema.mutableKey(Schema.String),
  blocks: Schema.mutableKey(Schema.Record(Schema.String, Schema.mutableKey(Block)))
})
export type DocPage = typeof DocPage.Type

const codeSpan = (text: string): string => {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map(run => run.length));
  const ticks = "`".repeat(longest + 1);
  return longest > 0 || text.startsWith(" ") ? `${ticks} ${text} ${ticks}` : `${ticks}${text}${ticks}`;
};

const inline = Effect.fnUntraced(function*(runs: readonly Run[], mode: "markdown" | "literal" = "markdown") {
  const parts: string[] = [];
  for (const run of runs) {
    const attributes = run.attributes ?? {};
    const unknownKey = Object.keys(attributes).find(key => key !== "bold" && key !== "code");
    if (unknownKey !== undefined) return yield* unsupported(`Unsupported text attribute: ${unknownKey}`);
    if (mode === "literal") {
      parts.push(run.insert);
      continue;
    }
    let text = attributes.code ? codeSpan(run.insert) : run.insert;
    if (attributes.bold) {
      const [, lead, body, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
      text = body ? `${lead}**${body}**${trail}` : text;
    }
    parts.push(text);
  }
  return parts.join("");
});

const cell = (value: Cell): Effect.Effect<string, UnsupportedDocPage> =>
  (typeof value === "string" ? Effect.succeed(value) : inline(value)).pipe(
    Effect.map(text => text.replace(/\|/g, "\\|").replace(/\n/g, " ")),
  );

function fence(code: string, language: string): string {
  const longest = Math.max(2, ...(code.match(/`+/g) ?? []).map(run => run.length));
  const ticks = "`".repeat(longest + 1);
  return `${ticks}${language}\n${code}\n${ticks}`;
}

const renderList = (
  page: DocPage,
  ids: readonly string[],
  indent: string,
): Effect.Effect<string, UnsupportedDocPage> => Effect.gen(function*() {
  let number = 0;
  let ordered: boolean | undefined;
  const lines: string[] = [];
  for (const id of ids) {
    const block = page.blocks[id]!;
    if (block.type !== "list-item") return yield* unsupported(`List ${id} holds a ${block.type} block`);
    const isOrdered = block.props.ordered === true;
    number = isOrdered === ordered ? number + 1 : 1;
    ordered = isOrdered;
    const marker = isOrdered ? `${number}. ` : "- ";
    const line = `${indent}${marker}${yield* inline(block.text ?? [])}`;
    lines.push(block.children.length
      ? `${line}\n${yield* renderList(page, block.children, indent + " ".repeat(marker.length))}`
      : line);
  }
  return lines.join("\n");
});

const renderBlock = Effect.fnUntraced(function*(block: Block) {
  if (block.type !== "list-item" && block.children.length) {
    return yield* unsupported(`Block ${block.id} has unsupported children`);
  }
  switch (block.type) {
    case "heading": return `${"#".repeat(Number(block.props.level))} ${yield* inline(block.text ?? [])}`;
    case "paragraph": return yield* inline(block.text ?? []);
    case "code": return fence(yield* inline(block.text ?? [], "literal"), String(block.props.language ?? ""));
    case "structured-table": {
      const columns = block.props.columns as Cell[];
      const rows = block.props.rows as Cell[][];
      const table = [columns, columns.map(() => "---"), ...rows];
      const lines = yield* Effect.forEach(table, (row, index) =>
        Effect.forEach(row, value => (index === 1 ? Effect.succeed(String(value)) : cell(value))).pipe(
          Effect.map(values => `| ${values.join(" | ")} |`),
        ));
      return lines.join("\n");
    }
    default: return yield* unsupported(`Unsupported block type ${block.type} (${block.id})`);
  }
});

/** The Markdown of a docs-system page's text, headings, lists, tables and code blocks. */
export const docPageMarkdown = Effect.fnUntraced(function*(page: DocPage) {
  const parts: string[] = [`# ${page.title}`];
  const top = page.blocks[page.root]!.children;
  for (let index = 0; index < top.length;) {
    const block = page.blocks[top[index]!]!;
    if (block.type === "list-item") {
      let end = index;
      while (end < top.length && page.blocks[top[end]!]!.type === "list-item") end++;
      parts.push(yield* renderList(page, top.slice(index, end), ""));
      index = end;
    } else {
      parts.push(yield* renderBlock(block));
      index++;
    }
  }
  return parts.join("\n\n");
});

/** Render a docs-system page to Markdown for sync callers. It throws UnsupportedDocPage. */
export function renderDocPage(page: DocPage): string {
  return Effect.runSync(docPageMarkdown(page));
}

/** The original Markdown body of one top-level `## ` section, without its heading. */
export const findMarkdownSection = (
  markdown: string,
  headingPrefix: string,
): Effect.Effect<string, MissingMarkdownSection> => {
  // The parser strips a leading BOM. Use the same source for its offsets and the slice.
  const source = markdown.replace(/^\uFEFF/, "");
  let bodyStart: number | undefined;
  for (const node of fromMarkdown(source).children) {
    if (node.type !== "heading" || node.depth !== 2 || !node.position) continue;
    const { start, end } = node.position;
    if (start.column !== 1 || start.offset === undefined || end.offset === undefined) continue;
    const heading = source.slice(start.offset, end.offset);
    if (!heading.startsWith("## ")) continue;
    if (bodyStart !== undefined) return Effect.succeed(source.slice(bodyStart, start.offset).trim());
    if (heading.startsWith(`## ${headingPrefix}`)) bodyStart = end.offset;
  }
  return bodyStart === undefined
    ? Effect.fail(new MissingMarkdownSection({ message: `No "## ${headingPrefix}" section` }))
    : Effect.succeed(source.slice(bodyStart).trim());
};

/** The body of one top-level `## ` section for sync callers. It throws MissingMarkdownSection. */
export function markdownSection(markdown: string, headingPrefix: string): string {
  return Effect.runSync(findMarkdownSection(markdown, headingPrefix));
}

export type {
  SequenceDocument,
  SequenceFragment,
  SequenceItem,
  SequenceMessage,
  SequenceNote,
  SequenceOperand,
};
