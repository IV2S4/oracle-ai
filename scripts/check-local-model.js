#!/usr/bin/env node
/**
 * Unit smoke tests for lib/local-model.js (no Electron).
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
  PREFERRED_MISSING_MAX_STREAK,
  resolvePreferredModel,
  nextPreferredAfterCardSelect,
  nextPreferredAfterProbe,
  describePreferredMissingState,
  describeLocalModelSelection
} = require("../lib/local-model.js");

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

check("preferred wins over card preset", () => {
  const r = resolvePreferredModel({
    preferred: "mistral",
    cardDefault: "qwen2.5",
    available: ["llama3.2", "mistral", "qwen2.5"],
    fallback: "llama3.2"
  });
  assert.strictEqual(r.model, "mistral");
  assert.strictEqual(r.source, "preferred");
});

check("card used when preferred empty", () => {
  const r = resolvePreferredModel({
    preferred: "",
    cardDefault: "qwen2.5",
    available: ["llama3.2", "qwen2.5"],
    fallback: "llama3.2"
  });
  assert.strictEqual(r.model, "qwen2.5");
  assert.strictEqual(r.source, "card");
});

check("available[0] when preferred missing from list and card unavailable", () => {
  const r = resolvePreferredModel({
    preferred: "gone",
    cardDefault: "also-gone",
    available: ["llama3.2", "mistral"],
    fallback: "x"
  });
  assert.strictEqual(r.model, "llama3.2");
  assert.strictEqual(r.source, "available");
});

check("keepMissingPreferred retains temporarily absent preferred", () => {
  const r = resolvePreferredModel({
    preferred: "mistral",
    cardDefault: "qwen2.5",
    available: ["llama3.2", "qwen2.5"],
    fallback: "llama3.2",
    keepMissingPreferred: true
  });
  assert.strictEqual(r.model, "mistral");
  assert.strictEqual(r.source, "preferred-missing");
});

check("fallback when nothing else", () => {
  const r = resolvePreferredModel({
    preferred: "",
    cardDefault: "",
    available: [],
    fallback: "llama3.2"
  });
  assert.strictEqual(r.model, "llama3.2");
  assert.strictEqual(r.source, "fallback");
});

check("card select keeps preferred", () => {
  assert.strictEqual(
    nextPreferredAfterCardSelect({
      preferred: "mistral",
      cardModel: "qwen2.5",
      available: ["mistral", "qwen2.5"]
    }),
    "mistral"
  );
});

check("card select keeps preferred even when missing from list", () => {
  assert.strictEqual(
    nextPreferredAfterCardSelect({
      preferred: "mistral",
      cardModel: "qwen2.5",
      available: ["llama3.2", "qwen2.5"]
    }),
    "mistral"
  );
});

check("card select seeds when preferred empty", () => {
  assert.strictEqual(
    nextPreferredAfterCardSelect({
      preferred: "",
      cardModel: "qwen2.5",
      available: ["llama3.2", "qwen2.5"]
    }),
    "qwen2.5"
  );
});

check("probe seeds when preferred empty", () => {
  const r = nextPreferredAfterProbe({
    preferred: "",
    available: ["llama3.2", "mistral"]
  });
  assert.deepStrictEqual(r, {
    preferred: "llama3.2",
    missing: false,
    seeded: true,
    expired: false,
    missStreak: 0,
    maxMissStreak: PREFERRED_MISSING_MAX_STREAK,
    expiredPreferred: ""
  });
});

check("probe keeps preferred when temporarily missing", () => {
  const r = nextPreferredAfterProbe({
    preferred: "mistral",
    available: ["llama3.2", "qwen2.5"],
    missStreak: 0
  });
  assert.deepStrictEqual(r, {
    preferred: "mistral",
    missing: true,
    seeded: false,
    expired: false,
    missStreak: 1,
    maxMissStreak: PREFERRED_MISSING_MAX_STREAK,
    expiredPreferred: ""
  });
});

check("probe keeps preferred when present", () => {
  const r = nextPreferredAfterProbe({
    preferred: "mistral",
    available: ["llama3.2", "mistral"],
    missStreak: 2
  });
  assert.deepStrictEqual(r, {
    preferred: "mistral",
    missing: false,
    seeded: false,
    expired: false,
    missStreak: 0,
    maxMissStreak: PREFERRED_MISSING_MAX_STREAK,
    expiredPreferred: ""
  });
});

check("probe freezes streak when list empty", () => {
  const r = nextPreferredAfterProbe({
    preferred: "mistral",
    available: [],
    missStreak: 2
  });
  assert.deepStrictEqual(r, {
    preferred: "mistral",
    missing: false,
    seeded: false,
    expired: false,
    missStreak: 2,
    maxMissStreak: PREFERRED_MISSING_MAX_STREAK,
    expiredPreferred: ""
  });
});

check("probe soft-expires after max miss streak", () => {
  const r = nextPreferredAfterProbe({
    preferred: "mistral",
    available: ["llama3.2", "qwen2.5"],
    missStreak: PREFERRED_MISSING_MAX_STREAK - 1
  });
  assert.strictEqual(r.expired, true);
  assert.strictEqual(r.missing, false);
  assert.strictEqual(r.preferred, "llama3.2");
  assert.strictEqual(r.expiredPreferred, "mistral");
  assert.strictEqual(r.missStreak, 0);
  assert.strictEqual(r.seeded, true);
});

check("probe respects custom maxMissStreak", () => {
  const keep = nextPreferredAfterProbe({
    preferred: "mistral",
    available: ["llama3.2"],
    missStreak: 0,
    maxMissStreak: 2
  });
  assert.strictEqual(keep.missing, true);
  assert.strictEqual(keep.missStreak, 1);
  assert.strictEqual(keep.expired, false);
  const expire = nextPreferredAfterProbe({
    preferred: "mistral",
    available: ["llama3.2"],
    missStreak: 1,
    maxMissStreak: 2
  });
  assert.strictEqual(expire.expired, true);
  assert.strictEqual(expire.preferred, "llama3.2");
});

check("describePreferredMissingState missing remaining", () => {
  const s = describePreferredMissingState({
    missing: true,
    missStreak: 2,
    maxMissStreak: 3,
    preferred: "mistral"
  });
  assert.strictEqual(s.kind, "missing");
  assert.strictEqual(s.remaining, 1);
  assert.strictEqual(s.missStreak, 2);
});

check("describePreferredMissingState expired", () => {
  const s = describePreferredMissingState({
    expired: true,
    expiredPreferred: "mistral",
    preferred: "llama3.2",
    maxMissStreak: 3
  });
  assert.strictEqual(s.kind, "expired");
  assert.strictEqual(s.expiredPreferred, "mistral");
  assert.strictEqual(s.preferred, "llama3.2");
});

check("describeLocalModelSelection is stable", () => {
  const line = describeLocalModelSelection({
    ollamaPreferred: "mistral",
    ollamaReady: true,
    ollamaModels: ["mistral"],
    ollamaCard: "llama3.2",
    lmPreferred: "local-model",
    lmReady: false,
    lmModels: [],
    lmCard: "local-model",
    activeProvider: "ollama"
  });
  assert.match(line, /ollama:mistral \(ready, source=preferred\)/);
  assert.match(line, /lmstudio:local-model \(offline/);
  assert.match(line, /activeProvider=ollama/);
});

check("describeLocalModelSelection surfaces preferred-missing", () => {
  const line = describeLocalModelSelection({
    ollamaPreferred: "mistral",
    ollamaReady: true,
    ollamaModels: ["llama3.2"],
    ollamaCard: "llama3.2",
    lmPreferred: "gone-lm",
    lmReady: true,
    lmModels: ["other"],
    lmCard: "other",
    activeProvider: "ollama"
  });
  assert.match(line, /ollama:mistral \(ready, source=preferred-missing\)/);
  assert.match(line, /lmstudio:gone-lm \(ready, source=preferred-missing\)/);
});

check("ORACLE.html wires preferred local model helpers", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "ORACLE.html"), "utf8");
  assert.match(html, /function\s+resolvePreferredModel\s*\(/);
  assert.match(html, /function\s+nextPreferredAfterCardSelect\s*\(/);
  assert.match(html, /function\s+nextPreferredAfterProbe\s*\(/);
  assert.match(html, /function\s+describePreferredMissingState\s*\(/);
  assert.match(html, /function\s+preferredMissingHintText\s*\(/);
  assert.match(html, /PREFERRED_MISSING_MAX_STREAK/);
  assert.match(html, /function\s+describeLocalModelSelection\s*\(/);
  assert.match(html, /MODELO LOCAL PREFERIDO/);
  assert.match(html, /function\s+displayModelLabel\s*\(/);
  assert.match(html, /function\s+runWorkspaceGitCommit\s*\(/);
  assert.match(html, /data-act="git-commit/);
  assert.match(html, /Cancelado · provider\/exec\/web\/mcp abortados/);
  assert.match(html, /agentAbortSticky/);
  assert.match(html, /function\s+displayAgentStatus\s*\(/);
  assert.match(html, /data-act="toggle-commit-amend"/);
  assert.match(html, /localPreferredMissing/);
  assert.match(html, /localPreferredMissingStreakHint/);
  assert.match(html, /localPreferredExpiredHint/);
  assert.match(html, /nextPreferredAfterProbe\s*\(/);
  assert.match(html, /ollamaPreferredMissing/);
  assert.match(html, /ollamaPreferredMissStreak/);
  assert.match(html, /lmPreferredMissStreak/);
});

if (failed) {
  console.error("local-model check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("local-model OK");
