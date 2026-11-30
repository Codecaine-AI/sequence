import { describe, expect, test } from "bun:test";
import { markdownSection, renderDocPage, WRITING_GUIDE } from "../language";
import { renderWritingGuide } from "../language/write-writing-guide";

describe("WRITING_GUIDE", () => {
  test("the committed constant matches a fresh render of the grammar page and STATE.md", async () => {
    expect(WRITING_GUIDE).toBe(await renderWritingGuide());
  });

  test("holds the whole grammar page, its writing sections, and the design decisions", () => {
    expect(WRITING_GUIDE).toStartWith("# The Sequence Language, v1 Grammar\n");
    for (const heading of ["## Participants", "## Deliberately absent", "## Order the Columns Before You Write Them", "## Writing for the Reader", "# Sequence Design Decisions"]) {
      expect(WRITING_GUIDE).toContain(`\n${heading}\n`);
    }
    expect(WRITING_GUIDE).toContain("| `->` | async | solid line, open arrowhead |");
    expect(WRITING_GUIDE).toContain("1. **The JSON `SequenceDocument` is the single source of truth.**");
  });
});

test("rejects an unknown text attribute in a code block", () => {
  expect(() => renderDocPage({
    title: "Example",
    root: "page",
    blocks: {
      page: { id: "page", type: "page", props: {}, children: ["example"] },
      example: {
        id: "example",
        type: "code",
        props: {},
        children: [],
        text: [{ insert: "hello", attributes: { highlight: true } }],
      },
    },
  })).toThrow(/highlight/);
});

test("markdownSection keeps example headings in the section body", () => {
  const body = ["Before.", "```markdown", "## Example", "```", "After."].join("\n");
  const markdown = ["## Decisions", body, "## Next", "Outside."].join("\n");
  expect(markdownSection(markdown, "Decisions")).toBe(body);
});

test("markdownSection stops after a list-contained fence with an indented closer", () => {
  const body = ["- Example:", "", "  ```markdown", "  ## Inside", "    ```", "", "After."].join("\n");
  const markdown = ["## Decisions", body, "## Next", "Outside."].join("\n");
  expect(markdownSection(markdown, "Decisions")).toBe(body);
});
