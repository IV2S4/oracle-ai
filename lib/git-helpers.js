/**
 * Pure git helper utilities (no Electron). Used by main process + smoke tests.
 */

function sanitizeGitRef(name) {
  const s = String(name || "").trim();
  if (!s || s.includes("..") || !/^[A-Za-z0-9._\-\/]+$/.test(s)) {
    const err = new Error("BAD_GIT_REF");
    err.code = "BAD_GIT_REF";
    throw err;
  }
  return s;
}

function combinedGitText(r) {
  return String((r && r.stderr) || "") + "\n" + String((r && r.stdout) || "");
}

/**
 * Classify a failed git pull/fetch into a stable error code + actionable hint.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {"pull"|"fetch"} op
 */
function classifyGitSyncFailure(r, op) {
  const operation = op === "fetch" ? "fetch" : "pull";
  if (!r) {
    return {
      error: "UNKNOWN",
      hint: "Fallo git " + operation + " sin detalle. Revisa conectividad y el remoto."
    };
  }
  if (r.canceled) {
    return {
      error: "CANCELED",
      hint: "git " + operation + " cancelado por el usuario (Stop)."
    };
  }
  if (r.timedOut) {
    return {
      error: "TIMEOUT",
      hint: "git " + operation + " agoto el tiempo. Revisa red/VPN o vuelve a intentar."
    };
  }

  const text = combinedGitText(r);
  const low = text.toLowerCase();

  if (/not a git repository/i.test(text)) {
    return {
      error: "NOT_GIT_REPO",
      hint: "El workspace no es un repositorio git."
    };
  }
  if (/couldn't find remote ref|does not exist|unknown revision|invalid refspec/i.test(text)) {
    return {
      error: "BAD_REF",
      hint: "Remote/rama no encontrada. Verifica con gitBranch o cambia remote/branch."
    };
  }
  if (/no tracking information|no upstream branch|there is no tracking information/i.test(low)) {
    return {
      error: "NO_UPSTREAM",
      hint: "La rama local no tiene upstream. Indica remote/branch o configura upstream manualmente."
    };
  }
  if (/cannot fast-forward|not possible to fast-forward|rejecting non-fast-forward|needs merge/i.test(low)) {
    return {
      error: "NON_FF",
      hint: "Historias divergieron: pull es solo --ff-only (sin merge/rebase automatico ni push). Usa gitFetch para inspeccionar remotos, luego resuelve a mano o pide al usuario merge/rebase."
    };
  }
  if (/conflict|merge conflict|automatic merge failed|fixix/i.test(low)) {
    return {
      error: "CONFLICT",
      hint: "Conflicto de merge/rebase. Resuelve archivos en conflicto manualmente; ORACLE no fuerza push."
    };
  }
  if (/your local changes|would be overwritten|please commit your changes or stash|unmerged paths|you have unstaged changes/i.test(low)) {
    return {
      error: "DIRTY_WORKTREE",
      hint: "Cambios locales impiden actualizar. Usa gitStash (push) o commit, luego gitPull; pop/apply despues si hace falta."
    };
  }
  if (/authentication failed|permission denied|could not read username|access denied|fatal: could not read from remote repository|http (401|403)/i.test(low)) {
    return {
      error: "AUTH",
      hint: "Auth del remoto fallo. Revisa credenciales/SSH/token del sistema (ORACLE no guarda secrets de git)."
    };
  }
  if (/could not resolve host|failed to connect|network is unreachable|connection timed out|unable to access|ssl|tls|temporary failure in name resolution/i.test(low)) {
    return {
      error: "NETWORK",
      hint: "No se pudo contactar el remoto. Revisa red, proxy/VPN y la URL del remote."
    };
  }
  if (Number(r.code) !== 0) {
    return {
      error: operation === "fetch" ? "FETCH_FAILED" : "PULL_FAILED",
      hint: "git " + operation + " fallo. Revisa stderr; prueba gitFetch y gitStatus antes de reintentar."
    };
  }
  return null;
}

/**
 * Normalize pull/fetch exec result for IPC / agent / MCP.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {"pull"|"fetch"} op
 */
