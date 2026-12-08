/* ============================================================
   TOKEN STORAGE

   The backend (accounts.LoginView / teachers.TeacherLoginView)
   returns a SimpleJWT access token only. There is no refresh
   endpoint, so no refresh token is issued or stored (JAAGO-018).
   The access token is kept in localStorage so a page refresh does
   not sign the user out; it expires after 30 minutes.

   This lives in its own file (no axios, no Vite env) so it can be
   unit tested with `npm test`. services/api.js re-exports it.
   ============================================================ */

const ACCESS_TOKEN_KEY = "jaago_access_token";
const ROLE_KEY = "jaago_role";
const USER_KEY = "jaago_user";

// Key left behind by older builds that stored a refresh token; removed on clear().
const LEGACY_REFRESH_TOKEN_KEY = "jaago_refresh_token";

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRole: () => localStorage.getItem(ROLE_KEY),
  getUser: () => {
    const raw = localStorage.getItem(USER_KEY);
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession: ({ access, role, user }) => {
    // A refresh token is never stored, even if a response includes one.
    if (access) localStorage.setItem(ACCESS_TOKEN_KEY, access);
    if (role) localStorage.setItem(ROLE_KEY, role);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  setAccess: (access) => {
    if (access) localStorage.setItem(ACCESS_TOKEN_KEY, access);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(USER_KEY);
  },
};
