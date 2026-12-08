// Regression tests for JAAGO-022: the volunteer dashboard is server-rendered, and
// localStorage does not exist on the server, so the cached user must be read in
// an effect after mount, never while rendering. Run with: npm test
//
// The route imports React, TanStack Router and axios (not installed here), so the
// component is checked from its source and the storage behaviour is run for real.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { tokenStorage } from "../services/tokenStorage.js";

const source = readFileSync(new URL("./volunteer.dashboard.jsx", import.meta.url), "utf8");
const component = source.slice(source.indexOf("function VolunteerDashboard()"));

// the component body up to the first "return (" of the render output
const beforeJsx = component.slice(0, component.indexOf("return (\n"));

// every useEffect(() => { ... }, []) block in the component
const effects = [...component.matchAll(/useEffect\(\(\) => \{([\s\S]*?)\n  \}, \[\]\);/g)].map(
  (m) => m[1],
);

test("getCurrentUser is not called while rendering (it would hit localStorage on the server)", () => {
  // strip the effect bodies, then nothing in the render path may call it
  let renderPath = beforeJsx;
  for (const body of effects) renderPath = renderPath.replace(body, "");
  assert.doesNotMatch(renderPath, /getCurrentUser\(\)/);
  assert.doesNotMatch(component, /const cachedUser = getCurrentUser\(\)/);
  assert.doesNotMatch(source, /(localStorage|sessionStorage)\./); // no direct storage access in the route
});

test("the cached user starts empty, so the server and first client render match", () => {
  assert.match(component, /const \[cachedUser, setCachedUser\] = useState\(null\);/);
});

test("the cached user is read after mount, inside an effect", () => {
  const reader = effects.find((body) => body.includes("getCurrentUser()"));
  assert.ok(reader, "no effect reads the cached user");
  assert.match(reader, /setCachedUser\(/);
  assert.equal(effects.filter((body) => body.includes("getCurrentUser()")).length, 1);
});

test("a stored value that is not an object is ignored", () => {
  const reader = effects.find((body) => body.includes("getCurrentUser()"));
  assert.match(reader, /typeof stored === "object"/);
  assert.match(reader, /: null\)/);
});

test("the greeting still uses the cached name until the API data arrives", () => {
  assert.match(component, /const volunteer = dashboard\?\.volunteer \|\| cachedUser \|\| \{\};/);
  assert.match(component, /volunteer\.name\s*\?\s*`Welcome, \$\{volunteer\.name\}`/);
});

test("dashboard loading, logout and sign-in redirect are unchanged", () => {
  assert.match(component, /API\.get\("\/teachers\/dashboard\/"\)/);
  assert.match(component, /logout\(\);\s*navigate\(\{ to: "\/teacher\/signin" \}\);/);
  assert.match(component, /VOLUNTEER_REMOVED/);
  assert.ok(effects.some((body) => body.includes("loadDashboard()")));
});

// ---- the storage helper the effect relies on: real behaviour, with and without localStorage
class MemoryStorage {
  constructor() {
    this.data = new Map();
  }
  getItem(key) {
    return this.data.has(key) ? this.data.get(key) : null;
  }
  setItem(key, value) {
    this.data.set(key, String(value));
  }
  removeItem(key) {
    this.data.delete(key);
  }
}

test("without localStorage (the server) the helper throws, which is why it must not run during render", () => {
  delete globalThis.localStorage;
  assert.throws(() => tokenStorage.getUser(), ReferenceError);
});

test("after mount (localStorage present) a stored user is returned", () => {
  globalThis.localStorage = new MemoryStorage();
  tokenStorage.setSession({
    access: "a",
    role: "TEACHER_VOLUNTEER",
    user: { name: "Asha", user_id: "V1" },
  });
  assert.deepEqual(tokenStorage.getUser(), { name: "Asha", user_id: "V1" });
});

test("missing or malformed stored users do not throw", () => {
  globalThis.localStorage = new MemoryStorage();
  assert.equal(tokenStorage.getUser(), null);
  localStorage.setItem("jaago_user", "{not json");
  assert.equal(tokenStorage.getUser(), null);
  localStorage.setItem("jaago_user", "null");
  assert.equal(tokenStorage.getUser(), null);
});
