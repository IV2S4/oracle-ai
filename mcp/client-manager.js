const crossSpawn = require("cross-spawn");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const {
  StdioClientTransport,
  getDefaultEnvironment
} = require("@modelcontextprotocol/sdk/client/stdio.js");
const { SSEClientTransport } = require("@modelcontextprotocol/sdk/client/sse.js");
const {
  withMcpTimeout,
  forceCloseMcpTransport,
  MCP_CONNECT_TIMEOUT_MS,
  MCP_LIST_TIMEOUT_MS,
  isMcpCanceledError,
  isMcpTimeoutError,
  supportsMcpProcessGroupKill,
  supportsMcpTreeKill,
  stdioSpawnOptionsForProcessGroup,
  markMcpChildProcessGroup,
  markMcpChildTreeKill
} = require("../lib/mcp-helpers.js");

/**
 * Patch SDK StdioClientTransport.start for Stop/timeout grandchild reaping:
 * - Unix/macOS: `detached: true` process-group leader → `process.kill(-pid)`
 * - Windows: mark for `taskkill /T` (+ `/F` on escalate) process-tree kill
 * Keeps SDK stdin/stdout/stderr wiring; does not unref the child.
 * @param {import("@modelcontextprotocol/sdk/client/stdio.js").StdioClientTransport} transport
 * @param {string} [platform]
 * @returns {*}
 */
function patchStdioTransportProcessGroup(transport, platform) {
  const plat = platform || process.platform;
  const usePg = supportsMcpProcessGroupKill(plat);
  const useTk = supportsMcpTreeKill(plat);
  if (!transport || (!usePg && !useTk)) return transport;
  if (transport.__oracleProcessGroupPatched) return transport;

  transport.start = function oracleDetachedStdioStart() {
    if (this._process) {
      throw new Error(
        "StdioClientTransport already started! If using Client class, note that connect() calls start() automatically."
      );
    }
    const server = this._serverParams || {};
    const self = this;
    return new Promise(function (resolve, reject) {
      const baseOpts = {
        env: Object.assign({}, getDefaultEnvironment(), server.env || {}),
        stdio: ["pipe", "pipe", server.stderr != null ? server.stderr : "inherit"],
        shell: false,
        windowsHide: plat === "win32",
        cwd: server.cwd
      };
      const spawnOpts = usePg ? stdioSpawnOptionsForProcessGroup(baseOpts, plat) : baseOpts;
      self._process = crossSpawn(server.command, server.args || [], spawnOpts);
      if (usePg) markMcpChildProcessGroup(self._process, plat);
      if (useTk) markMcpChildTreeKill(self._process, plat);

      self._process.on("error", function (error) {
        reject(error);
        if (typeof self.onerror === "function") self.onerror(error);
      });
      self._process.on("spawn", function () {
        resolve();
      });
      self._process.on("close", function () {
        self._process = undefined;
        if (typeof self.onclose === "function") self.onclose();
      });
      if (self._process.stdin) {
        self._process.stdin.on("error", function (error) {
          if (typeof self.onerror === "function") self.onerror(error);
        });
      }
      if (self._process.stdout) {
        self._process.stdout.on("data", function (chunk) {
          self._readBuffer.append(chunk);
          self.processReadBuffer();
        });
        self._process.stdout.on("error", function (error) {
          if (typeof self.onerror === "function") self.onerror(error);
        });
      }
      if (self._stderrStream && self._process.stderr) {
        self._process.stderr.pipe(self._stderrStream);
      }
    });
  };

  transport.__oracleProcessGroupPatched = true;
  return transport;
}

class McpClientManager {
  constructor() {
    this.clients = new Map();
    this.toolsCache = null;
    this.toolsCacheAt = 0;
    this.connecting = new Map();
    /** @type {Map<string, *>} in-flight transports (before clients.set) for Stop kill */
    this.pendingTransports = new Map();
  }

  async getClient(serverName, spec) {
    if (this.clients.has(serverName)) {
      const c = this.clients.get(serverName);
      if (c.client && c.transport) return c;
      this.clients.delete(serverName);
    }
    if (this.connecting.has(serverName)) return this.connecting.get(serverName);

    const p = this._connect(serverName, spec).finally(() => this.connecting.delete(serverName));
    this.connecting.set(serverName, p);
    return p;
  }

