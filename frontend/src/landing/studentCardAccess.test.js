// Regression tests for JAAGO-029: the landing page's "student" card must not
// send signed-out visitors to /student/signup (the backend only lets a signed-in
// volunteer, Admin 1 or Admin 2 register students). Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { STUDENT_REGISTRAR_ROLES, studentCardAccess } from "./studentCardAccess.ts";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const routeTree = read("../routeTree.gen.ts");
// every generated route appears in the FileRoutesByFullPath map as  '/path': typeof XRoute
const hasRoute = (path) => routeTree.includes(`'${path}': typeof `);

const allTargets = (access) => [access.to, ...access.links.map((link) => link.to)];

test("signed-out visitors are sent to a sign-in page, not the signup form", () => {
  for (const state of [
    { signedIn: false, role: null },
    { signedIn: false, role: "TEACHER_VOLUNTEER" }, // stale role without a token
    { signedIn: false },
  ]) {
    const access = studentCardAccess(state);
    assert.equal(access.to, "/teacher/signin");
    assert.ok(!allTargets(access).includes("/student/signup"));
    assert.match(access.action, /sign in/i);
    assert.match(access.description, /sign(ed)?[- ]in/i);
  }
});

test("signed-out visitors also get the admin sign-in routes", () => {
  const access = studentCardAccess({ signedIn: false, role: null });
  assert.deepEqual(
    access.links.map((link) => link.to),
    ["/admin1/signin", "/admin2/signin"],
  );
});

test("every role that may register students goes straight to the form", () => {
  assert.deepEqual([...STUDENT_REGISTRAR_ROLES].sort(), ["ADMIN1", "ADMIN2", "TEACHER_VOLUNTEER"]);
  for (const role of STUDENT_REGISTRAR_ROLES) {
    const access = studentCardAccess({ signedIn: true, role });
    assert.equal(access.to, "/student/signup", role);
    assert.match(access.action, /register a student/i);
    assert.deepEqual(access.links, []);
  }
});

test("signed-in users without a registrar role are not sent to a form that will reject them", () => {
  for (const role of [null, undefined, "", "STUDENT", "UNKNOWN"]) {
    const access = studentCardAccess({ signedIn: true, role });
    assert.notEqual(access.to, "/student/signup", String(role));
    assert.equal(access.to, "/teacher/signin");
  }
});

test("signed-out and role-less states never differ from each other", () => {
  assert.deepEqual(
    studentCardAccess({ signedIn: false, role: null }),
    studentCardAccess({ signedIn: true, role: null }),
  );
});

test("every destination is a real route in the app", () => {
  const states = [
    { signedIn: false, role: null },
    ...[...STUDENT_REGISTRAR_ROLES].map((role) => ({ signedIn: true, role })),
  ];
  for (const state of states) {
    for (const target of allTargets(studentCardAccess(state))) {
      assert.ok(hasRoute(target), `${target} is not in routeTree.gen.ts`);
    }
  }
});

test("the landing page wires the student card through the helper", () => {
  const landing = read("../routes/index.tsx");
  assert.match(landing, /studentCardAccess/);
  // the old unconditional link for everybody must be gone
  assert.doesNotMatch(landing, /to:\s*"\/student\/signup"/);
  // the signed-in check must run in an effect (the page is server-rendered; no localStorage on the server)
  assert.match(landing, /useEffect\(\(\) => \{[^}]*tokenStorage/s);
});

test("the student signup route and its sign-in hint still exist", () => {
  assert.ok(hasRoute("/student/signup"));
  assert.match(read("../signup/StudentSignup.jsx"), /Please sign in as a volunteer or admin first/);
});
