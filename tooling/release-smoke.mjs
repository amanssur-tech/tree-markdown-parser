// Release smoke: build and pack the package, extract the tarball into a clean temp
// directory and exercise the installed CLI the way a user would, so a broken package
// payload (missing CSS, bad exports, wrong version) fails before publishing.
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", ...options });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${result.stderr || result.stdout}`,
    );
  }
  return result.stdout;
}

function check(condition, message) {
  if (!condition) {
    throw new Error(`release smoke failed: ${message}`);
  }
}

const pkg = await readJson(join(repoRoot, "package.json"));
const tempDir = await mkdtemp(join(tmpdir(), "tmd-release-smoke-"));

try {
  run("pnpm", ["build"], { cwd: repoRoot, stdio: "inherit" });
  run("pnpm", ["pack", "--pack-destination", tempDir], {
    cwd: repoRoot,
    stdio: "inherit",
  });

  const tarball = join(tempDir, `${pkg.name}-${pkg.version}.tgz`);
  await stat(tarball);
  run("tar", ["-xzf", tarball, "-C", tempDir]);
  const extracted = join(tempDir, "package");
  const packedPkg = await readJson(join(extracted, "package.json"));
  check(
    packedPkg.version === pkg.version,
    `packed version ${packedPkg.version} does not match ${pkg.version}`,
  );

  // Exported stylesheets must ship inside the tarball, not just exist in the repo.
  for (const subpath of ["./tree.css", "./tmd-doc.css"]) {
    const target = packedPkg.exports?.[subpath];
    let css = "";
    if (typeof target === "string") {
      try {
        css = await readFile(join(extracted, target), "utf8");
      } catch {
        css = "";
      }
    }
    check(
      css.trim().length > 0,
      `${subpath} is missing or empty in the tarball`,
    );
  }

  const cli = join(extracted, packedPkg.bin.tmd);
  const installed = (args, input) =>
    run(process.execPath, [cli, ...args], { input });

  check(
    installed(["--version"]).trim() === pkg.version,
    "installed tmd --version does not match package.json",
  );

  const fixture = [
    "```tree",
    "project/",
    "├── a/",
    "│   └── first.txt",
    "└── z/",
    "    ├── one.txt",
    "    └── two.txt",
    "```",
    "",
  ].join("\n");
  await writeFile(join(tempDir, "fixture.md"), fixture);

  const html = installed([], fixture);
  check(
    html.includes('<style data-tree-markdown="true">'),
    "default output is missing the injected style block",
  );
  check(
    html.includes(
      '<link rel="stylesheet" href="tree.css" data-tree-markdown="true" />',
    ),
    "default output is missing the tree.css link tag",
  );
  check(html.includes('<ul class="tree">'), "default output has no tree HTML");
  check(
    !html.includes("├") && !html.includes("└") && !html.includes("│"),
    "default output still contains connector characters",
  );
  check(
    (html.match(/tree-node folder/g) ?? []).length === 3 &&
      (html.match(/tree-node file/g) ?? []).length === 3,
    "default output does not keep the fixture hierarchy",
  );

  const text = installed(["--text"], fixture);
  check(
    text.includes(
      [
        "```text",
        "- project/",
        "  - a/",
        "    - first.txt",
        "  - z/",
        "    - one.txt",
        "    - two.txt",
        "```",
      ].join("\n"),
    ),
    "--text output does not match the expected plain tree",
  );

  const htmlOnly = installed(["--html-only"], fixture);
  check(htmlOnly.includes('<ul class="tree">'), "--html-only has no tree HTML");
  check(
    !htmlOnly.includes("data-tree-markdown"),
    "--html-only must not inject CSS",
  );

  console.log(
    `release smoke passed for ${pkg.name}@${pkg.version} (CLI, HTML/CSS, --text, --html-only)`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
