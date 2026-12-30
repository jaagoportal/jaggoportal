// Regression tests for JAAGO-018: the frontend stores an access token only.
// There is no refresh endpoint, so no refresh token may be stored or read.
// Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { tokenStorage } from "./tokenStorage.js";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

// Minimal in-memory localStorage (the helper only uses getItem/setItem/removeItem).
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
  keys() {
    return [...this.data.keys()];
  }
}

beforeEach(() => {
  globalThis.localStorage = new MemoryStorage();
});

test("the access token, role and user are stored and read back", () => {
  tokenStorage.setSession({
    access: "access-value",
    role: "ADMIN2",
    user: { id: 1, username: "someone" },
  });
  assert.equal(tokenStorage.getAccess(), "access-value");
  assert.equal(tokenStorage.getRole(), "ADMIN2");
  assert.deepEqual(tokenStorage.getUser(), { id: 1, username: "someone" });
});

test("setAccess updates only the access token", () => {
  tokenStorage.setSession({ access: "first", role: "ADMIN1" });
  tokenStorage.setAccess("second");
  assert.equal(tokenStorage.getAccess(), "second");
  assert.equal(tokenStorage.getRole(), "ADMIN1");
});

test("a refresh token is never stored, even if one is passed in", () => {
  tokenStorage.setSession({ access: "a", refresh: "refresh-value", role: "ADMIN1" });
  assert.deepEqual(localStorage.keys().sort(), ["jaago_access_token", "jaago_role"]);
  assert.ok(!localStorage.keys().some((key) => /refresh/i.test(key)));
  assert.ok(![...localStorage.data.values()].includes("refresh-value"));
});

test("there is no refresh-token accessor", () => {
  assert.equal("getRefresh" in tokenStorage, false);
});

test("clear() removes the whole session, including a leftover refresh token from older builds", () => {
  localStorage.setItem("jaago_refresh_token", "old-refresh-value");
  tokenStorage.setSession({ access: "a", role: "ADMIN1", user: { id: 1 } });
  tokenStorage.clear();
  assert.deepEqual(localStorage.keys(), []);
  assert.equal(tokenStorage.getAccess(), null);
  assert.equal(tokenStorage.getUser(), null);
});

test("a corrupted stored user does not throw", () => {
  localStorage.setItem("jaago_user", "{not json");
  assert.equal(tokenStorage.getUser(), null);
});

// api.js imports axios and Vite env, so its behaviour is checked from the source here.
test("api.js keeps the Bearer interceptor, logout and 401 clearing", () => {
  const api = read("./api.js");
  assert.match(api, /config\.headers\.Authorization = `Bearer \$\{token\}`/);
  assert.match(api, /tokenStorage\.getAccess\(\)/);
  assert.match(api, /export const logout = \(\) => \{\s*tokenStorage\.clear\(\);/);
  // 401 outside the login endpoints clears the session, with no retry
  assert.match(
    api,
    /error\.response\.status === 401 &&\s*!isLoginEndpoint\(originalRequest\?\.url\)\s*\)\s*\{\s*tokenStorage\.clear\(\);/,
  );
  assert.match(api, /export \{ tokenStorage \}/);
});

test("no refresh-token handling remains in the frontend source", () => {
  const api = read("./api.js");
  assert.doesNotMatch(api, /REFRESH_TOKEN_KEY|getRefresh|\.refresh\b|refresh:/);
  assert.doesNotMatch(api, /jaago_refresh_token/);
  // login helpers pass only the access token to the session
  assert.doesNotMatch(api, /refresh: data/);
});
