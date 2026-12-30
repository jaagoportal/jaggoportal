// Regression tests for JAAGO-021: the legacy public /toolkit and /zippreview
// pages (static apps with a mock backend and a hardcoded 127.0.0.1:8000 API
// address) were removed. Run with: npm test
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const frontend = (relative) => new URL(`../../${relative}`, import.meta.url);
const src = fileURLToPath(frontend("src"));

const REMOVED_FILES = [
  "index.html",
  "script.js",
  "mock-backend.js",
  "style.css",
  "images/jaago-logo.png",
];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = `${dir}/${name}`;
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

test("the legacy public directories and all their files are gone", () => {
  for (const dir of ["toolkit", "zippreview"]) {
    assert.equal(existsSync(frontend(`public/${dir}`)), false, `public/${dir} still exists`);
    for (const file of REMOVED_FILES) {
      assert.equal(
        existsSync(frontend(`public/${dir}/${file}`)),
        false,
        `public/${dir}/${file} still exists`,
      );
    }
  }
});

test("the toolkit route file is gone", () => {
  assert.equal(existsSync(frontend("src/routes/toolkit.tsx")), false);
});

test("the route tree has no toolkit or zippreview entries", () => {
  const tree = readFileSync(frontend("src/routeTree.gen.ts"), "utf8");
  assert.doesNotMatch(tree, /toolkit/i);
  assert.doesNotMatch(tree, /zippreview/i);
  // the unrelated routes next to it are still registered
  for (const path of [
    "/",
    "/admin2",
    "/admin1/attendance-dashboard",
    "/volunteer/dashboard",
    "/student/signup",
  ]) {
    assert.ok(tree.includes(`'${path}': typeof `), `${path} is missing from the route tree`);
  }
});

test("no live frontend source links to the removed pages", () => {
  const offenders = walk(src)
    .filter(
      (file) => /\.(tsx?|jsx?|css)$/.test(file) && !file.endsWith("legacyPagesRemoved.test.js"),
    )
    .filter((file) => /\/toolkit(\/|["'`?#])|zippreview/i.test(readFileSync(file, "utf8")));
  assert.deepEqual(offenders, []);
});

test("no legacy mock backend or hardcoded local API address is shipped in public/", () => {
  const publicFiles = walk(fileURLToPath(frontend("public")));
  assert.ok(!publicFiles.some((file) => /mock-backend/i.test(file)));
  const offenders = publicFiles
    .filter((file) => /\.(html|js|css|txt)$/.test(file))
    .filter((file) => /127\.0\.0\.1:8000|localhost:8000/.test(readFileSync(file, "utf8")));
  assert.deepEqual(offenders, []);
});
