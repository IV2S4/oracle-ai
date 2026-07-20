const { contextBridge, ipcRenderer, webUtils } = require("electron");
var PKG = {}; try { PKG = require("./package.json"); } catch (e) {}

function pathsFromFiles(files) {
  return Array.from(files || []).map((file) => {
    try { return webUtils.getPathForFile(file); } catch (_) { return file && file.path ? file.path : ""; }
  }).filter(Boolean);
}

function ghOpts(opts) {
  opts = opts || {};
  if (opts.token == null && opts.__token) opts.token = opts.__token;
  return opts;
}

contextBridge.exposeInMainWorld("oracleLocal", {
  chooseWorkspace: () => ipcRenderer.invoke("workspace:choose"),
  getWorkspace: () => ipcRenderer.invoke("workspace:get"),
  migrateLegacy: () => ipcRenderer.invoke("legacy:migrate"),
  setFullAccess: (enabled) => ipcRenderer.invoke("workspace:fullAccess", !!enabled),
  useHome: () => ipcRenderer.invoke("workspace:home"),
  listFiles: (opts) => ipcRenderer.invoke("workspace:list", opts || {}),
  searchFiles: (opts) => ipcRenderer.invoke("workspace:search", opts || {}),
  readFile: (path) => ipcRenderer.invoke("workspace:read", path),
  writeFile: (opts) => ipcRenderer.invoke("workspace:write", opts || {}),
  makeDir: (path) => ipcRenderer.invoke("workspace:mkdir", path),
  deletePath: (path) => ipcRenderer.invoke("workspace:delete", path),
  runCommand: (opts) => ipcRenderer.invoke("workspace:exec", opts || {}),
  cancelExec: () => ipcRenderer.invoke("workspace:cancelExec"),
  grepCode: (opts) => ipcRenderer.invoke("workspace:grep", opts || {}),
  patchFile: (opts) => ipcRenderer.invoke("workspace:patch", opts || {}),
  detectProject: (opts) => ipcRenderer.invoke("workspace:detectProject", opts || {}),
  runBuild: (opts) => ipcRenderer.invoke("workspace:build", opts || {}),
  parseErrors: (opts) => ipcRenderer.invoke("workspace:parseErrors", opts || {}),
  gitStatus: () => ipcRenderer.invoke("git:status"),
  gitDiff: (opts) => ipcRenderer.invoke("git:diff", opts || {}),
  gitCommit: (opts) => ipcRenderer.invoke("git:commit", opts || {}),
  gitLog: (opts) => ipcRenderer.invoke("git:log", opts || {}),
  gitBranch: () => ipcRenderer.invoke("git:branch"),
  gitPull: (opts) => ipcRenderer.invoke("git:pull", opts || {}),
  desktopAction: (opts) => ipcRenderer.invoke("desktop:action", opts || {}),
  captureScreenshot: () => ipcRenderer.invoke("desktop:screenshot"),
  importPaths: (paths) => ipcRenderer.invoke("workspace:importPaths", paths || []),
  importFiles: (files) => ipcRenderer.invoke("workspace:importPaths", pathsFromFiles(files)),
  webSearch: (query) => ipcRenderer.invoke("web:search", query),
  webFetch: (url) => ipcRenderer.invoke("web:fetch", url),
  webFetchPlain: (url) => ipcRenderer.invoke("web:fetchPlain", url),
  fetchBinary: (url) => ipcRenderer.invoke("media:fetchBinary", url),
  saveToDownloads: (opts) => ipcRenderer.invoke("media:saveToDownloads", opts || {}),
  githubSearch: (opts) => ipcRenderer.invoke("github:search", ghOpts(opts)),
  githubListIssues: (opts) => ipcRenderer.invoke("github:listIssues", ghOpts(opts)),
  githubListPRs: (opts) => ipcRenderer.invoke("github:listPRs", ghOpts(opts)),
  githubCreateIssue: (opts) => ipcRenderer.invoke("github:createIssue", ghOpts(opts)),
  githubGetRepo: (opts) => ipcRenderer.invoke("github:getRepo", ghOpts(opts)),
  githubListRepos: (opts) => ipcRenderer.invoke("github:listRepos", ghOpts(opts)),
  npmSearch: (query) => ipcRenderer.invoke("npm:search", query),
  googleAuth: (opts) => ipcRenderer.invoke("google:auth", opts || {}),
  googleStatus: () => ipcRenderer.invoke("google:status"),
  googleDisconnect: () => ipcRenderer.invoke("google:disconnect"),
  gmailList: (opts) => ipcRenderer.invoke("gmail:list", opts || {}),
  gmailSend: (opts) => ipcRenderer.invoke("gmail:send", opts || {}),
  calendarList: (opts) => ipcRenderer.invoke("calendar:list", opts || {}),
  calendarCreate: (opts) => ipcRenderer.invoke("calendar:create", opts || {}),
  ollamaStatus: (opts) => ipcRenderer.invoke("local:ollamaStatus", opts || {}),
  ollamaChat: (opts) => ipcRenderer.invoke("local:ollamaChat", opts || {}),
  lmStudioStatus: (opts) => ipcRenderer.invoke("local:lmStudioStatus", opts || {}),
  lmStudioChat: (opts) => ipcRenderer.invoke("local:lmStudioChat", opts || {}),
  groqChat: (opts) => ipcRenderer.invoke("local:groqChat", opts || {}),
  pollinationsChat: (opts) => ipcRenderer.invoke("local:pollinationsChat", opts || {}),
  openRouterChat: (opts) => ipcRenderer.invoke("local:openRouterChat", opts || {}),
  mcpListServers: () => ipcRenderer.invoke("mcp:listServers"),
  mcpListTools: (opts) => ipcRenderer.invoke("mcp:listTools", opts || {}),
  mcpCallTool: (opts) => ipcRenderer.invoke("mcp:callTool", opts || {}),
  mcpGetBridgeInfo: () => ipcRenderer.invoke("mcp:getBridgeInfo"),
  mcpInstallConfigs: () => ipcRenderer.invoke("mcp:installConfigs"),
  setLanAccess: (enabled) => ipcRenderer.invoke("mcp:setLanAccess", !!enabled),
  completeDispatchJob: (opts) => ipcRenderer.invoke("dispatch:updateJob", opts || {}),
  updateDispatchJob: (opts) => ipcRenderer.invoke("dispatch:updateJob", opts || {}),
  startAutomationTick: () => ipcRenderer.invoke("automations:tickStart"),
  syncAutomations: (list) => ipcRenderer.invoke("automations:sync", { automations: list || [] }),
  listAutomations: () => ipcRenderer.invoke("automations:list"),
  openPreview: (opts) => ipcRenderer.invoke("workspace:openPreview", opts || {}),
  httpRequest: (opts) => ipcRenderer.invoke("workspace:httpRequest", opts || {}),
  downloadFile: (opts) => ipcRenderer.invoke("workspace:downloadFile", opts || {}),
  unzip: (opts) => ipcRenderer.invoke("workspace:unzip", opts || {}),
  clipboardRead: () => ipcRenderer.invoke("desktop:clipboardRead"),
  clipboardWrite: (opts) => ipcRenderer.invoke("desktop:clipboardWrite", typeof opts === "string" ? { text: opts } : (opts || {})),
  envInfo: () => ipcRenderer.invoke("system:envInfo"),
  onDispatch: (cb) => { if (typeof cb === "function") ipcRenderer.on("oracle:dispatch", (_e, payload) => { try { cb(payload); } catch (_) {} }); },
  onAutomation: (cb) => { if (typeof cb === "function") { ipcRenderer.on("oracle:automation", (_e, payload) => { try { cb(payload); } catch (_) {} }); ipcRenderer.on("oracle:automation-tick", (_e, payload) => { try { cb(payload); } catch (_) {} }); } },
  cloudSyncPush: (opts) => ipcRenderer.invoke("cloud:syncPush", opts || {}),
  cloudSyncPull: (opts) => ipcRenderer.invoke("cloud:syncPull", opts || {}),
  appVersion: (PKG && PKG.version) || ""
});