function summarizeGitSyncResult(r, op) {
  const operation = op === "fetch" ? "fetch" : "pull";
  const result = r || { code: 1, stdout: "", stderr: "", timedOut: false, canceled: false };
  const ok = Number(result.code) === 0 && !result.timedOut && !result.canceled;
  const base = {
    ok,
    code: typeof result.code === "number" ? result.code : (ok ? 0 : 1),
    stdout: String(result.stdout || ""),
    stderr: String(result.stderr || ""),
    timedOut: !!result.timedOut,
    canceled: !!result.canceled,
    op: operation
  };
  if (ok) {
    return Object.assign(base, {
      error: null,
      hint: operation === "fetch"
        ? "Fetch OK (sin merge). Usa gitBranch/gitLog para inspeccionar; gitPull --ff-only para integrar."
        : "Pull --ff-only OK."
    });
  }
  const cls = classifyGitSyncFailure(result, operation) || {
    error: operation === "fetch" ? "FETCH_FAILED" : "PULL_FAILED",
    hint: "git " + operation + " fallo."
  };
  return Object.assign(base, cls);
}

/**
 * Parse one `git status --porcelain` line into xy + path.
 * @param {string} line
 * @returns {{xy:string,status:string,path:string}|null}
 */
function parsePorcelainLine(line) {
  const raw = String(line || "");
  if (!raw || raw.startsWith("##")) return null;
  if (raw.length < 3) return null;
  const xy = raw.slice(0, 2);
  let pathPart = raw.slice(3);
  // renames: "R  old -> new"
  if (pathPart.includes(" -> ")) {
    pathPart = pathPart.split(" -> ").pop() || pathPart;
  }
  const filePath = String(pathPart || "").trim().replace(/^"|"$/g, "");
  if (!filePath && xy.trim() === "") return null;
  return {
    xy,
    status: xy.trim(),
    path: filePath
  };
}

/**
 * Count staged / unstaged / untracked from porcelain file entries.
 * A file may increment both staged and unstaged (e.g. MM).
 * @param {Array<{xy?:string,status?:string,path?:string}>} files
 */
function summarizePorcelainFiles(files) {
  let staged = 0;
  let unstaged = 0;
  let untracked = 0;
  const list = Array.isArray(files) ? files : [];
  for (const f of list) {
    let xy = String((f && (f.xy != null ? f.xy : f.status)) || "");
    if (xy.length === 1) {
      // Ambiguous trimmed status: treat as staged-side when unknown.
      xy = xy + " ";
    }
    while (xy.length < 2) xy += " ";
    xy = xy.slice(0, 2);
    if (xy === "??" || xy === "!") {
      untracked += 1;
      continue;
    }
    const x = xy[0];
    const y = xy[1];
    if (x !== " " && x !== "?") staged += 1;
    if (y !== " " && y !== "?") unstaged += 1;
  }
  return {
    staged,
    unstaged,
    untracked,
    total: list.length,
    dirty: staged + unstaged + untracked > 0
  };
}

/**
 * Resolve whether commit should stage everything, only the index, or explicit paths.
 * stagedOnly / staged / addAll:false → index only (no `git add -A`).
 * amend:true → `git commit --amend` (never push). Empty message + amend → --no-edit.
 * @param {{message?:string,msg?:string,stagedOnly?:boolean,staged?:boolean,addAll?:boolean,path?:string,paths?:string[],amend?:boolean,noEdit?:boolean}} opts
 */
function resolveGitCommitPlan(opts) {
  const o = opts || {};
  const message = String(o.message || o.msg || "").trim();
  const pathsRaw = Array.isArray(o.paths) ? o.paths : (o.path != null && o.path !== "" ? [o.path] : []);
  const paths = pathsRaw.map((p) => String(p || "").trim()).filter(Boolean).slice(0, 200);
  const stagedOnlyFlag = o.stagedOnly === true || o.staged === true || o.addAll === false;
  const amend = o.amend === true;
  let mode = "all";
  if (paths.length) mode = "paths";
  else if (stagedOnlyFlag) mode = "staged";
  const noEdit = amend && (o.noEdit === true || !message);
  return {
    message,
    mode,
    stagedOnly: mode === "staged",
    addAll: mode === "all",
    paths,
    amend,
    noEdit
  };
}

/** Amend --no-edit with an empty index is a no-op we refuse. */
function emptyAmendNoopResult() {
  return {
    ok: false,
    code: 1,
    stdout: "",
    stderr: "AMEND_NOOP",
    timedOut: false,
    canceled: false,
    stagedOnly: true,
    addAll: false,
    mode: "staged",
    amend: true,
    noEdit: true,
    error: "AMEND_NOOP",
    hint: "Amend --no-edit sin cambios en el index no hace nada util. Stagea archivos o pasa un message nuevo para reword."
  };
}

