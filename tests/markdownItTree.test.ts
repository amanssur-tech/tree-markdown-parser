import { describe, expect, it, vi } from "vitest";
import { markdownItTree, parseTreeBlock, renderHTML } from "../src/index.js";

interface StubToken {
  type?: string;
  info?: string;
  content?: string;
}

type FenceRule = (
  tokens: StubToken[],
  idx: number,
  options: unknown,
  env: unknown,
  self: { renderToken: (t: unknown, i: number, o: unknown) => string },
) => string;

interface StubMarkdownIt {
  renderer: {
    rules: {
      fence?: FenceRule;
      [key: string]: unknown;
    };
  };
}

function createStub(
  rules: StubMarkdownIt["renderer"]["rules"] = {},
): StubMarkdownIt {
  return { renderer: { rules } };
}

describe("markdownItTree", () => {
  const sampleTree = `src/
  index.ts
  utils/
    format.ts`;

  it("renders tree fences and ignores trailing info-string metadata", () => {
    const md = createStub();
    markdownItTree(md);
    const fence = md.renderer.rules.fence;
    expect(fence).toBeTypeOf("function");

    const self = { renderToken: vi.fn(() => "<fallback>") };
    const tokens: StubToken[] = [
      { info: "tree", content: sampleTree },
      { info: "  tree title=layout {hl=1}  ", content: sampleTree },
    ];
    const expected = renderHTML(parseTreeBlock(sampleTree));

    expect(fence?.(tokens, 0, {}, {}, self)).toBe(expected);
    expect(fence?.(tokens, 1, {}, {}, self)).toBe(expected);
    expect(self.renderToken).not.toHaveBeenCalled();
  });

  it("delegates non-tree fences to the original fence rule", () => {
    const originalFence = vi.fn<FenceRule>(
      (tokens, idx) => `<pre>${tokens[idx]?.content ?? ""}</pre>`,
    );
    const md = createStub({ fence: originalFence });
    markdownItTree(md);
    const fence = md.renderer.rules.fence;

    const self = { renderToken: vi.fn(() => "<token>") };
    const tokens: StubToken[] = [
      { info: "ts", content: "const x = 1;" },
      { info: "treehouse", content: "not a tree" },
      { info: "", content: "plain" },
    ];
    const opts = { langPrefix: "language-" };
    const env = { source: "test" };

    expect(fence?.(tokens, 0, opts, env, self)).toBe("<pre>const x = 1;</pre>");
    expect(fence?.(tokens, 1, opts, env, self)).toBe("<pre>not a tree</pre>");
    expect(fence?.(tokens, 2, opts, env, self)).toBe("<pre>plain</pre>");

    expect(originalFence).toHaveBeenCalledTimes(3);
    expect(originalFence).toHaveBeenNthCalledWith(1, tokens, 0, opts, env, self);
    expect(originalFence).toHaveBeenNthCalledWith(2, tokens, 1, opts, env, self);
    expect(originalFence).toHaveBeenNthCalledWith(3, tokens, 2, opts, env, self);
    expect(self.renderToken).not.toHaveBeenCalled();
  });

  it("falls back to self.renderToken when no original fence rule exists", () => {
    const md = createStub();
    markdownItTree(md);
    const fence = md.renderer.rules.fence;

    const self = { renderToken: vi.fn(() => "<rendered-token>") };
    const tokens: StubToken[] = [{ info: "js", content: "export {};" }];
    const opts = { breaks: false };

    expect(fence?.(tokens, 0, opts, {}, self)).toBe("<rendered-token>");
    expect(self.renderToken).toHaveBeenCalledTimes(1);
    expect(self.renderToken).toHaveBeenCalledWith(tokens, 0, opts);
  });

  it("delegates missing tokens to the original rule or returns an empty string", () => {
    const self = { renderToken: vi.fn(() => "<token>") };
    const originalFence = vi.fn<FenceRule>(() => "<missing>");
    const mdWithOriginal = createStub({ fence: originalFence });
    markdownItTree(mdWithOriginal);

    expect(mdWithOriginal.renderer.rules.fence?.([], 0, {}, {}, self)).toBe(
      "<missing>",
    );
    expect(originalFence).toHaveBeenCalledTimes(1);

    const mdWithoutOriginal = createStub();
    markdownItTree(mdWithoutOriginal);

    expect(mdWithoutOriginal.renderer.rules.fence?.([], 0, {}, {}, self)).toBe(
      "",
    );
    expect(self.renderToken).not.toHaveBeenCalled();
  });

  it("forwards htmlRootClass and parse options to the core renderer", () => {
    const indented = "root/\n    child.txt";
    const md = createStub();
    markdownItTree(md, {
      htmlRootClass: "custom-tree",
      parse: { mode: "strict", indentWidth: 4 },
    });

    const self = { renderToken: vi.fn(() => "<token>") };
    const html = md.renderer.rules.fence?.(
      [{ info: "tree", content: indented }],
      0,
      {},
      {},
      self,
    );

    expect(html).toBe(
      renderHTML(parseTreeBlock(indented, { mode: "strict", indentWidth: 4 }), {
        rootClass: "custom-tree",
      }),
    );
    expect(html).toContain('<ul class="custom-tree">');
  });

  it("leaves unrelated markdown-it renderer rules intact", () => {
    const paragraphOpen = vi.fn(() => "<p>");
    const text = vi.fn(() => "hello");
    const md = createStub({ paragraph_open: paragraphOpen, text });

    markdownItTree(md);

    expect(md.renderer.rules.paragraph_open).toBe(paragraphOpen);
    expect(md.renderer.rules.text).toBe(text);
    expect(paragraphOpen()).toBe("<p>");
    expect(text()).toBe("hello");
  });
});
