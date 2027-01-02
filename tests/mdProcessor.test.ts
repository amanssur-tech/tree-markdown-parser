import { describe, expect, it } from "vitest";
import { replaceTreeBlocks } from "../src/cli/mdProcessor.js";
import { parseTreeBlock, renderHTML } from "../src/index.js";

const htmlOnly = { text: false, htmlOnly: true };
const textOnly = { text: true, htmlOnly: false };
const tree = "actual/\n  file.txt";
const actualHtml = renderHTML(parseTreeBlock(tree));
const actualText = ["```text", "- actual/", "  - file.txt", "```"].join("\n");

describe("Markdown tree fence processing", () => {
  const literal = [
    "````plaintext",
    "  A literal tree example:",
    "```tree",
    "example/",
    "  example.txt",
    "```",
    "````",
  ].join("\n");
  const standalone = ["```tree", tree, "```"].join("\n");
  const input = [literal, "", standalone].join("\n");

  it("keeps the literal fenced example in HTML-only mode", () => {
    expect(replaceTreeBlocks(input, htmlOnly)).toBe(
      [literal, "", actualHtml].join("\n"),
    );
  });

  it("keeps the literal fenced example in text mode", () => {
    expect(replaceTreeBlocks(input, textOnly)).toBe(
      [literal, "", actualText].join("\n"),
    );
  });

  it("does not scan inside an ordinary non-tree fenced code block", () => {
    const code = ["```ts", "```tree", "not-a-real-tree", "```"].join("\n");
    expect(replaceTreeBlocks(code + "\n" + standalone, htmlOnly)).toBe(
      code + "\n" + actualHtml,
    );
  });

  it("matches the ordinary opening length before leaving a longer fence", () => {
    const code = ["`````", "```tree", "example/", "```", "``````"].join("\n");
    expect(replaceTreeBlocks(code + "\n" + standalone, htmlOnly)).toBe(
      code + "\n" + actualHtml,
    );
  });

  it.each([1, 2, 3])(
    "leaves an ordinary fence whose closing line has %i spaces",
    (indent) => {
      const code = ["```ts", "const x = 1;", " ".repeat(indent) + "```"].join("\n");
      expect(replaceTreeBlocks(code + "\n" + standalone, htmlOnly)).toBe(
        code + "\n" + actualHtml,
      );
    },
  );

  it.each([1, 2, 3])(
    "preserves literal examples inside an ordinary opener with %i spaces",
    (indent) => {
      const code = " ".repeat(indent) + literal;
      expect(replaceTreeBlocks(code + "\n" + standalone, htmlOnly)).toBe(
        code + "\n" + actualHtml,
      );
      expect(replaceTreeBlocks(code + "\n" + standalone, textOnly)).toBe(
        code + "\n" + actualText,
      );
    },
  );

  it("preserves literal examples in an unclosed ordinary fence", () => {
    const code = ["````plaintext", "```tree", "literal"].join("\n");
    expect(replaceTreeBlocks(code, htmlOnly)).toBe(code);
  });

  it.each([3, 4, 5])("still renders a standalone %i-backtick tree", (length) => {
    const fence = "`".repeat(length);
    const code = [fence + "tree", tree, fence].join("\n");
    expect(replaceTreeBlocks(code, htmlOnly)).toBe(actualHtml);
    expect(replaceTreeBlocks(code, textOnly)).toBe(actualText);
  });

  it("does not expand recognition of indented real-tree openers", () => {
    const code = ["  ```tree", "literal", "  ```"].join("\n");
    expect(replaceTreeBlocks(code + "\n" + standalone, htmlOnly)).toBe(
      code + "\n" + actualHtml,
    );
  });

  it("still reports an unclosed real tree", () => {
    expect(() => replaceTreeBlocks("````tree\n" + tree + "\n```", htmlOnly)).toThrow(
      "Unclosed ```tree block",
    );
  });

  it("keeps CSS injection after frontmatter and does not inject twice", () => {
    const frontmatter = "---\ntitle: Sample\n---";
    const output = replaceTreeBlocks(frontmatter + "\n" + input, {
      text: false,
      htmlOnly: false,
    });
    expect(output).toContain(frontmatter + '\n<style data-tree-markdown="true">');
    expect(output).toContain(literal + "\n\n" + actualHtml);
    expect(output.match(/<style data-tree-markdown="true">/g)).toHaveLength(1);
    expect(replaceTreeBlocks(output, { text: false, htmlOnly: false })).toBe(output);
  });
});
