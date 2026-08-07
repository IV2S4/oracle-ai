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
      hint: "Cambios locales impiden actualizar. Haz commit/stash o descarta cambios antes de gitPull."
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

module.exports = {
  sanitizeGitRef,
  classifyGitSyncFailure,
  summarizeGitSyncResult
};
