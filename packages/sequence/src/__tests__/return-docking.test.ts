import { expect, test } from "bun:test";
import { layoutSequence, parseSequenceProgram, validateSequenceDocument } from "../index";

test.each([
  ["in the same operand", "    1 > 2 text=InnerCall\n    2 --> 1 text=InnerReply"],
  ["in a nested frame", "    opt guard=Nested\n      1 > 2 text=InnerCall\n      2 --> 1 text=InnerReply"],
])("a return consumed by an inner call %s leaves the earlier send on the bare lifeline", (_, innerCall) => {
  const parsed = parseSequenceProgram(
    `participant 1 text=Caller
participant 2 text=Service
participant 3 text=Store
seq
  1 > 2 text=OuterCall
  alt guard=First
    1 -> 3 text=Unrelated
    2 -> 3 text=ObservedSend
${innerCall}
  else
    2 --> 1 text=OuterReply`,
  );
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  expect(validateSequenceDocument(parsed.document).ok).toBe(true);

  const layout = layoutSequence(parsed.document);
  const send = layout.messages.find(({ text }) => text === "ObservedSend");
  const service = layout.participants.find(({ id }) => id === send?.from);
  if (!send || !service) throw new Error("The layout must include the Service send and lifeline");
  expect(layout.activations.some(({ participantId, rect }) =>
    participantId === service.id && rect.y <= send.y1 && send.y1 <= rect.y + rect.height,
  )).toBe(false);
  expect(send.x1).toBe(service.centerX);
});

test("a nested call stacks beyond the visible middle bar when the outer bar is hidden", () => {
  const parsed = parseSequenceProgram(`participant 1 text=Caller
participant 2 text=Service
participant 3 text=Store
seq
  1 > 2 text=Outer
  1 > 2 text=Middle
  alt guard=First
    1 -> 3 text=Unrelated
    1 > 2 text=Deep
    2 --> 1 text=DeepReply
    2 --> 1 text=MiddleReply
  else
    2 --> 1 text=OtherMiddleReply
    2 --> 1 text=OuterReply`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  const layout = layoutSequence(parsed.document);
  const deep = layout.messages.find(({ text }) => text === "Deep")!;
  const middle = layout.messages.find(({ text }) => text === "Middle")!;
  const bars = layout.activations.filter(({ participantId, rect }) =>
    participantId === deep.to && rect.y <= deep.y2 && deep.y2 <= rect.y + rect.height,
  );
  const middleBar = bars.find(({ startMessageId }) => startMessageId === middle.id)!;
  const deepBar = bars.find(({ startMessageId }) => startMessageId === deep.id)!;
  expect(deepBar.rect.x).toBeGreaterThan(middleBar.rect.x);
});
