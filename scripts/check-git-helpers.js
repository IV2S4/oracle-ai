#!/usr/bin/env node
/**
 * Unit smoke tests for lib/git-helpers.js (no Electron).
 */
const assert = require("assert");
const {
  sanitizeGitRef,
  classifyGitSyncFailure,
  summarizeGitSyncResult
} = require("../lib/git-helpers.js");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

check("sanitizeGitRef accepts normal refs", () => {
  assert.strictEqual(sanitizeGitRef("main"), "main");
  assert.strictEqual(sanitizeGitRef("feature/x-1"), "feature/x-1");
  assert.strictEqual(sanitizeGitRef("origin/HEAD"), "origin/HEAD");
});

check("sanitizeGitRef rejects injection / traversal", () => {
  assert.throws(() => sanitizeGitRef("main;rm -rf /"), /BAD_GIT_REF/);
  assert.throws(() => sanitizeGitRef("../etc"), /BAD_GIT_REF/);
  assert.throws(() => sanitizeGitRef("a b"), /BAD_GIT_REF/);
  assert.throws(() => sanitizeGitRef(""), /BAD_GIT_REF/);
});

check("classify NON_FF / CONFLICT / DIRTY", () => {
  const nonFf = classifyGitSyncFailure({
    code: 1,
    stderr: "fatal: Not possible to fast-forward, aborting.",
    stdout: ""
  }, "pull");
  assert.strictEqual(nonFf.error, "NON_FF");
  assert.match(nonFf.hint, /ff-only|diverg/i);

  const conflict = classifyGitSyncFailure({
    code: 1,
    stderr: "CONFLICT (content): Merge conflict in a.js\nAutomatic merge failed",
    stdout: ""
  }, "pull");
  assert.strictEqual(conflict.error, "CONFLICT");

  const dirty = classifyGitSyncFailure({
    code: 1,
    stderr: "error: Your local changes to the following files would be overwritten by merge",
    stdout: ""
  }, "pull");
  assert.strictEqual(dirty.error, "DIRTY_WORKTREE");
});

check("classify AUTH / NETWORK / NO_UPSTREAM", () => {
  assert.strictEqual(classifyGitSyncFailure({
    code: 128,
    stderr: "Authentication failed for 'https://github.com/x/y.git'",
    stdout: ""
  }, "fetch").error, "AUTH");

  assert.strictEqual(classifyGitSyncFailure({
    code: 128,
    stderr: "fatal: unable to access 'https://example.com/': Could not resolve host: example.com",
    stdout: ""
  }, "fetch").error, "NETWORK");

  assert.strictEqual(classifyGitSyncFailure({
    code: 1,
    stderr: "There is no tracking information for the current branch.",
    stdout: ""
  }, "pull").error, "NO_UPSTREAM");
});

check("summarizeGitSyncResult success + failure", () => {
  const ok = summarizeGitSyncResult({ code: 0, stdout: "Already up to date.\n", stderr: "" }, "pull");
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.error, null);
  assert.match(ok.hint, /ff-only/i);

  const bad = summarizeGitSyncResult({
    code: 1,
    stdout: "",
    stderr: "fatal: Not possible to fast-forward, aborting."
  }, "pull");
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.error, "NON_FF");
  assert.strictEqual(bad.op, "pull");

  const fetchOk = summarizeGitSyncResult({ code: 0, stdout: "", stderr: "" }, "fetch");
  assert.strictEqual(fetchOk.ok, true);
  assert.match(fetchOk.hint, /sin merge/i);
});

check("timeout / canceled classification", () => {
  assert.strictEqual(classifyGitSyncFailure({ code: 124, timedOut: true, stderr: "TIMEOUT" }, "pull").error, "TIMEOUT");
  assert.strictEqual(classifyGitSyncFailure({ code: 130, canceled: true, stderr: "CANCELED" }, "fetch").error, "CANCELED");
});

if (failed) {
  console.error("git helpers check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("git helpers OK");
