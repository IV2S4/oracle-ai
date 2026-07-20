#!/usr/bin/env node
/**
 * Smoke test: assert preload oracleLocal surface + matching main.js IPC handlers.
 * Does not launch Electron.
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const preload = fs.readFileSync(path.join(root, "preload.js"), "utf8");
const main = fs.readFileSync(path.join(root, "main.js"), "utf8");

const requiredApis = [
  ["chooseWorkspace", "workspace:choose"],
  ["runCommand", "workspace:exec"],
  ["cancelExec", "workspace:cancelExec"],
  ["runBuild", "workspace:build"],
  ["gitStatus", "git:status"],
  ["gitDiff", "git:diff"],
  ["gitCommit", "git:commit"],
  ["gitLog", "git:log"],
  ["gitBranch", "git:branch"],
  ["gitPull", "git:pull"],
  ["captureScreenshot", "desktop:screenshot"],
  ["desktopAction", "desktop:action"],
  ["mcpListTools", "mcp:listTools"],
  ["ollamaStatus", "local:ollamaStatus"],
  ["envInfo", "system:envInfo"]
];

let failed = 0;
for (const [api, channel] of requiredApis) {
  const apiRe = new RegExp("\\b" + api + "\\s*:");
  if (!apiRe.test(preload)) {
    console.error("MISSING preload API:", api);
    failed += 1;
  }
  const chRe = new RegExp("ipcMain\\.handle\\(\\s*[\"']" + channel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\"']");
  if (!chRe.test(main)) {
    console.error("MISSING main handler:", channel);
    failed += 1;
  }
}

if (!/trackedExec\s*\(/.test(main) || !/cancelAllTrackedExecs\s*\(/.test(main)) {
  console.error("MISSING tracked exec / cancel helpers in main.js");
  failed += 1;
}

if (!/summarizeExecError\s*\(/.test(main)) {
  console.error("MISSING summarizeExecError helper in main.js");
  failed += 1;
}

if (failed) {
  console.error("preload API check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("preload API OK (" + requiredApis.length + " surfaces)");
