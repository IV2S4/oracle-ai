#!/usr/bin/env node
/**
 * Unit smoke tests for lib/mcp-helpers.js (no Electron / no MCP SDK).
 */
const assert = require("assert");
const {
  MCP_TOOL_TIMEOUT_MS,
  MCP_TOOL_TIMEOUT_MAX_MS,
  MCP_CONNECT_TIMEOUT_MS,
  MCP_LIST_TIMEOUT_MS,
  MCP_STDIO_KILL_GRACE_MS,
  clampMcpTimeoutMs,
  makeMcpTimeoutError,
  makeMcpCanceledError,
  isMcpTimeoutError,
  isMcpCanceledError,
  classifyMcpCallFailure,
  summarizeMcpCallFailure,
  summarizeMcpListToolsFailure,
  createCancellableTimedMcpCall,
  withMcpTimeout,
  getMcpTransportChild,
  mcpChildStillRunning,
  supportsMcpProcessGroupKill,
  mcpProcessGroupKillTarget,
  stdioSpawnOptionsForProcessGroup,
  markMcpChildProcessGroup,
  mcpChildUsesProcessGroup,
  killMcpChild,
  summarizeMcpTransportForceClose,
  waitForMcpChildExit,
  forceCloseMcpTransport
} = require("../lib/mcp-helpers.js");
const { createChatAbortRegistry } = require("../lib/provider-helpers.js");
const { EventEmitter } = require("events");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log("OK  " + name);
  } catch (e) {
    failed += 1;
    console.error("FAIL " + name + ": " + (e && e.message ? e.message : e));
  }
}
async function checkAsync(name, fn) {
  try {
    await fn();
    console.log("OK  " + name);
  } catch (e) {
    failed += 1;
    console.error("FAIL " + name + ": " + (e && e.message ? e.message : e));
  }
}

check("timeout constants", () => {
  assert.strictEqual(MCP_TOOL_TIMEOUT_MS, 60000);
  assert.strictEqual(MCP_TOOL_TIMEOUT_MAX_MS, 180000);
  assert.strictEqual(MCP_CONNECT_TIMEOUT_MS, 8000);
  assert.strictEqual(MCP_LIST_TIMEOUT_MS, 8000);
  assert.strictEqual(MCP_STDIO_KILL_GRACE_MS, 500);
});

check("clampMcpTimeoutMs clamps and falls back", () => {
  assert.strictEqual(clampMcpTimeoutMs(undefined), MCP_TOOL_TIMEOUT_MS);
  assert.strictEqual(clampMcpTimeoutMs(100), 500);
  assert.strictEqual(clampMcpTimeoutMs(999999), MCP_TOOL_TIMEOUT_MAX_MS);
  assert.strictEqual(clampMcpTimeoutMs(12000, 60000, 180000), 12000);
});

check("makeMcpCanceledError / Timeout codes", () => {
  const c = makeMcpCanceledError();
  assert.strictEqual(c.code, "CANCELED");
  assert.match(c.message, /mcp tool aborted/i);
  const t = makeMcpTimeoutError();
  assert.strictEqual(t.code, "TIMEOUT");
});

check("isMcpCanceledError / isMcpTimeoutError", () => {
  assert.strictEqual(isMcpCanceledError(makeMcpCanceledError()), true);
  assert.strictEqual(isMcpCanceledError({ name: "AbortError" }), true);
  assert.strictEqual(isMcpCanceledError(new Error("CANCELED: mcp tool aborted")), true);
  assert.strictEqual(isMcpCanceledError(new Error("CANCELED: mcp listTools aborted")), true);
  assert.strictEqual(isMcpTimeoutError(makeMcpTimeoutError()), true);
  assert.strictEqual(isMcpTimeoutError(new Error("MCP connect timeout: foo")), true);
  assert.strictEqual(isMcpCanceledError(new Error("other")), false);
});

