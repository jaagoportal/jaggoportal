// Types for tokenStorage.js (plain JavaScript). Keep in sync with that file.
// Lets TypeScript files import the token helpers without any-typed modules.

export const tokenStorage: {
  /** The stored access token, or null when signed out. */
  getAccess: () => string | null;
  /** The stored role, or null when signed out. */
  getRole: () => string | null;
  /** The stored user (parsed JSON), or null when missing or unreadable. */
  getUser: () => unknown;
  /** Stores whichever of access, role and user are provided (falsy values are skipped). */
  setSession: (session: {
    access?: string | null | undefined;
    role?: string | null | undefined;
    user?: unknown;
  }) => void;
  /** Stores the access token when provided. */
  setAccess: (access?: string | null) => void;
  /** Removes the whole stored session, including any leftover legacy refresh token. */
  clear: () => void;
};
