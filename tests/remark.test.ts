// Integration tests for the remark/MDAST TreeMarkdown transform.
import { remark } from "remark";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeStringify from "rehype-stringify";
import { describe, expect, it } from "vitest";
import { parseTreeBlock, renderHTML, TreeMarkdown } from "../src/index.js";

function runRemark(
  markdown: string,
  options?: Parameters<typeof TreeMarkdown>[0],
): string {
  return String(remark().use(TreeMarkdown, options).processSync(markdown));
}

function renderPipeline(
  markdown: string,
  options?: Parameters<typeof TreeMarkdown>[0],
): string {
  return String(
    remark()
      .use(TreeMarkdown, options)
      .use(remarkRehype, { allowDangerousHtml: true })
      .use(rehypeRaw)
      .use(rehypeStringify)
      .processSync(markdown),
  );
}

describe("TreeMarkdown remark transform", () => {
  it("replaces a fenced tree block with the exact core HTML including siblings and escaped labels", () => {
    const rawTree = [
      "project/",
      "├── a/",
      "│   ├── first.txt",
      "│   └── R&D.md",
      "└── z/",
      "    ├── <tag>.txt",
      '    └── "quoted"\'s.md',
    ].join("\n");
    const markdown = `\`\`\`tree\n${rawTree}\n\`\`\`\n`;

    const expected = renderHTML(parseTreeBlock(rawTree));

    expect(runRemark(markdown)).toBe(`${expected}\n`);
  });

  it("renders through remark-rehype, rehype-raw, and rehype-stringify", () => {
    const rawTree = ["root/", "├─ app/", "│  └─ page.tsx", "└─ README.md"].join(
      "\n",
    );
    const markdown = `# Title\n\n\`\`\`tree\n${rawTree}\n\`\`\`\n\nAfter.\n`;

    const html = renderPipeline(markdown);

    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain(renderHTML(parseTreeBlock(rawTree)));
    expect(html).toContain("<p>After.</p>");
  });

  it("leaves normal code blocks and surrounding Markdown unchanged", () => {
    const markdown = [
      "# Heading",
      "",
      "Intro paragraph.",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "```",
      "src/",
      "  plain.txt",
      "```",
      "",
      "Outro paragraph.",
      "",
    ].join("\n");

    expect(runRemark(markdown)).toBe(String(remark().processSync(markdown)));
  });

  it("transforms tree blocks nested inside a blockquote", () => {
    const rawTree = ["src/", "├─ a.ts", "└─ b.ts"].join("\n");
    const markdown = `> Quoted intro\n>\n> \`\`\`tree\n> src/\n> ├─ a.ts\n> └─ b.ts\n> \`\`\`\n`;

    const output = runRemark(markdown);
    const expectedHtml = renderHTML(parseTreeBlock(rawTree));

    expect(output).toContain("> Quoted intro");
    expect(output).toContain(`> ${expectedHtml}`);
    expect(output).not.toContain("```tree");
  });

  it("transforms tree blocks nested inside a list item", () => {
    const rawTree = ["docs/", "└─ guide.md"].join("\n");
    const markdown = `- Item one\n\n  \`\`\`tree\n  docs/\n  └─ guide.md\n  \`\`\`\n`;

    const output = runRemark(markdown);
    const expectedHtml = renderHTML(parseTreeBlock(rawTree));

    expect(output).toContain("* Item one");
    expect(output).toContain(expectedHtml);
    expect(output).not.toContain("```tree");
  });

  it("applies a custom htmlRootClass", () => {
    const rawTree = ["src/", "└─ index.ts"].join("\n");
    const markdown = `\`\`\`tree\n${rawTree}\n\`\`\`\n`;

    const expected = renderHTML(parseTreeBlock(rawTree), {
      rootClass: "custom-tree",
    });

    expect(runRemark(markdown, { htmlRootClass: "custom-tree" })).toBe(
      `${expected}\n`,
    );
  });

  it("forwards parse options to parseTreeBlock", () => {
    const mixedIndent = "src/\n\t  app/";
    const mixedMarkdown = `\`\`\`tree\n${mixedIndent}\n\`\`\`\n`;

    expect(() =>
      runRemark(mixedMarkdown, { parse: { mode: "strict" } }),
    ).toThrow("Line 2");

    const fourSpace = ["root/", "    a/", "        one.txt"].join("\n");
    const fourSpaceMarkdown = `\`\`\`tree\n${fourSpace}\n\`\`\`\n`;
    const expected = renderHTML(
      parseTreeBlock(fourSpace, { indentWidth: 4, mode: "strict" }),
    );

    expect(
      runRemark(fourSpaceMarkdown, {
        parse: { indentWidth: 4, mode: "strict" },
      }),
    ).toBe(`${expected}\n`);
    expect(expected).toBe(
      renderHTML(parseTreeBlock("root/\n  a/\n    one.txt")),
    );
  });
});
