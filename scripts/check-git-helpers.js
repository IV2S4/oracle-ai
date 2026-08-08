#!/usr/bin/env node
/**
 * Unit smoke tests for lib/git-helpers.js (no Electron).
 */
const assert = require("assert");
const {
  sanitizeGitRef,
  classifyGitSyncFailure,
  summarizeGitSyncResult,
  parsePorcelainLine,
  summarizePorcelainFiles,
  resolveGitCommitPlan,
  classifyGitCommitFailure,
  emptyStagedCommitResult,
  emptyAmendNoopResult,
  emptyAmendPublishedResult,
  summarizeGitCommitResult,
  parseBranchStatusLine,
  assessAmendSafety,
  summarizeGitStatus,
  formatAmendSafetyChip,
  sanitizeStashRef,
  resolveGitStashPlan,
  buildGitStashArgs,
  stashRefAfterStore,
  parseStashList,
  emptyStashNothingResult,
  emptyStashPlanErrorResult,
  describeGitStashCommandPlan,
  formatGitStashResult,
  simulateAgentGitStashDryRun,
  classifyGitStashFailure,
  truncateStashDiff,
  summarizeGitStashResult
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
  assert.match(dirty.hint, /gitStash/i);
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

check("resolveGitCommitPlan modes", () => {
  assert.strictEqual(resolveGitCommitPlan({ message: "x" }).mode, "all");
  assert.strictEqual(resolveGitCommitPlan({ message: "x", stagedOnly: true }).mode, "staged");
  assert.strictEqual(resolveGitCommitPlan({ message: "x", addAll: false }).mode, "staged");
  assert.strictEqual(resolveGitCommitPlan({ message: "x", staged: true }).mode, "staged");
  const paths = resolveGitCommitPlan({ message: "x", paths: ["a.js", " b.js "] });
  assert.strictEqual(paths.mode, "paths");
  assert.deepStrictEqual(paths.paths, ["a.js", "b.js"]);
  assert.strictEqual(resolveGitCommitPlan({ message: "x", path: "only.js", stagedOnly: true }).mode, "paths");
});

check("resolveGitCommitPlan amend / noEdit", () => {
  const amendMsg = resolveGitCommitPlan({ message: "fixup", amend: true, stagedOnly: true });
  assert.strictEqual(amendMsg.amend, true);
  assert.strictEqual(amendMsg.noEdit, false);
  assert.strictEqual(amendMsg.mode, "staged");
  assert.strictEqual(amendMsg.forceAmend, false);
  const amendNoEdit = resolveGitCommitPlan({ amend: true, stagedOnly: true });
  assert.strictEqual(amendNoEdit.amend, true);
  assert.strictEqual(amendNoEdit.noEdit, true);
  assert.strictEqual(amendNoEdit.message, "");
  const forceNoEdit = resolveGitCommitPlan({ message: "ignored-if-noEdit", amend: true, noEdit: true });
  assert.strictEqual(forceNoEdit.noEdit, true);
  const forced = resolveGitCommitPlan({ amend: true, forceAmend: true, message: "x" });
  assert.strictEqual(forced.forceAmend, true);
  assert.strictEqual(resolveGitCommitPlan({ forceAmend: true, message: "x" }).forceAmend, false);
});

check("parseBranchStatusLine ahead/behind/upstream", () => {
  const synced = parseBranchStatusLine("## main...origin/main");
  assert.strictEqual(synced.branch, "main");
  assert.strictEqual(synced.upstream, "origin/main");
  assert.strictEqual(synced.ahead, 0);
  assert.strictEqual(synced.behind, 0);

  const ahead = parseBranchStatusLine("main...origin/main [ahead 2]");
  assert.strictEqual(ahead.ahead, 2);
  assert.strictEqual(ahead.behind, 0);

  const both = parseBranchStatusLine("## feature/x...origin/feature/x [ahead 1, behind 3]");
  assert.strictEqual(both.branch, "feature/x");
  assert.strictEqual(both.ahead, 1);
  assert.strictEqual(both.behind, 3);

  const gone = parseBranchStatusLine("## main...origin/main [gone]");
  assert.strictEqual(gone.gone, true);
  assert.strictEqual(gone.upstream, "origin/main");

  const local = parseBranchStatusLine("## topic");
  assert.strictEqual(local.branch, "topic");
  assert.strictEqual(local.upstream, null);
  assert.strictEqual(local.ahead, null);

  const det = parseBranchStatusLine("## HEAD (no branch)");
  assert.strictEqual(det.detached, true);
});

check("assessAmendSafety published vs local tip", () => {
  const published = assessAmendSafety({ upstream: "origin/main", ahead: 0, behind: 0 });
  assert.strictEqual(published.safe, false);
  assert.strictEqual(published.published, true);
  assert.strictEqual(published.error, "AMEND_PUBLISHED");
  assert.match(published.hint, /forceAmend/i);

  const behind = assessAmendSafety({ upstream: "origin/main", ahead: 0, behind: 2 });
  assert.strictEqual(behind.safe, false);
  assert.strictEqual(behind.error, "AMEND_PUBLISHED");

  const localTip = assessAmendSafety({ upstream: "origin/main", ahead: 1, behind: 0 });
  assert.strictEqual(localTip.safe, true);
  assert.strictEqual(localTip.error, null);

  const diverged = assessAmendSafety({ upstream: "origin/main", ahead: 2, behind: 1 });
  assert.strictEqual(diverged.safe, true);

  const forced = assessAmendSafety({ upstream: "origin/main", ahead: 0 }, { forceAmend: true });
  assert.strictEqual(forced.safe, true);
  assert.strictEqual(forced.force, true);

  assert.strictEqual(assessAmendSafety({ upstream: null, ahead: null }).safe, true);
  assert.strictEqual(assessAmendSafety({ detached: true }).safe, true);
  assert.strictEqual(assessAmendSafety({ upstream: "origin/main", gone: true }).safe, true);

  const refused = emptyAmendPublishedResult(published);
  assert.strictEqual(refused.ok, false);
  assert.strictEqual(refused.error, "AMEND_PUBLISHED");
  assert.strictEqual(refused.published, true);
});

check("summarizeGitStatus amendSafety + ahead/behind summary", () => {
  const published = summarizeGitStatus({
    ok: true,
    isRepo: true,
    branch: "main...origin/main",
    branchRaw: "main...origin/main",
    tracking: parseBranchStatusLine("## main...origin/main"),
    files: [parsePorcelainLine("M  a.js")],
    counts: summarizePorcelainFiles([parsePorcelainLine("M  a.js")])
  });
  assert.strictEqual(published.branchName, "main");
  assert.strictEqual(published.upstream, "origin/main");
  assert.strictEqual(published.ahead, 0);
  assert.strictEqual(published.behind, 0);
  assert.strictEqual(published.amendSafety.safe, false);
  assert.strictEqual(published.amendSafety.error, "AMEND_PUBLISHED");
  assert.match(published.summary, /AMEND_PUBLISHED/);
  assert.match(published.summary, /ahead 0/);
  assert.match(published.summaryLines[0], /staged 1/);

  const localTip = summarizeGitStatus({
    ok: true,
    isRepo: true,
    branchRaw: "feat...origin/feat [ahead 2]",
    tracking: parseBranchStatusLine("## feat...origin/feat [ahead 2]"),
    files: []
  });
  assert.strictEqual(localTip.amendSafety.safe, true);
  assert.strictEqual(localTip.ahead, 2);
  assert.match(localTip.summary, /amend: OK \(local tip\)/);
  assert.match(localTip.summary, /\(working tree clean\)/);

  const noRepo = summarizeGitStatus({ isRepo: false, error: "NOT_GIT_REPO" });
  assert.strictEqual(noRepo.isRepo, false);
  assert.match(noRepo.summary, /No es repositorio git/);
});

check("formatAmendSafetyChip published / local tip / force", () => {
  const published = formatAmendSafetyChip(
    assessAmendSafety({ upstream: "origin/main", ahead: 0, behind: 0 })
  );
  assert.ok(published);
  assert.strictEqual(published.state, "err");
  assert.strictEqual(published.code, "AMEND_PUBLISHED");
  assert.match(published.label, /PUBLISHED/);
  assert.match(published.text, /origin\/main/);

  const forced = formatAmendSafetyChip(
    assessAmendSafety({ upstream: "origin/main", ahead: 0, behind: 0 }),
    { forceAmend: true }
  );
  assert.strictEqual(forced.state, "warn");
  assert.strictEqual(forced.code, "FORCE");
  assert.match(forced.label, /FORCE/);

  const localTip = formatAmendSafetyChip(
    assessAmendSafety({ upstream: "origin/feat", ahead: 2, behind: 0 })
  );
  assert.strictEqual(localTip.state, "ok");
  assert.strictEqual(localTip.code, "LOCAL_TIP");
  assert.match(localTip.label, /local tip/i);
  assert.match(localTip.text, /ahead 2/);

  const noUp = formatAmendSafetyChip(assessAmendSafety({ upstream: null, ahead: null }));
  assert.strictEqual(noUp.state, "ok");
  assert.strictEqual(noUp.code, "OK");

  assert.strictEqual(formatAmendSafetyChip(null), null);
});

check("parsePorcelainLine + summarizePorcelainFiles counts", () => {
  const m = parsePorcelainLine("M  src/a.js");
  assert.strictEqual(m.xy, "M ");
  assert.strictEqual(m.path, "src/a.js");
  const mm = parsePorcelainLine("MM src/b.js");
  assert.strictEqual(mm.xy, "MM");
  const ut = parsePorcelainLine("?? new.txt");
  assert.strictEqual(ut.xy, "??");
  const counts = summarizePorcelainFiles([
    parsePorcelainLine("M  staged.js"),
    parsePorcelainLine(" M dirty.js"),
    parsePorcelainLine("MM both.js"),
    parsePorcelainLine("?? untracked.js"),
    parsePorcelainLine("A  added.js")
  ]);
  assert.strictEqual(counts.staged, 3); // M , MM, A
  assert.strictEqual(counts.unstaged, 2); //  M, MM
  assert.strictEqual(counts.untracked, 1);
  assert.strictEqual(counts.total, 5);
  assert.strictEqual(counts.dirty, true);
});

check("summarizeGitCommitResult + empty staged", () => {
  const empty = emptyStagedCommitResult();
  assert.strictEqual(empty.ok, false);
  assert.strictEqual(empty.error, "NO_STAGED");
  assert.match(empty.hint, /index/i);

  const ok = summarizeGitCommitResult({ code: 0, stdout: "[main abc] msg\n", stderr: "" }, { mode: "staged", stagedOnly: true, addAll: false, message: "msg" });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.error, null);
  assert.match(ok.hint, /staged/i);

  const amendOk = summarizeGitCommitResult({ code: 0, stdout: "[main def] fixup\n", stderr: "" }, {
    mode: "staged", stagedOnly: true, addAll: false, message: "fixup", amend: true, noEdit: false
  });
  assert.strictEqual(amendOk.ok, true);
  assert.strictEqual(amendOk.amend, true);
  assert.match(amendOk.hint, /Amend OK/i);

  const noop = emptyAmendNoopResult();
  assert.strictEqual(noop.error, "AMEND_NOOP");
  assert.strictEqual(noop.amend, true);

  const nothing = summarizeGitCommitResult({
    code: 1,
    stdout: "",
    stderr: "nothing to commit, working tree clean"
  }, { mode: "all", addAll: true });
  assert.strictEqual(nothing.error, "NOTHING_TO_COMMIT");

  assert.strictEqual(classifyGitCommitFailure({
    code: 128,
    stderr: "Author identity unknown\n*** Please tell me who you are."
  }, { mode: "all" }).error, "NO_IDENT");

  assert.strictEqual(classifyGitCommitFailure({
    code: 128,
    stderr: "fatal: You have nothing to amend."
  }, { mode: "staged", amend: true }).error, "AMEND_FAILED");
});

