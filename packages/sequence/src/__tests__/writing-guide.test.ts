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

test.each([
  ["backtick fence", ["Before.", "```markdown", "## Example", "```", "After."]],
  ["longer backtick fence", ["````markdown", "```", "    ````", "## Example", "````"]],
  ["tilde fence", ["~~~markdown", "## Example", "~~~"]],
  ["list fence with an indented closer", ["- Example:", "", "  ```markdown", "  ## Inside", "    ```", "", "After."]],
  ["list fence closed by the list end", ["10. Example:", "", "    ~~~markdown", "    ## Inside"]],
])("markdownSection returns the exact section body with a %s", (_, lines) => {
  const body = lines.join("\r\n");
  const markdown = ["## Decisions", body, "## Next", "Outside."].join("\r\n");
  expect(markdownSection(markdown, "Decisions")).toBe(body);
});
