// Regression tests for JAAGO-012 (frontend response headers). Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  buildSecurityHeaders,
  resolveFrameAncestors,
  withSecurityHeaders,
} from "./securityHeaders.ts";

test("default headers forbid framing and sniffing", () => {
  const h = buildSecurityHeaders();
  assert.match(h["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.match(h["Content-Security-Policy"], /object-src 'none'/);
  assert.match(h["Content-Security-Policy"], /base-uri 'self'/);
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(h["Permissions-Policy"], /camera=\(\)/);
});

test("no HSTS and no script-src are sent (host / nonce decisions are pending)", () => {
  const h = buildSecurityHeaders();
  assert.equal("Strict-Transport-Security" in h, false);
  assert.doesNotMatch(h["Content-Security-Policy"], /script-src|default-src/);
});

test("frame-ancestors can be allow-listed and then X-Frame-Options is omitted", () => {
  const h = buildSecurityHeaders("'self' https://example.com");
  assert.match(h["Content-Security-Policy"], /frame-ancestors 'self' https:\/\/example\.com;/);
  assert.equal("X-Frame-Options" in h, false);
});

test("unsafe frame-ancestors values fall back to the strict default", () => {
  for (const bad of [
    "'self'; script-src *",
    "https://a.com, https://b.com",
    "javascript:alert(1)",
    "*; x",
  ]) {
    assert.equal(resolveFrameAncestors(bad), "'none'", bad);
  }
  assert.equal(resolveFrameAncestors("   "), "'none'");
  assert.equal(resolveFrameAncestors(undefined), "'none'");
});

test("withSecurityHeaders keeps status, body and existing headers", async () => {
  const original = new Response("hello", {
    status: 404,
    headers: { "content-type": "text/html", "Referrer-Policy": "no-referrer" },
  });
  const out = withSecurityHeaders(original);
  assert.equal(out.status, 404);
  assert.equal(await out.text(), "hello");
  assert.equal(out.headers.get("content-type"), "text/html");
  assert.equal(out.headers.get("Referrer-Policy"), "no-referrer");
  assert.equal(out.headers.get("X-Content-Type-Options"), "nosniff");
});

test("every SSR response path in src/server.ts goes through the header wrapper", () => {
  const server = readFileSync(new URL("../server.ts", import.meta.url), "utf8");
  assert.match(server, /applySecurityHeaders\(await normalizeCatastrophicSsrResponse/);
  assert.match(server, /applySecurityHeaders\(\s*new Response\(renderErrorPage\(\)/);
  assert.match(server, /import\.meta\.env\.DEV/);
});