check("sanitizeStashRef + resolveGitStashPlan", () => {
  assert.strictEqual(sanitizeStashRef(0), "stash@{0}");
  assert.strictEqual(sanitizeStashRef("2"), "stash@{2}");
  assert.strictEqual(sanitizeStashRef("stash@{3}"), "stash@{3}");
  assert.throws(() => sanitizeStashRef("HEAD"), /BAD_STASH_REF/);
  assert.throws(() => sanitizeStashRef("stash@{x}"), /BAD_STASH_REF/);

  const list = resolveGitStashPlan({});
  assert.strictEqual(list.action, "list");
  assert.strictEqual(list.mutates, false);

  const push = resolveGitStashPlan({ action: "save", message: "wip", includeUntracked: true });
  assert.strictEqual(push.action, "push");
  assert.strictEqual(push.includeUntracked, true);
  assert.strictEqual(push.mutates, true);
  assert.strictEqual(push.message, "wip");

  const pop = resolveGitStashPlan({ op: "pop", ref: 1 });
  assert.strictEqual(pop.action, "pop");
  assert.strictEqual(pop.ref, "stash@{1}");
  assert.strictEqual(pop.mutates, true);

  const staged = resolveGitStashPlan({ action: "push", stagedOnly: true });
  assert.strictEqual(staged.stagedOnly, true);

  const keep = resolveGitStashPlan({ action: "push", keepIndex: true, includeUntracked: true });
  assert.strictEqual(keep.keepIndex, true);
  assert.strictEqual(keep.includeUntracked, true);

  const show = resolveGitStashPlan({ action: "show", ref: 0 });
  assert.strictEqual(show.action, "show");
  assert.strictEqual(show.ref, "stash@{0}");
  assert.strictEqual(show.mutates, false);

  const applyIdx = resolveGitStashPlan({ action: "apply", ref: 0, restoreIndex: true });
  assert.strictEqual(applyIdx.restoreIndex, true);
  assert.strictEqual(applyIdx.ref, "stash@{0}");
  assert.match(buildGitStashArgs(applyIdx), /stash apply --index stash@\{0\}/);

  const popIdx = resolveGitStashPlan({ action: "pop", withIndex: true, stash: 2 });
  assert.strictEqual(popIdx.restoreIndex, true);
  assert.strictEqual(popIdx.ref, "stash@{2}");
  assert.match(buildGitStashArgs(popIdx), /stash pop --index stash@\{2\}/);

  const branch = resolveGitStashPlan({ action: "checkout", branch: "fix/from-stash", ref: 1 });
  assert.strictEqual(branch.action, "branch");
  assert.strictEqual(branch.branch, "fix/from-stash");
  assert.strictEqual(branch.ref, "stash@{1}");
  assert.strictEqual(branch.mutates, true);
  assert.strictEqual(buildGitStashArgs(branch), "stash branch fix/from-stash stash@{1}");

  const rename = resolveGitStashPlan({ action: "reword", message: "wip rename", ref: 0 });
  assert.strictEqual(rename.action, "rename");
  assert.strictEqual(rename.message, "wip rename");
  assert.strictEqual(buildGitStashArgs(rename), null);
  assert.strictEqual(stashRefAfterStore("stash@{0}"), "stash@{1}");
  assert.strictEqual(stashRefAfterStore(3), "stash@{4}");

  assert.throws(() => resolveGitStashPlan({ action: "branch" }), /BAD_STASH_BRANCH/);
  assert.throws(() => resolveGitStashPlan({ action: "rename", ref: 0 }), /BAD_STASH_MESSAGE/);
  assert.throws(() => resolveGitStashPlan({ action: "branch", branch: "bad..name" }), /BAD_GIT_REF/);
  assert.throws(() => resolveGitStashPlan({ action: "rebase" }), /BAD_STASH_ACTION/);
});

