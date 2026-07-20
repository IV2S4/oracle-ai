const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const { SSEClientTransport } = require("@modelcontextprotocol/sdk/client/sse.js");

function withTimeout(promise, ms, label) {
  return new Promise(function (resolve, reject) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      reject(new Error(label || "timeout"));
    }, ms);
    Promise.resolve(promise).then(function (v) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    }, function (e) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(e);
    });
  });
}

class McpClientManager {
  constructor() {
    this.clients = new Map();
    this.toolsCache = null;
    this.toolsCacheAt = 0;
    this.connecting = new Map();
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
    }
    const client = new Client({ name: "oracle", version: "2.2.1" }, { capabilities: {} });
    await withTimeout(client.connect(transport), 8000, "MCP connect timeout: " + serverName);
    const entry = { client, transport, spec, serverName };
    this.clients.set(serverName, entry);
    return entry;
  }

  async listAllTools(servers, builtinTools, opts) {
    opts = opts || {};
    const now = Date.now();
    if (!opts.force && this.toolsCache && now - this.toolsCacheAt < 15000) return this.toolsCache;
    const tools = (builtinTools || []).slice();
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
        const { client } = await this.getClient(name, spec);
        const listed = await withTimeout(client.listTools(), 8000, "MCP listTools timeout: " + name);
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

  async callExternal(servers, tool, args) {
    const parsed = this.parseToolName(tool, servers);
    if (parsed.kind !== "external") throw new Error("NOT_EXTERNAL_TOOL " + tool);
    const { client } = await this.getClient(parsed.server, servers[parsed.server]);
    const result = await client.callTool({ name: parsed.externalName, arguments: args || {} });
    return { ok: true, server: parsed.server, tool: parsed.externalName, result };
  }

  async disconnectAll() {
    for (const [name, entry] of this.clients.entries()) {
      try { await entry.client.close(); } catch (_) {}
      try { await entry.transport.close(); } catch (_) {}
      this.clients.delete(name);
    }
    this.toolsCache = null;
  }
}

module.exports = { McpClientManager };
