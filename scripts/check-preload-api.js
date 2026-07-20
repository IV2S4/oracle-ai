/**
 * Smoke test: assert oracleLocal API surface in preload.js and agent action wiring in ORACLE.html.
 * Does not launch Electron.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
const html = fs.readFileSync(path.join(root, "ORACLE.html"), "utf8");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");

const requiredApis = [
  "chooseWorkspace",
  "gitStatus",
  "gitDiff",
  "gitCommit",
  "gitLog",
  "gitBranch",
  "gitPull",
  "runCommand",
  "runBuild",
  "desktopAction",
  "captureScreenshot",
  "webSearch",
  "mcpCallTool",
  "ollamaStatus",
  "lmStudioStatus",
  "appVersion"
];

const requiredIpc = [
  "git:status",
  "git:diff",
  "git:commit",
  "git:log",
  "git:branch",
  "git:pull"
];

const requiredAgentActions = [
  "gitStatus",
  "gitDiff",
  "gitCommit",
  "gitLog",
  "gitBranch",
  "gitPull"
];

let failed = 0;

function ok(cond, msg) {
  if (cond) console.log("OK  " + msg);
  else {
    console.error("FAIL " + msg);
    failed++;
  }
}

for (const name of requiredApis) {
  const re = new RegExp("\\b" + name + "\\s*:");
  ok(re.test(preload), "preload exposes " + name);
}

for (const ch of requiredIpc) {
  ok(main.includes('ipcMain.handle("' + ch + '"'), "main handles " + ch);
}

const knownRe = html.match(/function isKnownAgentAction[\s\S]*?return \/\^\(([^)]+)\)/);
const knownSrc = knownRe ? knownRe[1] : "";
ok(!!knownSrc, "isKnownAgentAction action list parsed");
for (const action of requiredAgentActions) {
  ok(new RegExp("\\b" + action + "\\b").test(knownSrc), "isKnownAgentAction includes " + action);
  ok(html.includes('ty === "' + action + '"'), "executeOracleActions handles " + action);
}

ok(/function agentActionTimeoutMs\s*\(/.test(html), "agentActionTimeoutMs helper present");
ok(/withTimeout\(\(async function\s*\(\)\s*\{/.test(html), "executeOracleActions wraps actions with timeout");

if (failed) {
  console.error("\n" + failed + " check(s) failed");
  process.exit(1);
}
console.log("\nPreload/API smoke OK (" + requiredApis.length + " APIs)");