check("truncateStashDiff", () => {
  const small = truncateStashDiff("abc", 1000);
  assert.strictEqual(small.truncated, false);
  assert.strictEqual(small.text, "abc");
  assert.strictEqual(small.length, 3);

  const big = truncateStashDiff("x".repeat(500), 200);
  assert.strictEqual(big.truncated, true);
  assert.strictEqual(big.length, 500);
  assert.match(big.text, /truncated 500/);
  assert.ok(big.text.length < 500);
});

check("parseStashList + summarizeGitStashResult", () => {
  const entries = parseStashList("stash@{0}\tabc1234\t2026-08-07T04:00:00Z\tWIP on main: msg\nstash@{1}\tdef5678\t2026-08-06T01:00:00Z\told\n");
  assert.strictEqual(entries.length, 2);
  assert.strictEqual(entries[0].ref, "stash@{0}");
  assert.strictEqual(entries[0].short, "abc1234");
  assert.match(entries[0].subject, /WIP/);

  const legacy = parseStashList("stash@{0}: WIP on main: abc message\nstash@{1}: On feature: note\n");
  assert.strictEqual(legacy.length, 2);
  assert.strictEqual(legacy[1].ref, "stash@{1}");

  const listOk = summarizeGitStashResult({ code: 0, stdout: "stash@{0}\th1\t2026-01-01\thello\n", stderr: "" }, { action: "list" });
  assert.strictEqual(listOk.ok, true);
  assert.strictEqual(listOk.count, 1);
  assert.match(listOk.hint, /1 entrada/i);

  const pushOk = summarizeGitStashResult({ code: 0, stdout: "Saved working directory...\n", stderr: "" }, {
    action: "push", message: "wip", includeUntracked: false, keepIndex: false, stagedOnly: false, ref: null
  });
  assert.strictEqual(pushOk.ok, true);
  assert.match(pushOk.hint, /gitPull|pop/i);

  const keepPush = summarizeGitStashResult({ code: 0, stdout: "Saved...\n", stderr: "" }, {
    action: "push", message: "wip", includeUntracked: true, keepIndex: true, stagedOnly: false, ref: null
  });
  assert.strictEqual(keepPush.ok, true);
  assert.match(keepPush.hint, /keep-index/i);

  const nothing = emptyStashNothingResult({ action: "push" });
  assert.strictEqual(nothing.error, "NOTHING_TO_STASH");

  assert.strictEqual(classifyGitStashFailure({
    code: 1,
    stderr: "No stash entries found."
  }, { action: "pop" }).error, "NO_STASH");

  assert.strictEqual(classifyGitStashFailure({
    code: 1,
    stderr: "No local changes to save"
  }, { action: "push" }).error, "NOTHING_TO_STASH");

  const conflict = summarizeGitStashResult({
    code: 1,
    stdout: "",
    stderr: "CONFLICT (content): Merge conflict in a.js"
  }, { action: "pop", ref: "stash@{0}" });
  assert.strictEqual(conflict.ok, false);
  assert.strictEqual(conflict.error, "CONFLICT");

  const branchOk = summarizeGitStashResult({
    code: 0, stdout: "Switched to a new branch...\n", stderr: ""
  }, { action: "branch", branch: "wip/x", ref: "stash@{0}" });
  assert.strictEqual(branchOk.ok, true);
  assert.strictEqual(branchOk.branch, "wip/x");
  assert.match(branchOk.hint, /stash branch OK/i);

  const renameOk = summarizeGitStashResult({
    code: 0, stdout: "Dropped...\n", stderr: ""
  }, { action: "rename", message: "new label", ref: "stash@{1}" });
  assert.strictEqual(renameOk.ok, true);
  assert.match(renameOk.hint, /rename OK/i);

  const applyIdxOk = summarizeGitStashResult({
    code: 0, stdout: "On branch main\n", stderr: ""
  }, { action: "apply", restoreIndex: true, ref: "stash@{0}" });
  assert.strictEqual(applyIdxOk.ok, true);
  assert.strictEqual(applyIdxOk.restoreIndex, true);
  assert.match(applyIdxOk.hint, /--index/i);

  assert.strictEqual(classifyGitStashFailure({
    code: 128,
    stderr: "fatal: A branch named 'wip/x' already exists."
  }, { action: "branch" }).error, "BRANCH_EXISTS");
});