/**
 * Classify a failed git commit into a stable error + hint.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {{mode?:string}|null} plan
 */
function classifyGitCommitFailure(r, plan) {
  if (!r) {
    return { error: "COMMIT_FAILED", hint: "git commit fallo sin detalle." };
  }
  if (r.canceled) {
    return { error: "CANCELED", hint: "git commit cancelado por el usuario (Stop)." };
  }
  if (r.timedOut) {
    return { error: "TIMEOUT", hint: "git commit agoto el tiempo." };
  }
  const text = combinedGitText(r);
  const low = text.toLowerCase();
  if (/not a git repository/i.test(text)) {
    return { error: "NOT_GIT_REPO", hint: "El workspace no es un repositorio git." };
  }
  if (/nothing to commit|no changes added to commit|nothing added to commit/i.test(low)) {
    return {
      error: "NOTHING_TO_COMMIT",
      hint: plan && plan.mode === "staged"
        ? "Index vacio: usa git add / patchFile y vuelve a intentar con stagedOnly, o omite stagedOnly para add -A."
        : "No hay cambios para commit. Revisa gitStatus/gitDiff."
    };
  }
  if (/please tell me who you are|empty ident|user\.name|user\.email/i.test(low)) {
    return {
      error: "NO_IDENT",
      hint: "Configura user.name y user.email en git (global o local) antes de commit."
    };
  }
  if (/you have nothing to amend|cannot amend|does not have any commits yet|bad revision 'head'|unknown revision/i.test(low)) {
    return {
      error: "AMEND_FAILED",
      hint: "No se puede amend: falta HEAD o no hay commit previo. Haz un commit normal primero."
    };
  }
  if (/pathspec|did not match any|unable to add|is outside repository/i.test(low)) {
    return {
      error: "BAD_PATH",
      hint: "Una ruta de git add no es valida. Revisa paths relativos al workspace."
    };
  }
  if (Number(r.code) !== 0) {
    return {
      error: "COMMIT_FAILED",
      hint: plan && plan.amend
        ? "git commit --amend fallo. Revisa stderr; prueba gitStatus/gitDiff --staged."
        : "git commit fallo. Revisa stderr; prueba gitStatus/gitDiff --staged."
    };
  }
  return null;
}

/** Result when stagedOnly was requested but the index is empty. */
function emptyStagedCommitResult() {
  return {
    ok: false,
    code: 1,
    stdout: "",
    stderr: "NO_STAGED",
    timedOut: false,
    canceled: false,
    stagedOnly: true,
    addAll: false,
    mode: "staged",
    error: "NO_STAGED",
    hint: "No hay cambios en el index. Haz git add (o patch/stage) antes de gitCommit con stagedOnly, o usa addAll/omit stagedOnly."
  };
}

/**
 * Normalize git commit exec result for IPC / agent / MCP.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {{mode?:string,stagedOnly?:boolean,addAll?:boolean,paths?:string[],message?:string}|null} plan
 */
function summarizeGitCommitResult(r, plan) {
  const p = plan || { mode: "all", stagedOnly: false, addAll: true, paths: [], amend: false, noEdit: false };
  const result = r || { code: 1, stdout: "", stderr: "", timedOut: false, canceled: false };
  const ok = Number(result.code) === 0 && !result.timedOut && !result.canceled;
  const base = {
    ok,
    code: typeof result.code === "number" ? result.code : (ok ? 0 : 1),
    stdout: String(result.stdout || ""),
    stderr: String(result.stderr || ""),
    timedOut: !!result.timedOut,
    canceled: !!result.canceled,
    stagedOnly: !!p.stagedOnly,
    addAll: !!p.addAll,
    mode: p.mode || "all",
    paths: Array.isArray(p.paths) ? p.paths.slice() : [],
    message: p.message || "",
    amend: !!p.amend,
    noEdit: !!p.noEdit
  };
  if (ok) {
    let hint = "Commit OK (add -A + commit).";
    if (p.amend) {
      hint = p.noEdit
        ? "Amend OK (--no-edit; sin push)."
        : "Amend OK (mensaje actualizado; sin push).";
      if (p.mode === "staged") hint = "Amend OK (solo index / staged; sin push).";
      else if (p.mode === "paths") hint = "Amend OK (paths indicados; sin push).";
    } else if (p.mode === "staged") {
      hint = "Commit OK (solo index / staged).";
    } else if (p.mode === "paths") {
      hint = "Commit OK (paths indicados).";
    }
    return Object.assign(base, { error: null, hint });
  }
  const cls = classifyGitCommitFailure(result, p) || {
    error: "COMMIT_FAILED",
    hint: "git commit fallo."
  };
  return Object.assign(base, cls);
}

