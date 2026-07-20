const fs = require("fs");
const cp = require("child_process");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "ORACLE.html"), "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) {
  console.error("No script block found");
  process.exit(1);
}
const tmp = path.join(__dirname, ".oracle-check-tmp.js");
fs.writeFileSync(tmp, m[1]);
try {
  cp.execFileSync("node", ["--check", tmp], { stdio: "inherit" });
  console.log("JS OK");
} finally {
  try { fs.unlinkSync(tmp); } catch (e) {}
}