check("emptyStashPlanErrorResult + formatGitStashResult", () => {
  const badBranch = emptyStashPlanErrorResult({ action: "branch" }, "BAD_STASH_BRANCH");
  assert.strictEqual(badBranch.ok, false);
  assert.strictEqual(badBranch.error, "BAD_STASH_BRANCH");
  assert.match(badBranch.hint, /branch\/name\/branchName/i);
  const badBranchLine = formatGitStashResult(badBranch);
  assert.match(badBranchLine, /gitStash branch FAIL \[BAD_STASH_BRANCH\]/);
  assert.match(badBranchLine, /hint:/i);

  const badMsg = emptyStashPlanErrorResult({ action: "reword", ref: 0 }, "BAD_STASH_MESSAGE");
  assert.strictEqual(badMsg.error, "BAD_STASH_MESSAGE");
  assert.match(formatGitStashResult(badMsg), /BAD_STASH_MESSAGE/);

  const thrown = new Error("BAD_GIT_REF");
  thrown.code = "BAD_GIT_REF";
  const badRef = emptyStashPlanErrorResult({ action: "branch", branch: "bad..name" }, thrown);
  assert.strictEqual(badRef.error, "BAD_GIT_REF");

  const plain = formatGitStashResult({ error: "NO_WORKSPACE" });
  assert.strictEqual(plain, "gitStash error: NO_WORKSPACE");
});