/**
 * Normalize stash ref to stash@{N}. Accepts 0, "0", "stash@{0}".
 * @param {string|number|null|undefined} ref
 */
function sanitizeStashRef(ref) {
  if (ref == null || ref === "") return "stash@{0}";
  const s = String(ref).trim();
  const m = /^stash@\{(\d+)\}$/i.exec(s);
  if (m) return "stash@{" + m[1] + "}";
  if (/^\d+$/.test(s)) return "stash@{" + s + "}";
  const err = new Error("BAD_STASH_REF");
  err.code = "BAD_STASH_REF";
  throw err;
}

/**
 * Resolve stash plan: list | show | push | pop | apply | drop.
 * Mutating actions (push/pop/apply/drop) require Full Access in main.
 * @param {{action?:string,op?:string,cmd?:string,message?:string,msg?:string,includeUntracked?:boolean,u?:boolean,keepIndex?:boolean,staged?:boolean,stagedOnly?:boolean,ref?:string|number,stash?:string|number,index?:string|number}} opts
 */
function resolveGitStashPlan(opts) {
  const o = opts || {};
  let action = String(o.action || o.op || o.cmd || "list").trim().toLowerCase();
  if (action === "save") action = "push";
  if (action === "ls") action = "list";
  if (!/^(list|show|push|pop|apply|drop)$/.test(action)) {
    const err = new Error("BAD_STASH_ACTION");
    err.code = "BAD_STASH_ACTION";
    throw err;
  }
  const message = String(o.message || o.msg || "").trim().slice(0, 200);
  const includeUntracked = o.includeUntracked === true || o.u === true;
  const keepIndex = o.keepIndex === true;
  const stagedOnly = o.staged === true || o.stagedOnly === true;
  let ref = null;
  if (action === "show" || action === "pop" || action === "apply" || action === "drop") {
    ref = sanitizeStashRef(o.ref != null ? o.ref : (o.stash != null ? o.stash : o.index));
  }
  return {
    action,
    message,
    includeUntracked,
    keepIndex,
    stagedOnly,
    ref,
    mutates: action === "push" || action === "pop" || action === "apply" || action === "drop"
  };
}

/**
 * Parse `git stash list` lines into structured entries.
 * Supports custom format `%gd\\t%h\\t%ci\\t%s` and default `stash@{n}: ...`.
 * @param {string} stdout
 */
