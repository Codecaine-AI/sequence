import { expect, test } from "bun:test";
import { layoutSequence, parseSequenceProgram } from "../index";

test("a reply leaves the visible caller turn in a later operand", () => {
  const parsed = parseSequenceProgram(`participant 1 text=Worker
participant 2 text=Queue
participant 3 text=Service
seq
  3 > 1 text=Initialize
  2 -> 1 text=FirstJob
  alt guard=First
    1 > 3 text=ProcessFirst
  else
    2 -> 1 text=SecondJob
    alt guard=Queued
      opt guard=Pending
        1 > 2 text=Reserve
      1 --> 2 text=ObservedReply
    else
      3 --> 1 text=Complete`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));

  const layout = layoutSequence(parsed.document);
  const reply = layout.messages.find(({ text }) => text === "ObservedReply");
  const secondJob = layout.messages.find(({ text }) => text === "SecondJob");
  if (!reply || !secondJob) throw new Error("The layout must include the second job and reply");

  const visible = layout.activations.filter(({ participantId, rect }) =>
    participantId === reply.from && rect.y <= reply.y1 && reply.y1 <= rect.y + rect.height,
  );
  expect(visible.map(({ startMessageId }) => startMessageId)).toEqual([secondJob.id]);
  const [bar] = visible;
  if (!bar) throw new Error("The reply must leave a visible bar");
  expect(reply.x1).toBeCloseTo(bar.rect.x + bar.rect.width);

  const caller = layout.participants.find(({ id }) => id === reply.from);
  if (!caller) throw new Error("The layout must include the caller's lifeline");
  expect(bar.rect.x + bar.rect.width / 2).toBeCloseTo(caller.centerX);
});
