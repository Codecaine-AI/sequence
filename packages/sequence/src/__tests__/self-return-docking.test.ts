import { expect, test } from "bun:test";
import { layoutSequence, parseSequenceProgram } from "../index";

test.each([
  { nesting: "single", inner: "", outerReturn: "", closingCall: "Enter", scale: 1, rowGap: 40 },
  {
    nesting: "nested", inner: "\n  1 > 1 text=Reenter", outerReturn: "\n  1 --> 1 text=Done",
    closingCall: "Reenter", scale: 1.3, rowGap: 50.1,
  },
])("a $nesting closing self-return docks both legs", ({ inner, outerReturn, closingCall, scale, rowGap }) => {
  const parsed = parseSequenceProgram(`participant 1 text=Worker
seq
  1 > 1 text=Enter${inner}
  1 --> 1 text=Leave${outerReturn}`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));

  const layout = layoutSequence({ ...parsed.document, style: { scale, surface: { rowGap } } });
  const reply = layout.messages.find(({ text }) => text === "Leave");
  const call = layout.messages.find(({ text }) => text === closingCall);
  const lifeline = layout.participants.find(({ id }) => id === reply?.to);
  const closing = layout.activations.find(({ startMessageId }) => startMessageId === call?.id);
  const start = reply?.selfLoop?.[0];
  const tip = reply?.selfLoop?.at(-1);
  if (!reply || !lifeline || !closing || !start || !tip) throw new Error("Missing self-return geometry");

  expect(closing.endMessageId).toBe(reply.id);
  expect(start.x).toBeCloseTo(closing.rect.x + closing.rect.width);
  expect(start.y).toBeCloseTo(closing.rect.y + closing.rect.height);
  expect(tip.y).toBeGreaterThan(start.y);
  expect(tip).toEqual({ x: reply.x2, y: reply.y2 });

  const visible = layout.activations.filter(({ participantId, rect }) =>
    participantId === lifeline.id && rect.y <= tip.y && tip.y <= rect.y + rect.height,
  );
  const outerCall = layout.messages.find(({ text }) => text === "Enter");
  expect(visible.map(({ startMessageId }) => startMessageId)).toEqual(inner ? [outerCall?.id] : []);
  const [continuing] = visible;
  expect(tip.x).toBeCloseTo(continuing ? continuing.rect.x + continuing.rect.width : lifeline.centerX);
});