function parseStashList(stdout) {
  const lines = String(stdout || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const entries = [];
  for (const line of lines) {
    if (line.includes("\t")) {
      const p = line.split("\t");
      const ref = String(p[0] || "").trim();
      if (!/^stash@\{\d+\}$/i.test(ref)) continue;
      entries.push({
        ref,
        short: String(p[1] || "").trim(),
        date: String(p[2] || "").trim(),
        subject: p.slice(3).join("\t").trim() || ""
      });
      continue;
    }
    const m = /^(stash@\{\d+\}):\s*(.*)$/i.exec(line);
    if (!m) continue;
    entries.push({
      ref: m[1],
      short: "",
      date: "",
      subject: String(m[2] || "").trim()
    });
  }
  return entries;
}

/** Result when push finds nothing to stash. */
function emptyStashNothingResult(plan) {
  const p = plan || { action: "push" };
  return {
    ok: false,
    code: 1,
    stdout: "",
    stderr: "NOTHING_TO_STASH",
    timedOut: false,
    canceled: false,
    action: p.action || "push",
    message: p.message || "",
    includeUntracked: !!p.includeUntracked,
    keepIndex: !!p.keepIndex,
    stagedOnly: !!p.stagedOnly,
    ref: p.ref || null,
    entries: [],
    error: "NOTHING_TO_STASH",
    hint: "Working tree limpio (nada que guardar). Usa includeUntracked:true si solo hay untracked, o revisa gitStatus."
  };
}

/**
 * Classify a failed git stash into a stable error + hint.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {{action?:string}|null} plan
 */
function classifyGitStashFailure(r, plan) {
  if (!r) {
    return { error: "STASH_FAILED", hint: "git stash fallo sin detalle." };
  }
  if (r.canceled) {
    return { error: "CANCELED", hint: "git stash cancelado por el usuario (Stop)." };
  }
  if (r.timedOut) {
    return { error: "TIMEOUT", hint: "git stash agoto el tiempo." };
  }
  const text = combinedGitText(r);
  const low = text.toLowerCase();
  if (/not a git repository/i.test(text)) {
    return { error: "NOT_GIT_REPO", hint: "El workspace no es un repositorio git." };
  }
  if (/no stash entries|no stash found|is not a valid reference|needed a single revision/i.test(low)) {
    return {
      error: "NO_STASH",
      hint: "No hay entradas en stash (o el ref no existe). Usa gitStash action:list."
    };
  }
  if (/no local changes to save|no changes added to commit|nothing to stash/i.test(low)) {
    return {
      error: "NOTHING_TO_STASH",
      hint: "Nada que guardar en stash. Revisa gitStatus; prueba includeUntracked:true para untracked."
    };
  }
  if (/conflict|merge conflict|could not restore|unmerged/i.test(low)) {
    return {
      error: "CONFLICT",
      hint: "Conflicto al pop/apply. Resuelve a mano; el stash puede haberse conservado (sin drop)."
    };
  }
  if (/bad revision|unknown revision|invalid|ambiguous argument/i.test(low)) {
    return {
      error: "BAD_STASH_REF",
      hint: "Ref de stash invalido. Usa stash@{0} o un indice numerico de gitStash list."
    };
  }
  if (Number(r.code) !== 0) {
    return {
      error: "STASH_FAILED",
      hint: "git stash " + ((plan && plan.action) || "") + " fallo. Revisa stderr; prueba gitStatus / gitStash list."
    };
  }
  return null;
}

/**
 * Normalize git stash exec result for IPC / agent / MCP.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {{action?:string,message?:string,includeUntracked?:boolean,keepIndex?:boolean,stagedOnly?:boolean,ref?:string|null}|null} plan
 * @param {Array<{ref:string,short?:string,date?:string,subject?:string}>|null} entries
 */
function summarizeGitStashResult(r, plan, entries) {
  const p = plan || { action: "list", message: "", includeUntracked: false, keepIndex: false, stagedOnly: false, ref: null };
  const result = r || { code: 1, stdout: "", stderr: "", timedOut: false, canceled: false };
  const ok = Number(result.code) === 0 && !result.timedOut && !result.canceled;
  const list = Array.isArray(entries) ? entries : (p.action === "list" ? parseStashList(result.stdout) : []);
  const base = {
    ok,
    code: typeof result.code === "number" ? result.code : (ok ? 0 : 1),
    stdout: String(result.stdout || ""),
    stderr: String(result.stderr || ""),
    timedOut: !!result.timedOut,
    canceled: !!result.canceled,
    action: p.action || "list",
    message: p.message || "",
    includeUntracked: !!p.includeUntracked,
    keepIndex: !!p.keepIndex,
    stagedOnly: !!p.stagedOnly,
    ref: p.ref || null,
    entries: list,
    count: list.length
  };
  if (ok) {
    let hint = "Stash OK.";
    if (p.action === "list") hint = list.length ? ("Stash list: " + list.length + " entrada(s).") : "Stash vacio.";
    else if (p.action === "show") hint = "Stash show OK (diff).";
    else if (p.action === "push") {
      hint = "Stash push OK — working tree limpio para gitPull; usa pop/apply despues.";
      if (p.includeUntracked) hint = "Stash push OK (incluye untracked).";
      if (p.stagedOnly) hint = "Stash push OK (solo staged).";
    } else if (p.action === "pop") hint = "Stash pop OK (aplicado y eliminado del stack).";
    else if (p.action === "apply") hint = "Stash apply OK (conservado en el stack).";
    else if (p.action === "drop") hint = "Stash drop OK (entrada eliminada).";
    return Object.assign(base, { error: null, hint });
  }
  const cls = classifyGitStashFailure(result, p) || {
    error: "STASH_FAILED",
    hint: "git stash fallo."
  };
  return Object.assign(base, cls);
}

module.exports = {
  sanitizeGitRef,
  classifyGitSyncFailure,
  summarizeGitSyncResult,
  parsePorcelainLine,
  summarizePorcelainFiles,
  resolveGitCommitPlan,
  classifyGitCommitFailure,
  emptyStagedCommitResult,
  emptyAmendNoopResult,
  summarizeGitCommitResult,
  sanitizeStashRef,
  resolveGitStashPlan,
  parseStashList,
  emptyStashNothingResult,
  classifyGitStashFailure,
  summarizeGitStashResult
};
