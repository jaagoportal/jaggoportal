// JAAGO-012: security headers added to every response produced by the SSR
// server entry (src/server.ts). This works on any host that runs the built
// server, so it does not depend on a host-specific _headers file.
//
// Deliberately NOT included (host/team decisions, see audit/FINAL-REPORT.md):
//   - Strict-Transport-Security: only valid once HTTPS is confirmed at the host.
//   - A script-src/style-src Content-Security-Policy: the SSR HTML carries inline
//     hydration scripts, so a safe policy needs per-request nonces and testing
//     against the real host and API origin.

const DEFAULT_FRAME_ANCESTORS = "'none'";

// Only source expressions a frame-ancestors list may contain; anything else
// (for example a stray ";" that could inject another directive) is rejected.
const FRAME_ANCESTOR_TOKEN = /^('none'|'self'|https?:\/\/[A-Za-z0-9.*:-]+|[A-Za-z0-9.*-]+)$/;

export function resolveFrameAncestors(raw?: string | null): string {
  const value = (raw ?? "").trim();
  if (!value) return DEFAULT_FRAME_ANCESTORS;
  const tokens = value.split(/\s+/);
  if (!tokens.every((token) => FRAME_ANCESTOR_TOKEN.test(token))) return DEFAULT_FRAME_ANCESTORS;
  return tokens.join(" ");
}

export function buildSecurityHeaders(frameAncestorsRaw?: string | null): Record<string, string> {
  const frameAncestors = resolveFrameAncestors(frameAncestorsRaw);
  const headers: Record<string, string> = {
    "Content-Security-Policy": `frame-ancestors ${frameAncestors}; base-uri 'self'; object-src 'none'; form-action 'self'`,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  };
  // X-Frame-Options cannot express an allow-list, so only send it for the strict default.
  if (frameAncestors === DEFAULT_FRAME_ANCESTORS) headers["X-Frame-Options"] = "DENY";
  return headers;
}

// Returns a copy of the response with the headers added. Headers the response
// already sets are left alone.
export function withSecurityHeaders(
  response: Response,
  frameAncestorsRaw?: string | null,
): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(buildSecurityHeaders(frameAncestorsRaw))) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