  async _connect(serverName, spec) {
    const env = Object.assign({}, process.env, spec.env || {});
    let transport;
    if (spec.url || spec.type === "sse" || spec.transport === "sse") {
      const url = new URL(String(spec.url || spec.endpoint));
      transport = new SSEClientTransport(url);
    } else {
      const command = String(spec.command || "");
      if (!command) throw new Error("MCP server sin command: " + serverName);
      const args = Array.isArray(spec.args) ? spec.args.map(String) : [];
      transport = new StdioClientTransport({ command, args, env, cwd: spec.cwd || undefined, stderr: "pipe" });
      // Unix/macOS: detached process group; Windows: taskkill /T tree — force-close kills grandchildren too.
      patchStdioTransportProcessGroup(transport);
    }
    // Track before connect so Stop can kill stdio child without awaiting connect timeout.
    this.pendingTransports.set(serverName, transport);
    try {
      const client = new Client({ name: "oracle", version: "2.2.1" }, { capabilities: {} });
      await withMcpTimeout(client.connect(transport), MCP_CONNECT_TIMEOUT_MS, "MCP connect timeout: " + serverName);
      const entry = { client, transport, spec, serverName };
      this.clients.set(serverName, entry);
      return entry;
    } finally {
      if (this.pendingTransports.get(serverName) === transport) {
        this.pendingTransports.delete(serverName);
      }
    }
  }

  /**
   * Immediately force-close a pending (in-flight connect) transport for a server.
   * @param {string} serverName
   */
  async _forceClosePending(serverName) {
    const name = String(serverName || "");
    if (!name || !this.pendingTransports.has(name)) return false;
    const transport = this.pendingTransports.get(name);
    this.pendingTransports.delete(name);
    try {
      await forceCloseMcpTransport(transport);
    } catch (_) {}
    return true;
  }

  /**
   * Best-effort disconnect that kills stdio children immediately.
   * Does **not** wait for an in-flight connect timeout (up to MCP_CONNECT_TIMEOUT_MS);
   * pending transports are force-closed first so Stop returns promptly.
   * @param {string} serverName
   */
  async _safeDisconnect(serverName) {
    const name = String(serverName || "");
    if (!name) return;

    // 1) Kill in-flight connect transport immediately (stdio SIGTERM → short grace → SIGKILL).
    await this._forceClosePending(name);

    // 2) Tear down any already-registered client/transport.
    try {
      await this.disconnect(name);
    } catch (_) {}

    // 3) If connect is still settling, wait briefly (not the full connect timeout), then clean again.
    if (this.connecting.has(name)) {
      try {
        await Promise.race([
          this.connecting.get(name).catch(function () {}),
          new Promise(function (resolve) {
            setTimeout(resolve, 150);
          })
        ]);
      } catch (_) {}
      await this._forceClosePending(name);
      try {
        await this.disconnect(name);
      } catch (_) {}
    }
  }