check("classify + summarize MCP call failure", () => {
  const canceled = summarizeMcpCallFailure(makeMcpCanceledError(), { tool: "srv/t", server: "srv" });
  assert.strictEqual(canceled.ok, false);
  assert.strictEqual(canceled.code, "CANCELED");
  assert.strictEqual(canceled.canceled, true);
  assert.strictEqual(canceled.tool, "srv/t");
  assert.strictEqual(canceled.server, "srv");
  const timed = summarizeMcpCallFailure(makeMcpTimeoutError(), { tool: "x" });
  assert.strictEqual(timed.code, "TIMEOUT");
  assert.strictEqual(timed.timedOut, true);
  const other = classifyMcpCallFailure(new Error("boom"));
  assert.strictEqual(other.code, "MCP_CALL_FAILED");
});

check("summarizeMcpListToolsFailure shapes cancel/timeout", () => {
  const canceled = summarizeMcpListToolsFailure(makeMcpCanceledError("CANCELED: mcp listTools aborted"), {
    server: "srv"
  });
  assert.strictEqual(canceled.ok, false);
  assert.deepStrictEqual(canceled.tools, []);
  assert.strictEqual(canceled.code, "CANCELED");
  assert.strictEqual(canceled.canceled, true);
  assert.strictEqual(canceled.server, "srv");
  assert.match(canceled.error, /listTools/i);
  const timed = summarizeMcpListToolsFailure(makeMcpTimeoutError(), {});
  assert.strictEqual(timed.code, "TIMEOUT");
  assert.strictEqual(timed.timedOut, true);
  assert.deepStrictEqual(timed.tools, []);
});

