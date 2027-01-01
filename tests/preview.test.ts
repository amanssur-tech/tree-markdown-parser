import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { parseTreeBlock, renderHTML } from "../src/index.js";

const script = readFileSync(
  new URL("../vscode/media/preview.js", import.meta.url),
  "utf8",
);

function renderPreview(input: string): string {
  let html: string | undefined;
  const pre = {
    dataset: {},
    replaceWith(node: { innerHTML: string }) {
      html = node.innerHTML;
    },
  };
  const document = {
    readyState: "complete",
    body: {},
    querySelectorAll: () => [{ closest: () => pre, textContent: input }],
    createElement: () => ({}),
  };
  class MutationObserver {
    observe() {
      // The initial render is synchronous; no changes are simulated here.
    }
  }
  runInNewContext(script, { document, MutationObserver }, { timeout: 2_000 });
  if (html === undefined)
    throw new Error("The preview did not render the tree");
  return html;
}

describe("VS Code preview parity with the core renderer", () => {
  it.each([
    [
      "same name in different branches",
      `project/
├─ assets/
│  └─ cache.db/
└─ data/
   └─ cache.db`,
    ],
    ["uppercase folder then file", "README/\nREADME"],
    ["uppercase file then folder", "README\nREADME/"],
    ["repeated files", "app/\n  index.ts\nlib/\n  index.ts"],
    ["empty explicit folder", "src/\n├─ cache.db/\n└─ notes.md"],
    ["tabs and Dari labels", "root/\n\tپروژه/\n\t\tREADME.md"],
    ["nested connectors", "root/\n├─ dir/\n│  └─ file.txt\n└─ other.txt"],
    ["escaped labels", "root/\n  R&D.md\n  summary (draft).md"],
  ])("%s", (_name, input) => {
    expect(renderPreview(input)).toBe(renderHTML(parseTreeBlock(input)));
  });
});

describe("VS Code preview graphical connector parity", () => {
  const plain = "project/\n  a/\n    first.txt\n  z/\n    one.txt\n    two.txt";

  it.each([
    [
      "standard four-column Unicode tree",
      "project/\n├── a/\n│   └── first.txt\n└── z/\n    ├── one.txt\n    └── two.txt",
    ],
    [
      "non-breaking space padding after the vertical connector",
      "project/\n├── a/\n│\u00a0\u00a0 └── first.txt\n└── z/\n    ├── one.txt\n    └── two.txt",
    ],
    [
      "compact three-column tree",
      "project/\n├─ a/\n│  └─ first.txt\n└─ z/\n   ├─ one.txt\n   └─ two.txt",
    ],
    [
      "deeper tree with mixed continuation columns",
      "root/\n├── a/\n│   └── b/\n│       ├── one.txt\n│       └── two.txt\n└── c/\n    ├── d/\n    │   └── three.txt\n    └── four.txt",
    ],
    [
      "ASCII tree command output",
      "project/\n|-- a/\n|   `-- first.txt\n`-- z/\n    |-- one.txt\n    `-- two.txt",
    ],
    [
      "ASCII tree command output with CRLF line endings",
      "project/\r\n|-- a/\r\n|   `-- first.txt\r\n`-- z/\r\n    |-- one.txt\r\n    `-- two.txt",
    ],
  ])("matches the core renderer for a %s", (_name, input) => {
    expect(renderPreview(input)).toBe(renderHTML(parseTreeBlock(input)));
  });

  it("renders siblings for a standard Unicode tree, not nested folders", () => {
    expect(
      renderPreview(
        "project/\n├── a/\n│   └── first.txt\n└── z/\n    ├── one.txt\n    └── two.txt",
      ),
    ).toBe(renderHTML(parseTreeBlock(plain)));
  });
});
