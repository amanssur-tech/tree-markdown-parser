import { describe, expect, it } from "vitest";
import { parseTreeBlock, renderMermaid } from "../src/index.js";

describe("renderMermaid", () => {
  it("renders an empty forest as only the graph header", () => {
    expect(renderMermaid([])).toBe("graph TD");
    expect(renderMermaid(parseTreeBlock(""))).toBe("graph TD");
  });

  it("renders multiple roots, nested folders, repeated names, and sibling leaves deterministically", () => {
    const input = `app/
  src/
    index.ts
  package.json
lib/
  src/
    index.ts
README.md`;
    const tree = parseTreeBlock(input, { mode: "strict" });

    const first = renderMermaid(tree);
    const second = renderMermaid(tree);

    expect(first).toBe(second);
    expect(first).toBe(
      [
        "graph TD",
        'n1["app/"]',
        'n2["src/"]',
        "n1 --> n2",
        'n3["index.ts"]',
        "n2 --> n3",
        'n4["package.json"]',
        "n1 --> n4",
        'n5["lib/"]',
        'n6["src/"]',
        "n5 --> n6",
        'n7["index.ts"]',
        "n6 --> n7",
        'n8["README.md"]',
      ].join("\n"),
    );

    const lines = first.split("\n").slice(1);
    const nodeLines = lines.filter((line) => !line.includes(" --> "));
    const edgeLines = lines.filter((line) => line.includes(" --> "));
    const ids = nodeLines.map((line) => line.slice(0, line.indexOf("[")));

    expect(new Set(ids).size).toBe(nodeLines.length);
    expect(edgeLines).toEqual([
      "n1 --> n2",
      "n2 --> n3",
      "n1 --> n4",
      "n5 --> n6",
      "n6 --> n7",
    ]);
  });

  it("escapes quoted labels without adding extra nodes or edges", () => {
    const tree = [
      {
        name: 'say "hi" --> n2["fake',
        type: "file" as const,
        children: [],
      },
      {
        name: 'dir "a"',
        type: "folder" as const,
        children: [],
      },
    ];

    const output = renderMermaid(tree);
    const lines = output.split("\n");

    expect(lines).toEqual([
      "graph TD",
      String.raw`n1["say \"hi\" --> n2[\"fake"]`,
      String.raw`n2["dir \"a\"/"]`,
    ]);
  });
});
