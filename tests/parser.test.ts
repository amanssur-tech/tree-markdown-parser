// Parser behavior tests to guard strict/tolerant tree handling.
import { describe, expect, it } from "vitest";
import { parseTreeBlock } from "../src/index.js";

describe("parseTreeBlock", () => {
  it("parses connector-based trees", () => {
    const input = `src/
├─ app/
│  ├─ page.tsx
│  └─ layout.tsx`;

    const tree = parseTreeBlock(input, { mode: "strict" });

    expect(tree).toHaveLength(1);
    const root = tree.at(0);
    expect(root).toBeDefined();
    if (!root) {
      throw new Error("Expected root node to exist");
    }
    expect(root.name).toBe("src");
    expect(root.type).toBe("folder");
    const app = root.children.at(0);
    expect(app).toBeDefined();
    if (!app) {
      throw new Error("Expected app node to exist");
    }
    expect(app.name).toBe("app");
    expect(app.children).toHaveLength(2);
    const page = app.children.at(0);
    expect(page).toBeDefined();
    if (!page) {
      throw new Error("Expected page node to exist");
    }
    expect(page.type).toBe("file");
  });

  it("parses indentation-only trees", () => {
    const input = `src/
  app/
    page.tsx`;

    const tree = parseTreeBlock(input);

    const root = tree.at(0);
    expect(root).toBeDefined();
    if (!root) {
      throw new Error("Expected root node to exist");
    }
    expect(root.name).toBe("src");
    const app = root.children.at(0);
    expect(app).toBeDefined();
    if (!app) {
      throw new Error("Expected app node to exist");
    }
    expect(app.name).toBe("app");
    const page = app.children.at(0);
    expect(page).toBeDefined();
    if (!page) {
      throw new Error("Expected page node to exist");
    }
    expect(page.name).toBe("page.tsx");
  });

  it("treats all-caps leaf nodes as files", () => {
    const tree = parseTreeBlock("LICENSE");
    const root = tree.at(0);
    expect(root).toBeDefined();
    if (!root) {
      throw new Error("Expected root node to exist");
    }
    expect(root.type).toBe("file");
  });

  it("treats childless non-caps nodes without dots as folders", () => {
    const tree = parseTreeBlock("assets");
    const root = tree.at(0);
    expect(root).toBeDefined();
    if (!root) {
      throw new Error("Expected root node to exist");
    }
    expect(root.type).toBe("folder");
  });

  it("treats all-caps prefixes followed by space or parentheses as files", () => {
    const tree = parseTreeBlock(
      "LICENSE (draft)\nLICENSE(draft)\nLICENSE draft",
    );
    expect(tree[0]?.type).toBe("file");
    expect(tree[1]?.type).toBe("file");
    expect(tree[2]?.type).toBe("file");
  });

  it("rejects mixed tabs and spaces in strict mode", () => {
    const input = "src/\n\t  app/";
    expect(() => parseTreeBlock(input, { mode: "strict" })).toThrow();
  });

  it("reports line numbers on indentation errors", () => {
    const input = "src/\n\t  app/";
    expect(() => parseTreeBlock(input, { mode: "strict" })).toThrow("Line 2");
  });
});

describe("parseTreeBlock graphical connector columns", () => {
  const plain = parseTreeBlock(
    "project/\n  a/\n    first.txt\n  z/\n    one.txt\n    two.txt",
    { mode: "strict" },
  );

  it.each([
    [
      "a standard four-column Unicode tree",
      "project/\n├── a/\n│   └── first.txt\n└── z/\n    ├── one.txt\n    └── two.txt",
    ],
    [
      "non-breaking space padding after the vertical connector",
      "project/\n├── a/\n│\u00a0\u00a0 └── first.txt\n└── z/\n    ├── one.txt\n    └── two.txt",
    ],
    [
      "a compact three-column tree",
      "project/\n├─ a/\n│  └─ first.txt\n└─ z/\n   ├─ one.txt\n   └─ two.txt",
    ],
    [
      "ASCII tree command output",
      "project/\n|-- a/\n|   `-- first.txt\n`-- z/\n    |-- one.txt\n    `-- two.txt",
    ],
    [
      "ASCII tree command output with CRLF line endings",
      "project/\r\n|-- a/\r\n|   `-- first.txt\r\n`-- z/\r\n    |-- one.txt\r\n    `-- two.txt",
    ],
  ])("parses %s", (_name, input) => {
    expect(parseTreeBlock(input)).toEqual(plain);
    expect(parseTreeBlock(input, { mode: "strict" })).toEqual(plain);
  });

  it("parses deeper trees with mixed continuation columns", () => {
    const input =
      "root/\n├── a/\n│   └── b/\n│       ├── one.txt\n│       └── two.txt\n└── c/\n    ├── d/\n    │   └── three.txt\n    └── four.txt";
    const expected = parseTreeBlock(
      "root/\n  a/\n    b/\n      one.txt\n      two.txt\n  c/\n    d/\n      three.txt\n    four.txt",
      { mode: "strict" },
    );
    expect(parseTreeBlock(input)).toEqual(expected);
    expect(parseTreeBlock(input, { mode: "strict" })).toEqual(expected);
  });

  it("keeps configured indentation widths for plain trees", () => {
    expect(
      parseTreeBlock("root/\n    a/\n        one.txt\n        two.txt", {
        indentWidth: 4,
        mode: "strict",
      }),
    ).toEqual(parseTreeBlock("root/\n  a/\n    one.txt\n    two.txt"));
  });
});