(async () => {
  await checkAsync("withMcpTimeout resolves before deadline", async () => {
    const v = await withMcpTimeout(Promise.resolve(42), 200, "timeout");
    assert.strictEqual(v, 42);
  });

  await checkAsync("withMcpTimeout rejects on timeout", async () => {
    let caught = null;
    try {
      await withMcpTimeout(new Promise(() => {}), 40, "MCP connect timeout: test");
    } catch (e) {
      caught = e;
    }
    assert.ok(caught);
    assert.strictEqual(isMcpTimeoutError(caught), true);
  });

  await checkAsync("createCancellableTimedMcpCall completes", async () => {
    const reg = createChatAbortRegistry();
    const run = createCancellableTimedMcpCall({
      registry: reg,
      defaultTimeoutMs: 1000
    });
    const out = await run(async () => ({ ok: true, n: 7 }), 500);
    assert.deepStrictEqual(out, { ok: true, n: 7 });
    assert.strictEqual(reg.size(), 0);
  });

  await checkAsync("createCancellableTimedMcpCall maps abort to CANCELED", async () => {
    const reg = createChatAbortRegistry();
    const run = createCancellableTimedMcpCall({
      registry: reg,
      defaultTimeoutMs: 5000
    });
    let caught = null;
    const p = run(async () => new Promise(() => {}), 5000).catch((e) => {
      caught = e;
    });
    setTimeout(() => reg.cancelAll(), 20);
    await p;
    assert.ok(caught);
    assert.strictEqual(caught.code, "CANCELED");
    assert.strictEqual(isMcpCanceledError(caught), true);
    assert.strictEqual(reg.size(), 0);
  });

  await checkAsync("createCancellableTimedMcpCall maps timer to TIMEOUT", async () => {
    const reg = createChatAbortRegistry();
    const run = createCancellableTimedMcpCall({
      registry: reg,
      defaultTimeoutMs: 40,
      maxTimeoutMs: 200
    });
    let caught = null;
    try {
      await run(async () => new Promise(() => {}), 40);
    } catch (e) {
      caught = e;
    }
    assert.ok(caught);
    assert.strictEqual(caught.code, "TIMEOUT");
    assert.strictEqual(isMcpTimeoutError(caught), true);
    assert.strictEqual(reg.size(), 0);
  });

  await checkAsync("createCancellableTimedMcpCall custom cancelMessage for listTools", async () => {
    const reg = createChatAbortRegistry();
    const run = createCancellableTimedMcpCall({
      registry: reg,
      defaultTimeoutMs: 5000,
      cancelMessage: "CANCELED: mcp listTools aborted"
    });
    let caught = null;
    const p = run(async () => new Promise(() => {}), 5000).catch((e) => {
      caught = e;
    });
    setTimeout(() => reg.cancelAll(), 20);
    await p;
    assert.ok(caught);
    assert.strictEqual(caught.code, "CANCELED");
    assert.match(caught.message, /listTools/i);
    assert.strictEqual(isMcpCanceledError(caught), true);
    assert.strictEqual(reg.size(), 0);
  });

  check("isMcpCanceledError matches mcp connect aborted", () => {
    assert.strictEqual(isMcpCanceledError(new Error("CANCELED: mcp connect aborted")), true);
    assert.strictEqual(isMcpCanceledError(makeMcpCanceledError("CANCELED: mcp connect aborted")), true);
  });

  await checkAsync("createCancellableTimedMcpCall cancels during connect-then-call shape", async () => {
    const reg = createChatAbortRegistry();
    const run = createCancellableTimedMcpCall({
      registry: reg,
      defaultTimeoutMs: 5000,
      cancelMessage: "CANCELED: mcp tool aborted"
    });
    let connectStarted = false;
    let callStarted = false;
    let caught = null;
    const p = run(async () => {
      connectStarted = true;
      await new Promise(() => {}); // stuck connect
      callStarted = true;
      return { ok: true };
    }, 5000).catch((e) => {
      caught = e;
    });
    setTimeout(() => reg.cancelAll(), 20);
    await p;
    assert.ok(connectStarted);
    assert.strictEqual(callStarted, false);
    assert.ok(caught);
    assert.strictEqual(caught.code, "CANCELED");
    assert.match(caught.message, /mcp tool aborted/i);
    assert.strictEqual(reg.size(), 0);
  });

  check("getMcpTransportChild + mcpChildStillRunning", () => {
    assert.strictEqual(getMcpTransportChild(null), null);
    assert.strictEqual(getMcpTransportChild({}), null);
    const fakeChild = { pid: 42, kill: function () {} };
    assert.strictEqual(getMcpTransportChild({ _process: fakeChild }), fakeChild);
    assert.strictEqual(getMcpTransportChild({ process: fakeChild }), fakeChild);
    assert.strictEqual(mcpChildStillRunning(null), false);
    assert.strictEqual(mcpChildStillRunning({ exitCode: 0 }), false);
    assert.strictEqual(mcpChildStillRunning({ killed: true }), false);
    assert.strictEqual(mcpChildStillRunning({ pid: 1, kill: function () {} }), true);
  });

  check("summarizeMcpTransportForceClose shape", () => {
    const s = summarizeMcpTransportForceClose({
      closed: true,
      killed: true,
      pid: 99,
      method: "sigkill",
      signal: "SIGKILL",
      processGroup: true
    });
    assert.deepStrictEqual(s, {
      closed: true,
      killed: true,
      pid: 99,
      method: "sigkill",
      signal: "SIGKILL",
      processGroup: true
    });
    assert.strictEqual(summarizeMcpTransportForceClose({}).processGroup, false);
  });

  check("supportsMcpProcessGroupKill + spawn opts + kill targets", () => {
    assert.strictEqual(supportsMcpProcessGroupKill("linux"), true);
    assert.strictEqual(supportsMcpProcessGroupKill("darwin"), true);
    assert.strictEqual(supportsMcpProcessGroupKill("win32"), false);
    assert.strictEqual(mcpProcessGroupKillTarget(1234), -1234);
    assert.strictEqual(mcpProcessGroupKillTarget(0), null);
    assert.strictEqual(mcpProcessGroupKillTarget(-5), null);
    const opts = stdioSpawnOptionsForProcessGroup({ cwd: "/tmp", shell: false }, "linux");
    assert.strictEqual(opts.detached, true);
    assert.strictEqual(opts.cwd, "/tmp");
    assert.strictEqual(stdioSpawnOptionsForProcessGroup({}, "win32").detached, undefined);
    const child = { pid: 55 };
    markMcpChildProcessGroup(child, "linux");
    assert.strictEqual(child.__oracleProcessGroup, true);
    assert.strictEqual(mcpChildUsesProcessGroup(child, { platform: "linux" }), true);
    assert.strictEqual(mcpChildUsesProcessGroup(child, { platform: "win32" }), false);
  });

  check("killMcpChild uses negative PID for process-group leaders", () => {
    const targets = [];
    const child = markMcpChildProcessGroup(
      {
        pid: 4242,
        kill: function (sig) {
          targets.push(["child", sig]);
        }
      },
      "linux"
    );
    const out = killMcpChild(child, "SIGTERM", {
      platform: "linux",
      processKillFn: function (pid, sig) {
        targets.push([pid, sig]);
      }
    });
    assert.strictEqual(out.ok, true);
    assert.strictEqual(out.processGroup, true);
    assert.strictEqual(out.target, -4242);
    assert.deepStrictEqual(targets, [[-4242, "SIGTERM"]]);

    const fallback = [];
    const plain = {
      pid: 7,
      kill: function (sig) {
        fallback.push(sig);
      }
    };
    const out2 = killMcpChild(plain, "SIGKILL", {
      platform: "linux",
      processKillFn: function () {
        throw new Error("should not group-kill unmarked child");
      }
    });
    assert.strictEqual(out2.processGroup, false);
    assert.deepStrictEqual(fallback, ["SIGKILL"]);
  });

  await checkAsync("waitForMcpChildExit SIGTERM then exits without SIGKILL", async () => {
    const child = new EventEmitter();
    child.pid = 1001;
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    const signals = [];
    child.kill = function (sig) {
      signals.push(sig);
      if (sig === "SIGTERM") {
        child.signalCode = "SIGTERM";
        child.killed = true;
        setTimeout(() => child.emit("exit", null, "SIGTERM"), 5);
      }
    };
    // Pretend already SIGTERM'd; wait should see exit
    child.kill("SIGTERM");
    const out = await waitForMcpChildExit(child, 200);
    assert.strictEqual(out.killed, false);
    assert.ok(out.exited);
    assert.ok(!signals.includes("SIGKILL"));
  });

  await checkAsync("waitForMcpChildExit escalates to SIGKILL after grace", async () => {
    const child = new EventEmitter();
    child.pid = 1002;
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    const signals = [];
    child.kill = function (sig) {
      signals.push(sig);
    };
    const out = await waitForMcpChildExit(child, 30);
    assert.ok(signals.includes("SIGKILL"));
    assert.strictEqual(out.killed, true);
    assert.strictEqual(out.signal, "SIGKILL");
  });

  await checkAsync("waitForMcpChildExit SIGKILL uses process-group target", async () => {
    const child = new EventEmitter();
    child.pid = 333;
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    markMcpChildProcessGroup(child, "linux");
    const groupKills = [];
    child.kill = function () {
      throw new Error("child.kill should not be needed when processKill works");
    };
    const out = await waitForMcpChildExit(child, 20, {
      platform: "linux",
      processKillFn: function (pid, sig) {
        groupKills.push([pid, sig]);
        child.signalCode = sig;
        child.killed = true;
        setTimeout(() => child.emit("exit", null, sig), 0);
      }
    });
    assert.ok(groupKills.some((x) => x[0] === -333 && x[1] === "SIGKILL"));
    assert.strictEqual(out.killed, true);
    assert.strictEqual(out.processGroup, true);
  });

  await checkAsync("forceCloseMcpTransport SIGTERMs stdio child immediately", async () => {
    const child = new EventEmitter();
    child.pid = 77;
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    const signals = [];
    child.kill = function (sig) {
      signals.push(sig);
      if (sig === "SIGTERM") {
        child.signalCode = "SIGTERM";
        child.killed = true;
        setTimeout(() => {
          child.exitCode = null;
          child.emit("exit", null, "SIGTERM");
          child.emit("close");
        }, 5);
      }
    };
    let closed = false;
    const transport = {
      _process: child,
      pid: 77,
      close: async function () {
        closed = true;
      }
    };
    const out = await forceCloseMcpTransport(transport, { graceMs: 80 });
    assert.strictEqual(out.closed, true);
    assert.strictEqual(out.pid, 77);
    assert.ok(signals.includes("SIGTERM"));
    assert.ok(out.killed);
    assert.match(out.method, /sigterm|sigkill|close/i);
    assert.strictEqual(out.processGroup, false);
    assert.strictEqual(closed, true);
  });

  await checkAsync("forceCloseMcpTransport process-group SIGTERM on marked child", async () => {
    const child = new EventEmitter();
    child.pid = 88;
    child.exitCode = null;
    child.signalCode = null;
    child.killed = false;
    markMcpChildProcessGroup(child, "linux");
    const groupKills = [];
    child.kill = function () {
      throw new Error("expected process-group kill");
    };
    const transport = {
      _process: child,
      pid: 88,
      close: async function () {}
    };
    const out = await forceCloseMcpTransport(transport, {
      graceMs: 40,
      platform: "linux",
      processKillFn: function (pid, sig) {
        groupKills.push([pid, sig]);
        if (sig === "SIGTERM") {
          child.signalCode = "SIGTERM";
          child.killed = true;
          setTimeout(() => {
            child.emit("exit", null, "SIGTERM");
            child.emit("close");
          }, 5);
        }
      }
    });
    assert.ok(groupKills.some((x) => x[0] === -88 && x[1] === "SIGTERM"));
    assert.strictEqual(out.processGroup, true);
    assert.match(out.method, /sigterm-pg|sigkill-pg/i);
    assert.ok(out.killed);
  });

  await checkAsync("forceCloseMcpTransport closes SSE-like transport without child", async () => {
    let closed = false;
    const transport = {
      close: async function () {
        closed = true;
      }
    };
    const out = await forceCloseMcpTransport(transport, { graceMs: 40 });
    assert.strictEqual(out.closed, true);
    assert.strictEqual(out.killed, false);
    assert.strictEqual(out.method, "close");
    assert.strictEqual(out.processGroup, false);
    assert.strictEqual(closed, true);
  });

  await checkAsync("real detached process-group kill reaps sleep child (unix)", async () => {
    if (!supportsMcpProcessGroupKill(process.platform)) return;
    const { spawn } = require("child_process");
    const child = spawn("sleep", ["30"], {
      detached: true,
      stdio: "ignore"
    });
    markMcpChildProcessGroup(child, process.platform);
    assert.ok(child.pid > 0);
    const transport = { _process: child, pid: child.pid };
    const out = await forceCloseMcpTransport(transport, { graceMs: 200, platform: process.platform });
    assert.strictEqual(out.processGroup, true);
    assert.ok(out.killed);
    // Give the kernel a moment; then ESRCH means gone.
    await new Promise((r) => setTimeout(r, 50));
    let alive = true;
    try {
      process.kill(child.pid, 0);
    } catch (e) {
      alive = false;
      assert.ok(e && (e.code === "ESRCH" || /ESRCH/i.test(String(e))));
    }
    if (alive) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch (_) {}
      assert.fail("detached sleep child still alive after process-group force-close");
    }
  });

  if (failed) {
    console.error("mcp-helpers check FAILED (" + failed + ")");
    process.exit(1);
  }
  console.log("mcp-helpers OK");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