check("describeGitStashCommandPlan branch + rename steps", () => {
  const branch = resolveGitStashPlan({ action: "checkout", branchName: "fix/from-stash", stash: 1 });
  const bcmd = describeGitStashCommandPlan(branch);
  assert.strictEqual(bcmd.kind, "args");
  assert.strictEqual(bcmd.args, "stash branch fix/from-stash stash@{1}");

  const rename = resolveGitStashPlan({ action: "reword", message: "oracle-wip", ref: 0 });
  const rcmd = describeGitStashCommandPlan(rename);
  assert.strictEqual(rcmd.kind, "steps");
  assert.strictEqual(rcmd.dropRef, "stash@{1}");
  assert.strictEqual(rcmd.steps.length, 3);
  assert.strictEqual(rcmd.steps[0].cmd, "rev-parse stash@{0}");
  assert.match(rcmd.steps[1].cmd, /stash store -m "oracle-wip"/);
  assert.strictEqual(rcmd.steps[2].cmd, "stash drop stash@{1}");
  assert.strictEqual(rcmd.steps[2].purpose, "drop-shifted-original");
});

check("agent stash branch/rename dry-run shapes", () => {
  const branchOk = simulateAgentGitStashDryRun({
    action: "from-stash",
    branchName: "fix/recover",
    stash: 0
  });
  assert.strictEqual(branchOk.dryRun, true);
  assert.strictEqual(branchOk.planError, false);
  assert.strictEqual(branchOk.ok, true);
  assert.strictEqual(branchOk.plan.action, "branch");
  assert.strictEqual(branchOk.plan.mutates, true);
  assert.strictEqual(branchOk.command.kind, "args");
  assert.strictEqual(branchOk.command.args, "stash branch fix/recover stash@{0}");
  assert.strictEqual(branchOk.result.branch, "fix/recover");
  assert.strictEqual(branchOk.result.ref, "stash@{0}");
  assert.match(branchOk.agentLine, /gitStash branch OK/);
  assert.match(branchOk.agentLine, /branch: fix\/recover/);
  assert.match(branchOk.agentLine, /ref: stash@\{0\}/);
  assert.match(branchOk.agentLine, /hint:.*stash branch OK/i);

  const branchClash = simulateAgentGitStashDryRun({
    action: "branch",
    name: "fix/recover",
    ref: 0
  }, { simulate: "branch-exists" });
  assert.strictEqual(branchClash.ok, false);
  assert.strictEqual(branchClash.result.error, "BRANCH_EXISTS");
  assert.match(branchClash.agentLine, /gitStash branch FAIL \[BRANCH_EXISTS\]/);
  assert.match(branchClash.agentLine, /hint:/i);

  const renameOk = simulateAgentGitStashDryRun({
    action: "reword",
    message: "oracle-wip",
    ref: 1
  });
  assert.strictEqual(renameOk.ok, true);
  assert.strictEqual(renameOk.plan.action, "rename");
  assert.strictEqual(renameOk.command.kind, "steps");
  assert.strictEqual(renameOk.command.dropRef, "stash@{2}");
  assert.strictEqual(renameOk.result.droppedRef, "stash@{2}");
  assert.match(renameOk.agentLine, /gitStash rename OK/);
  assert.match(renameOk.agentLine, /message: oracle-wip/);
  assert.match(renameOk.agentLine, /ref: stash@\{1\}/);
  assert.match(renameOk.agentLine, /rename OK/i);

  const renameMissing = simulateAgentGitStashDryRun({
    action: "rename",
    message: "x",
    ref: 9
  }, { simulate: "no-stash" });
  assert.strictEqual(renameMissing.ok, false);
  assert.strictEqual(renameMissing.result.error, "NO_STASH");
  assert.match(renameMissing.agentLine, /FAIL \[NO_STASH\]/);

  const planErr = simulateAgentGitStashDryRun({ action: "branch" });
  assert.strictEqual(planErr.planError, true);
  assert.strictEqual(planErr.ok, false);
  assert.strictEqual(planErr.result.error, "BAD_STASH_BRANCH");
  assert.match(planErr.agentLine, /BAD_STASH_BRANCH/);

  const renamePlanErr = simulateAgentGitStashDryRun({ action: "rename", ref: 0 });
  assert.strictEqual(renamePlanErr.result.error, "BAD_STASH_MESSAGE");
  assert.match(renamePlanErr.agentLine, /BAD_STASH_MESSAGE/);
});

if (failed) {
  console.error("git helpers check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("git helpers OK");
