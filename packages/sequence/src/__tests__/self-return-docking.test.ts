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

test.each([
  { name: "non-final return", program: "  1 > 1 text=Enter\n  1 --> 1 text=Observe\n  1 --> 1 text=Leave", active: true },
  { name: "async message", program: "  1 > 1 text=Enter\n  1 -> 1 text=Observe\n  1 --> 1 text=Leave", active: true },
  { name: "unmatched return", program: "  1 --> 1 text=Observe", active: false },
])("a self-loop for the $name stays on its visible dock", ({ program, active }) => {
  const parsed = parseSequenceProgram(`participant 1 text=Worker
seq
${program}`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));

  const layout = layoutSequence(parsed.document);
  const message = layout.messages.find(({ text }) => text === "Observe");
  const lifeline = layout.participants.find(({ id }) => id === message?.from);
  const start = message?.selfLoop?.[0];
  const tip = message?.selfLoop?.at(-1);
  if (!lifeline || !start || !tip) throw new Error("Missing self-loop geometry");

  const visible = layout.activations.find(({ rect }) => rect.y <= start.y && tip.y <= rect.y + rect.height);
  expect(Boolean(visible)).toBe(active);
  const edge = visible ? visible.rect.x + visible.rect.width : lifeline.centerX;
  expect(start.x).toBeCloseTo(edge);
  expect(tip.x).toBeCloseTo(edge);
});

test("a self-return can close an inherited bar in each branch", () => {
  const parsed = parseSequenceProgram(`participant 1 text=Worker
seq
  1 > 1 text=Enter
  alt guard=First
    opt guard=Nested
      1 --> 1 text=Leave
  else
    1 --> 1 text=Done`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));

  const layout = layoutSequence(parsed.document);
  const call = layout.messages.find(({ text }) => text === "Enter");
  const lifeline = layout.participants.find(({ id }) => id === call?.from);
  if (!call || !lifeline) throw new Error("Missing self-call geometry");

  for (const label of ["Leave", "Done"]) {
    const reply = layout.messages.find(({ text }) => text === label);
    const start = reply?.selfLoop?.[0];
    const tip = reply?.selfLoop?.at(-1);
    if (!start || !tip) throw new Error("Missing self-return geometry");
    const closing = layout.activations.find(({ startMessageId, rect }) =>
      startMessageId === call.id && rect.y <= start.y && start.y <= rect.y + rect.height);
    if (!closing) throw new Error("The branch must show the inherited activation");
    expect(start.x).toBeCloseTo(closing.rect.x + closing.rect.width);
    expect(start.y).toBeCloseTo(closing.rect.y + closing.rect.height);
    expect(tip.x).toBeCloseTo(lifeline.centerX);
  }
});

test("a closing self-return docks on a minimum-height bar that still reaches its tip", () => {
  const parsed = parseSequenceProgram(`participant 1 text=Worker
seq
  1 > 1 text=Enter
  1 --> 1 text=Leave`);
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
  const layout = layoutSequence({ ...parsed.document, style: { surface: { rowGap: 0.5 } } });
  const reply = layout.messages[1]!;
  const closing = layout.activations.find(({ endMessageId }) => endMessageId === reply.id)!;
  expect(reply.y2).toBeGreaterThan(reply.y1);
  expect(reply.y2).toBeLessThanOrEqual(closing.rect.y + closing.rect.height);
  expect(reply.x2).toBeCloseTo(closing.rect.x + closing.rect.width);
  expect(reply.selfLoop?.at(-1)).toEqual({ x: reply.x2, y: reply.y2 });
});
