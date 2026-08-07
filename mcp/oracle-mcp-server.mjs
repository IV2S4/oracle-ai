#!/usr/bin/env node
/**
 * ORACLE MCP Server — expone ORACLE a Cursor, Claude, ChatGPT, Codex, Gemini, etc.
 * Conecta al bridge HTTP de la app ORACLE en ejecución (127.0.0.1:17831).
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from "@modelcontextprotocol/sdk/types.js";

const BRIDGE = String(process.env.ORACLE_BRIDGE_URL || "http://127.0.0.1:17831").replace(/\/$/, "");
const TOKEN = String(process.env.ORACLE_BRIDGE_TOKEN || "");

async function bridge(path, body) {
  const res = await fetch(BRIDGE + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(TOKEN ? { "x-oracle-token": TOKEN } : {})
    },
    body: JSON.stringify(body || {})
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || data.message || ("HTTP " + res.status));
  }
  return data.result != null ? data.result : data;
}

const TOOLS = [
  { name: "oracle_health", description: "Comprueba si ORACLE esta en ejecucion y el estado del bridge", inputSchema: { type: "object", properties: {} } },
  { name: "oracle_read_file", description: "Lee un archivo del workspace de ORACLE", inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] } },
  { name: "oracle_write_file", description: "Escribe un archivo en el workspace de ORACLE", inputSchema: { type: "object", properties: { path: { type: "string" }, text: { type: "string" } }, required: ["path", "text"] } },
  { name: "oracle_run_command", description: "Ejecuta un comando en el workspace de ORACLE", inputSchema: { type: "object", properties: { command: { type: "string" }, cwd: { type: "string" } }, required: ["command"] } },
  { name: "oracle_grep", description: "Busca patron regex en el codigo del workspace", inputSchema: { type: "object", properties: { pattern: { type: "string" } }, required: ["pattern"] } },
  { name: "oracle_detect_project", description: "Detecta tipo de proyecto (node/python/rust/go) y comandos build/test", inputSchema: { type: "object", properties: { cwd: { type: "string" } } } },
  { name: "oracle_build", description: "Ejecuta build/install/test en el proyecto", inputSchema: { type: "object", properties: { kind: { type: "string" }, cwd: { type: "string" }, command: { type: "string" } } } },
  { name: "oracle_git_status", description: "Estado git del workspace (counts, ahead/behind, amendSafety summary)", inputSchema: { type: "object", properties: {} } },
  { name: "oracle_git_log", description: "Historial git del workspace", inputSchema: { type: "object", properties: { limit: { type: "number" }, path: { type: "string" } } } },
  { name: "oracle_git_branch", description: "Rama actual y lista de ramas", inputSchema: { type: "object", properties: {} } },
  { name: "oracle_git_pull", description: "git pull --ff-only (Full Access; sin push; errores tipados NON_FF/CONFLICT/DIRTY…)", inputSchema: { type: "object", properties: { remote: { type: "string" }, branch: { type: "string" } } } },
  { name: "oracle_git_fetch", description: "git fetch --prune (Full Access; sin merge ni push)", inputSchema: { type: "object", properties: { remote: { type: "string" }, branch: { type: "string" }, all: { type: "boolean" } } } },
  { name: "oracle_git_commit", description: "Commit git (Full Access). stagedOnly=true omite add -A; paths opcional; amend=true → --amend (sin push); noEdit con amend permite message vacio; AMEND_PUBLISHED si HEAD ya esta en upstream — forceAmend solo con OK del usuario.", inputSchema: { type: "object", properties: { message: { type: "string" }, stagedOnly: { type: "boolean" }, addAll: { type: "boolean" }, path: { type: "string" }, paths: { type: "array", items: { type: "string" } }, amend: { type: "boolean" }, noEdit: { type: "boolean" }, forceAmend: { type: "boolean" } }, required: ["message"] } },
  { name: "oracle_git_stash", description: "git stash list/show/push/pop/apply/drop/branch/rename. Mutaciones Full Access. restoreIndex=--index en pop/apply; branch=stash branch; rename=store+drop mensaje. Util ante DIRTY_WORKTREE (sin push remoto).", inputSchema: { type: "object", properties: { action: { type: "string", description: "list|show|push|pop|apply|drop|branch|rename" }, message: { type: "string" }, includeUntracked: { type: "boolean" }, keepIndex: { type: "boolean" }, stagedOnly: { type: "boolean" }, restoreIndex: { type: "boolean" }, branch: { type: "string" }, ref: { type: ["string", "number"] } } } },
  { name: "oracle_cancel_exec", description: "Cancelar comandos locales en curso", inputSchema: { type: "object", properties: {} } },
  { name: "oracle_web_search", description: "Busqueda web via ORACLE", inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "oracle_list_mcp_servers", description: "Lista servidores MCP configurados en ORACLE/Cursor", inputSchema: { type: "object", properties: {} } },
  { name: "oracle_call_mcp", description: "Llama una herramienta MCP externa via ORACLE (formato servidor/herramienta)", inputSchema: { type: "object", properties: { tool: { type: "string" }, arguments: { type: "object" } }, required: ["tool"] } }
];

const server = new Server({ name: "oracle", version: "2.2.0" }, { capabilities: { tools: {} } });

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const name = req.params.name;
  const args = req.params.arguments || {};
  try {
    let result;
    if (name === "oracle_health") {
      const h = await fetch(BRIDGE + "/health", { headers: TOKEN ? { "x-oracle-token": TOKEN } : {} });
      result = await h.json();
    } else if (name === "oracle_read_file") result = await bridge("/tool/read_file", { path: args.path });
    else if (name === "oracle_write_file") result = await bridge("/tool/write_file", { path: args.path, text: args.text });
    else if (name === "oracle_run_command") result = await bridge("/tool/run_command", { command: args.command, cwd: args.cwd });
    else if (name === "oracle_grep") result = await bridge("/tool/grep", { pattern: args.pattern });
    else if (name === "oracle_detect_project") result = await bridge("/tool/detect_project", { cwd: args.cwd });
    else if (name === "oracle_build") result = await bridge("/tool/build", { kind: args.kind, cwd: args.cwd, command: args.command });
    else if (name === "oracle_git_status") result = await bridge("/tool/git_status", {});
    else if (name === "oracle_git_log") result = await bridge("/tool/git_log", { limit: args.limit, path: args.path });
    else if (name === "oracle_git_branch") result = await bridge("/tool/git_branch", {});
    else if (name === "oracle_git_pull") result = await bridge("/tool/git_pull", { remote: args.remote, branch: args.branch });
    else if (name === "oracle_git_fetch") result = await bridge("/tool/git_fetch", { remote: args.remote, branch: args.branch, all: args.all });
    else if (name === "oracle_git_commit") result = await bridge("/tool/git_commit", { message: args.message, stagedOnly: args.stagedOnly, addAll: args.addAll, path: args.path, paths: args.paths, amend: args.amend, noEdit: args.noEdit, forceAmend: args.forceAmend === true || args.force === true });
    else if (name === "oracle_git_stash") result = await bridge("/tool/git_stash", { action: args.action || args.op, message: args.message, includeUntracked: args.includeUntracked, keepIndex: args.keepIndex, stagedOnly: args.stagedOnly, staged: args.staged, restoreIndex: args.restoreIndex === true || args.withIndex === true || args.indexRestore === true, branch: args.branch || args.name || args.branchName, ref: args.ref != null ? args.ref : args.stash });
    else if (name === "oracle_cancel_exec") result = await bridge("/tool/cancel_exec", {});
    else if (name === "oracle_web_search") result = await bridge("/tool/web_search", { query: args.query });
    else if (name === "oracle_list_mcp_servers") result = await bridge("/tool/list_mcp_servers", {});
    else if (name === "oracle_call_mcp") result = await bridge("/tool/call_mcp", { tool: args.tool, arguments: args.arguments || {} });
    else throw new Error("Unknown tool: " + name);
    const text = typeof result === "string" ? result : JSON.stringify(result, null, 2);
    return { content: [{ type: "text", text }] };
  } catch (e) {
    return { content: [{ type: "text", text: "ORACLE MCP error: " + String(e.message || e) }], isError: true };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