  /**
   * List builtin + external MCP tools.
   * Optional `runTimed(fn, ms)` races Stop/timeout per external server (connect + listTools).
   * Cancel aborts the whole listing; per-server timeout pushes an error stub and continues.
   * @param {*} servers
   * @param {Array} builtinTools
   * @param {{ fast?: boolean, force?: boolean, runTimed?: Function, timeoutMs?: number }} [opts]
   */
  async listAllTools(servers, builtinTools, opts) {
    opts = opts || {};
    const now = Date.now();
    if (!opts.force && this.toolsCache && now - this.toolsCacheAt < 15000) return this.toolsCache;
    const tools = (builtinTools || []).slice();
    const timeoutMs = opts.timeoutMs != null ? opts.timeoutMs : MCP_LIST_TIMEOUT_MS;
    for (const [name, spec] of Object.entries(servers || {})) {
      if (String(name).toLowerCase() === "oracle") continue;
      if (opts.fast) {
        tools.push({
          name: "server:" + name,
          description: "MCP server (" + name + ") — conectar bajo demanda",
          server: name,
          external: true
        });
        continue;
      }
      try {
        const listOne = async function () {
          const { client } = await this.getClient(name, spec);
          return client.listTools();
        }.bind(this);

        let listed;
        if (typeof opts.runTimed === "function") {
          listed = await opts.runTimed(listOne, timeoutMs);
        } else {
          const { client } = await this.getClient(name, spec);
          listed = await withMcpTimeout(client.listTools(), MCP_LIST_TIMEOUT_MS, "MCP listTools timeout: " + name);
        }
        for (const t of listed.tools || []) {
          tools.push({
            name: name + "/" + t.name,
            description: "[" + name + "] " + (t.description || t.name),
            server: name,
            externalName: t.name,
            inputSchema: t.inputSchema
          });
        }
      } catch (e) {
        if (isMcpCanceledError(e)) {
          await this._safeDisconnect(name);
          this.toolsCache = null;
          throw e;
        }
        if (isMcpTimeoutError(e)) {
          await this._safeDisconnect(name);
          tools.push({
            name: "server:" + name,
            description: "MCP server (" + name + ") — listTools timeout: " + String(e.message || e).slice(0, 120),
            server: name,
            error: true,
            timedOut: true,
            code: "TIMEOUT"
          });
          continue;
        }
        tools.push({
          name: "server:" + name,
          description: "MCP server (" + name + ") — error al conectar: " + String(e.message || e).slice(0, 120),
          server: name,
          error: true
        });
      }
    }
    this.toolsCache = tools;
    this.toolsCacheAt = now;
    return tools;
  }

  parseToolName(tool, servers) {
    const raw = String(tool || "").trim();
    if (!raw) return { kind: "unknown" };
    if (raw.indexOf("/") > 0) {
      const server = raw.split("/")[0];
      const externalName = raw.slice(server.length + 1);
      if (servers && servers[server]) return { kind: "external", server, externalName };
    }
    if (raw.indexOf(":") > 0) {
      const server = raw.split(":")[0];
      const externalName = raw.slice(server.length + 1);
      if (servers && servers[server]) return { kind: "external", server, externalName };
    }
    return { kind: "builtin", name: raw.replace(/^server:/, "") };
  }

  /**
   * Call an external MCP tool. Optional `runTimed(fn, ms)` races Stop/timeout
   * across **connect + callTool** (parity with listAllTools connect+list race).
   * On cancel/timeout, `_safeDisconnect` force-closes pending stdio transport + client.
   * @param {*} servers
   * @param {string} tool
   * @param {*} args
   * @param {{ runTimed?: Function, timeoutMs?: number }} [opts]
   */
  async callExternal(servers, tool, args, opts) {
    opts = opts || {};
    const parsed = this.parseToolName(tool, servers);
    if (parsed.kind !== "external") throw new Error("NOT_EXTERNAL_TOOL " + tool);
    const invoke = async function () {
      const { client } = await this.getClient(parsed.server, servers[parsed.server]);
      return client.callTool({ name: parsed.externalName, arguments: args || {} });
    }.bind(this);
    try {
      let result;
      if (typeof opts.runTimed === "function") {
        result = await opts.runTimed(invoke, opts.timeoutMs);
      } else {
        result = await invoke();
      }
      return { ok: true, server: parsed.server, tool: parsed.externalName, result };
    } catch (e) {
      if (isMcpCanceledError(e) || isMcpTimeoutError(e)) {
        await this._safeDisconnect(parsed.server);
      }
      throw e;
    }
  }

  async disconnect(serverName) {
    const name = String(serverName || "");
    if (!name || !this.clients.has(name)) return false;
    const entry = this.clients.get(name);
    this.clients.delete(name);
    this.toolsCache = null;
    try {
      await entry.client.close();
    } catch (_) {}
    try {
      await forceCloseMcpTransport(entry.transport);
    } catch (_) {}
    return true;
  }

  async disconnectAll() {
    const pendingNames = Array.from(this.pendingTransports.keys());
    for (const name of pendingNames) {
      try {
        await this._forceClosePending(name);
      } catch (_) {}
    }
    for (const [name, entry] of this.clients.entries()) {
      try {
        await entry.client.close();
      } catch (_) {}
      try {
        await forceCloseMcpTransport(entry.transport);
      } catch (_) {}
      this.clients.delete(name);
    }
    this.toolsCache = null;
  }
}

module.exports = { McpClientManager, patchStdioTransportProcessGroup };
