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
 * Parse the `##` branch header from `git status -b --porcelain`.
 * Examples: `main`, `main...origin/main`, `main...origin/main [ahead 1, behind 2]`,
 * `main...origin/main [gone]`, `HEAD (no branch)`.
 * @param {string} line
 * @returns {{branch:string|null,upstream:string|null,ahead:number|null,behind:number|null,gone:boolean,detached:boolean,raw:string}}
 */
function parseBranchStatusLine(line) {
  const raw = String(line || "").replace(/^##\s*/, "").trim();
  const empty = {
    branch: null,
    upstream: null,
    ahead: null,
    behind: null,
    gone: false,
    detached: false,
    raw
  };
  if (!raw) return empty;

  if (/^HEAD \(no branch\)/i.test(raw) || raw === "HEAD") {
    return Object.assign({}, empty, { branch: "HEAD", detached: true });
  }

  let ahead = null;
  let behind = null;
  let gone = false;
  let sawCounts = false;
  let core = raw;
  const bracket = /\s\[([^\]]+)\]\s*$/.exec(raw);
  if (bracket) {
    core = raw.slice(0, bracket.index).trim();
    const meta = bracket[1] || "";
    if (/\bgone\b/i.test(meta)) gone = true;
    const a = /\bahead\s+(\d+)\b/i.exec(meta);
    const b = /\bbehind\s+(\d+)\b/i.exec(meta);
    if (a) { ahead = Number(a[1]); sawCounts = true; }
    if (b) { behind = Number(b[1]); sawCounts = true; }
    // git omits the zero side: "[ahead 2]" ⇒ behind 0
    if (sawCounts) {
      if (ahead == null) ahead = 0;
      if (behind == null) behind = 0;
    }
  }

  let branch = core;
  let upstream = null;
  const dots = core.indexOf("...");
  if (dots >= 0) {
    branch = core.slice(0, dots).trim() || null;
    upstream = core.slice(dots + 3).trim() || null;
    // Synced with upstream: no [ahead/behind] means 0/0.
    if (upstream && ahead == null && behind == null && !gone) {
      ahead = 0;
      behind = 0;
    }
  }

  return {
    branch: branch || null,
    upstream,
    ahead,
    behind,
    gone,
    detached: false,
    raw
  };
}

/**
 * Decide whether amending HEAD would rewrite a commit already on the upstream tip.
 * Safe when: forceAmend, no upstream, detached, or ahead > 0 (local tip not pushed).
 * Unsafe when upstream exists and ahead === 0 (HEAD already published / behind remote).
 * @param {{upstream?:string|null,ahead?:number|null,behind?:number|null,gone?:boolean,detached?:boolean,branch?:string|null}|null} tracking
 * @param {{force?:boolean,forceAmend?:boolean}|null} [opts]
 */
function assessAmendSafety(tracking, opts) {
  const t = tracking || {};
  const force = !!(opts && (opts.force === true || opts.forceAmend === true));
  const ahead = t.ahead == null || t.ahead === "" ? null : Number(t.ahead);
  const behind = t.behind == null || t.behind === "" ? null : Number(t.behind);
  const upstream = t.upstream ? String(t.upstream) : null;
  const base = {
    force,
    published: false,
    safe: true,
    error: null,
    hint: "",
    ahead: Number.isFinite(ahead) ? ahead : null,
    behind: Number.isFinite(behind) ? behind : null,
    upstream,
    branch: t.branch || null,
    gone: !!t.gone,
    detached: !!t.detached
  };

  if (force) {
    return Object.assign(base, {
      safe: true,
      hint: "Amend forzado (forceAmend): puede reescribir historial ya publicado. Sin push automatico."
    });
  }
  if (base.detached || !upstream) {
    return Object.assign(base, {
      safe: true,
      hint: base.detached
        ? "Amend en detached HEAD (sin upstream). Seguro localmente; sin push."
        : "Amend sin upstream configurado. Seguro localmente; sin push."
    });
  }
  if (base.gone) {
    return Object.assign(base, {
      safe: true,
      hint: "Upstream marcado [gone]. Amend local permitido; sin push."
    });
  }
  if (base.ahead == null) {
    return Object.assign(base, {
      safe: true,
      hint: "No se pudo medir ahead/behind vs upstream. Amend permitido con precaucion; sin push."
    });
  }
  if (base.ahead > 0) {
    return Object.assign(base, {
      safe: true,
      published: false,
      hint: "HEAD va " + base.ahead + " commit(s) por delante de " + upstream + ". Amend del tip local OK; sin push."
    });
  }

  // ahead === 0 → tip already matches upstream (or is behind it)
  const behindNote = base.behind > 0 ? (" (behind " + base.behind + ")") : "";
  return Object.assign(base, {
    safe: false,
    published: true,
    error: "AMEND_PUBLISHED",
    hint: "HEAD ya esta en upstream " + upstream + behindNote + ". Amend reescribiria un commit publicado. Usa forceAmend:true solo si el usuario lo pide explicitamente (sigue sin push)."
  });
}

/**
 * Enrich a git status payload with amendSafety + agent-facing summary lines.
 * Pure helper — safe for unit tests and renderer mirrors.
 * @param {{
 *   isRepo?:boolean,ok?:boolean,error?:string,
 *   branch?:string,branchRaw?:string,branchName?:string,
 *   tracking?:object,ahead?:number|null,behind?:number|null,upstream?:string|null,
 *   files?:array,counts?:object,stagedCount?:number,unstagedCount?:number,untrackedCount?:number,
 *   stderr?:string
 * }|null} gs
 */
function summarizeGitStatus(gs) {
  const base = gs && typeof gs === "object" ? Object.assign({}, gs) : {};
  if (base.isRepo === false || base.error === "NOT_GIT_REPO") {
    return Object.assign(base, {
      ok: false,
      isRepo: false,
      error: base.error || "NOT_GIT_REPO",
      amendSafety: null,
      summaryLines: ["No es repositorio git"],
      summary: "No es repositorio git"
    });
  }
  if (base.error && base.error !== "NOT_GIT_REPO") {
    const errLine = "gitStatus error: " + base.error;
    return Object.assign(base, {
      ok: false,
      isRepo: base.isRepo !== false,
      amendSafety: null,
      summaryLines: [errLine],
      summary: errLine
    });
  }

  const tracking = base.tracking || parseBranchStatusLine(base.branchRaw || base.branch || "") || {};
  const branchName = base.branchName || tracking.branch || null;
  const ahead = base.ahead != null ? base.ahead : tracking.ahead;
  const behind = base.behind != null ? base.behind : tracking.behind;
  const upstream = base.upstream != null ? base.upstream : tracking.upstream;
  const counts = base.counts || summarizePorcelainFiles(base.files || []);
  const amendSafety = assessAmendSafety({
    branch: branchName,
    upstream,
    ahead,
    behind,
    gone: !!tracking.gone,
    detached: !!tracking.detached
  });

  const trackBits = [];
  if (upstream) trackBits.push("upstream " + upstream);
  else if (tracking.detached) trackBits.push("detached");
  else trackBits.push("no upstream");
  if (ahead != null) trackBits.push("ahead " + ahead);
  if (behind != null) trackBits.push("behind " + behind);
  if (tracking.gone) trackBits.push("gone");

  const head =
    "Git branch: " + (branchName || base.branch || "?") +
    " · " + trackBits.join(" · ") +
    " · staged " + (counts.staged || 0) +
    " · unstaged " + (counts.unstaged || 0) +
    " · untracked " + (counts.untracked || 0);

  let amendLine;
  if (!amendSafety.safe) {
    amendLine = "amend: AMEND_PUBLISHED — " + (amendSafety.hint || "HEAD ya en upstream; necesita forceAmend.");
  } else if (amendSafety.force) {
    amendLine = "amend: OK (forceAmend) — " + (amendSafety.hint || "Amend forzado.");
  } else if (upstream && ahead != null && Number(ahead) > 0) {
    amendLine = "amend: OK (local tip) — " + (amendSafety.hint || ("ahead " + ahead + "; tip local no publicado."));
  } else if (!upstream || tracking.detached || tracking.gone) {
    amendLine = "amend: OK — " + (amendSafety.hint || "Sin upstream publicado; amend local permitido.");
  } else {
    amendLine = "amend: OK — " + (amendSafety.hint || "Amend local permitido; sin push.");
  }

  const files = Array.isArray(base.files) ? base.files : [];
  const fileLines = files.slice(0, 40).map(function (f) {
    return " " + ((f && (f.xy || f.status)) || "??") + " " + ((f && f.path) || "");
  });
  if (!files.length) fileLines.push("(working tree clean)");

  const summaryLines = [head, amendLine].concat(fileLines);
  return Object.assign(base, {
    ok: base.ok !== false,
    isRepo: true,
    branchName: branchName || null,
    tracking: Object.assign({}, tracking, {
      branch: tracking.branch || branchName || null,
      upstream: upstream || null,
      ahead: ahead == null ? null : Number(ahead),
      behind: behind == null ? null : Number(behind)
    }),
    ahead: ahead == null ? null : Number(ahead),
    behind: behind == null ? null : Number(behind),
    upstream: upstream || null,
    counts,
    stagedCount: typeof base.stagedCount === "number" ? base.stagedCount : counts.staged,
    unstagedCount: typeof base.unstagedCount === "number" ? base.unstagedCount : counts.unstaged,
    untrackedCount: typeof base.untrackedCount === "number" ? base.untrackedCount : counts.untracked,
    amendSafety,
    summaryLines,
    summary: summaryLines.join("\n")
  });
}

/**
 * Compact chip payload for workspace / agent UI amend safety.
 * Pass the raw (unforced) amendSafety from summarizeGitStatus plus forceAmend opt.
 * @param {{safe?:boolean,published?:boolean,force?:boolean,error?:string|null,hint?:string,upstream?:string|null,ahead?:number|null,behind?:number|null}|null} safety
 * @param {{force?:boolean,forceAmend?:boolean}|null} [opts]
 * @returns {{state:'ok'|'warn'|'err',code:string,label:string,text:string}|null}
 */
function formatAmendSafetyChip(safety, opts) {
  if (!safety || typeof safety !== "object") return null;
  const force = !!(opts && (opts.force === true || opts.forceAmend === true)) || !!safety.force;
  const upstream = safety.upstream ? String(safety.upstream) : null;
  const ahead = safety.ahead == null || safety.ahead === "" ? null : Number(safety.ahead);
  const behind = safety.behind == null || safety.behind === "" ? null : Number(safety.behind);
  const published =
    !!safety.published ||
    safety.error === "AMEND_PUBLISHED" ||
    (!safety.safe && !force);

  const trackBits = [];
  if (upstream) trackBits.push(upstream);
  if (ahead != null && Number.isFinite(ahead)) trackBits.push("ahead " + ahead);
  if (behind != null && Number.isFinite(behind) && behind > 0) trackBits.push("behind " + behind);
  const trackSuffix = trackBits.length ? (" · " + trackBits.join(" · ")) : "";

  if (published) {
    if (force) {
      const hint =
        safety.hint ||
        ("Amend forzado sobre tip publicado" + (upstream ? (" (" + upstream + ")") : "") + ". Sin push automatico.");
      return {
        state: "warn",
        code: "FORCE",
        label: "AMEND · FORCE",
        text: "AMEND · FORCE" + trackSuffix + "\n" + String(hint).slice(0, 220)
      };
    }
    const hint =
      safety.hint ||
      ("HEAD ya en upstream" + (upstream ? (" " + upstream) : "") + ". Activa Force amend solo si quieres reescribir (sin push).");
    return {
      state: "err",
      code: "AMEND_PUBLISHED",
      label: "AMEND · PUBLISHED",
      text: "AMEND · PUBLISHED" + trackSuffix + "\n" + String(hint).slice(0, 220)
    };
  }

  if (force) {
    return {
      state: "warn",
      code: "FORCE",
      label: "AMEND · FORCE",
      text:
        "AMEND · FORCE" +
        trackSuffix +
        "\n" +
        String(safety.hint || "Amend forzado. Sin push automatico.").slice(0, 220)
    };
  }

  if (upstream && ahead != null && Number.isFinite(ahead) && ahead > 0) {
    return {
      state: "ok",
      code: "LOCAL_TIP",
      label: "AMEND · OK (local tip)",
      text:
        "AMEND · OK (local tip)" +
        trackSuffix +
        "\n" +
        String(safety.hint || ("Tip local no publicado (ahead " + ahead + "). Amend OK; sin push.")).slice(0, 220)
    };
  }

  return {
    state: "ok",
    code: "OK",
    label: "AMEND · OK",
    text:
      "AMEND · OK" +
      trackSuffix +
      "\n" +
      String(safety.hint || "Amend local permitido; sin push.").slice(0, 220)
  };
}

/** Typed refusal when amend would rewrite a published tip. */
function emptyAmendPublishedResult(safety) {
  const s = safety || assessAmendSafety({ upstream: "?", ahead: 0 });
  return {
    ok: false,
    code: 1,
    stdout: "",
    stderr: "AMEND_PUBLISHED",
    timedOut: false,
    canceled: false,
    stagedOnly: true,
    addAll: false,
    mode: "staged",
    amend: true,
    noEdit: false,
    forceAmend: false,
    published: true,
    ahead: s.ahead,
    behind: s.behind,
    upstream: s.upstream || null,
    branch: s.branch || null,
    error: "AMEND_PUBLISHED",
    hint: s.hint || "HEAD ya publicado en upstream. Pasa forceAmend:true solo con confirmacion del usuario (sin push)."
  };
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
 * @param {{message?:string,msg?:string,stagedOnly?:boolean,staged?:boolean,addAll?:boolean,path?:string,paths?:string[],amend?:boolean,noEdit?:boolean,forceAmend?:boolean,force?:boolean}} opts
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
  const forceAmend = amend && (o.forceAmend === true || o.force === true);
  return {
    message,
    mode,
    stagedOnly: mode === "staged",
    addAll: mode === "all",
    paths,
    amend,
    noEdit,
    forceAmend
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
  const p = plan || { mode: "all", stagedOnly: false, addAll: true, paths: [], amend: false, noEdit: false, forceAmend: false };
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
    noEdit: !!p.noEdit,
    forceAmend: !!p.forceAmend
  };
  if (ok) {
    let hint = "Commit OK (add -A + commit).";
    if (p.amend) {
      hint = p.noEdit
        ? "Amend OK (--no-edit; sin push)."
        : "Amend OK (mensaje actualizado; sin push).";
      if (p.mode === "staged") hint = "Amend OK (solo index / staged; sin push).";
      else if (p.mode === "paths") hint = "Amend OK (paths indicados; sin push).";
      if (p.forceAmend) hint += " (forceAmend)";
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
 * After `git stash store`, the previous stash@{N} shifts to stash@{N+1}.
 * @param {string|number|null|undefined} ref
 */
function stashRefAfterStore(ref) {
  const s = sanitizeStashRef(ref);
  const m = /^stash@\{(\d+)\}$/i.exec(s);
  return "stash@{" + (Number(m[1]) + 1) + "}";
}

/**
 * Build `git <args>` string (without leading "git ") for stash plans.
 * Returns null for multi-step actions (rename).
 * @param {{action?:string,message?:string,includeUntracked?:boolean,keepIndex?:boolean,stagedOnly?:boolean,restoreIndex?:boolean,ref?:string|null,branch?:string|null}} plan
 */
function buildGitStashArgs(plan) {
  const p = plan || {};
  const act = String(p.action || "list");
  if (act === "list") return "stash list --pretty=format:%gd%x09%h%x09%ci%x09%s";
  if (act === "show") return "stash show -p " + p.ref;
  if (act === "push") {
    let args = "stash push";
    if (p.stagedOnly) args += " --staged";
    if (p.includeUntracked) args += " --include-untracked";
    if (p.keepIndex) args += " --keep-index";
    if (p.message) args += " -m " + JSON.stringify(p.message);
    return args;
  }
  if (act === "pop") {
    let args = "stash pop";
    if (p.restoreIndex) args += " --index";
    return args + " " + p.ref;
  }
  if (act === "apply") {
    let args = "stash apply";
    if (p.restoreIndex) args += " --index";
    return args + " " + p.ref;
  }
  if (act === "drop") return "stash drop " + p.ref;
  if (act === "branch") return "stash branch " + p.branch + " " + p.ref;
  if (act === "rename") return null;
  const err = new Error("BAD_STASH_ACTION");
  err.code = "BAD_STASH_ACTION";
  throw err;
}

/**
 * Resolve stash plan: list | show | push | pop | apply | drop | branch | rename.
 * Mutating actions require Full Access in main.
 * restoreIndex → --index on pop/apply (not the stash index number; that stays on ref/stash/index).
 * @param {{action?:string,op?:string,cmd?:string,message?:string,msg?:string,includeUntracked?:boolean,u?:boolean,keepIndex?:boolean,staged?:boolean,stagedOnly?:boolean,restoreIndex?:boolean,withIndex?:boolean,indexRestore?:boolean,ref?:string|number,stash?:string|number,index?:string|number,branch?:string,name?:string,branchName?:string}} opts
 */
function resolveGitStashPlan(opts) {
  const o = opts || {};
  let action = String(o.action || o.op || o.cmd || "list").trim().toLowerCase();
  if (action === "save") action = "push";
  if (action === "ls") action = "list";
  if (action === "checkout" || action === "branch-from" || action === "from-stash") action = "branch";
  if (action === "reword" || action === "message") action = "rename";
  if (!/^(list|show|push|pop|apply|drop|branch|rename)$/.test(action)) {
    const err = new Error("BAD_STASH_ACTION");
    err.code = "BAD_STASH_ACTION";
    throw err;
  }
  const message = String(o.message || o.msg || "").trim().slice(0, 200);
  const includeUntracked = o.includeUntracked === true || o.u === true;
  const keepIndex = o.keepIndex === true;
  const stagedOnly = o.staged === true || o.stagedOnly === true;
  const restoreIndex = o.restoreIndex === true || o.withIndex === true || o.indexRestore === true;
  let ref = null;
  if (action === "show" || action === "pop" || action === "apply" || action === "drop" || action === "branch" || action === "rename") {
    ref = sanitizeStashRef(o.ref != null ? o.ref : (o.stash != null ? o.stash : o.index));
  }
  let branch = null;
  if (action === "branch") {
    const raw = String(o.branch || o.name || o.branchName || "").trim();
    if (!raw) {
      const err = new Error("BAD_STASH_BRANCH");
      err.code = "BAD_STASH_BRANCH";
      throw err;
    }
    branch = sanitizeGitRef(raw);
  }
  if (action === "rename" && !message) {
    const err = new Error("BAD_STASH_MESSAGE");
    err.code = "BAD_STASH_MESSAGE";
    throw err;
  }
  return {
    action,
    message,
    includeUntracked,
    keepIndex,
    stagedOnly,
    restoreIndex: (action === "pop" || action === "apply") ? restoreIndex : false,
    branch,
    ref,
    mutates: action === "push" || action === "pop" || action === "apply" || action === "drop" || action === "branch" || action === "rename"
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
    restoreIndex: !!p.restoreIndex,
    branch: p.branch || null,
    ref: p.ref || null,
    entries: [],
    error: "NOTHING_TO_STASH",
    hint: "Working tree limpio (nada que guardar). Usa includeUntracked:true si solo hay untracked, o revisa gitStatus."
  };
}

const STASH_PLAN_ERROR_HINTS = {
  BAD_STASH_REF: "Ref de stash invalido. Usa stash@{0} o un indice numerico.",
  BAD_STASH_BRANCH: "Nombre de rama requerido para action:branch (branch/name/branchName).",
  BAD_STASH_MESSAGE: "Mensaje requerido para action:rename (message/msg).",
  BAD_GIT_REF: "Nombre de rama invalido. Usa letras, numeros, . _ - / (sin ..).",
  BAD_STASH_ACTION: "Accion de stash invalida. Usa list|show|push|pop|apply|drop|branch|rename."
};

/**
 * Shape returned by runGitStash when resolveGitStashPlan throws (no git exec).
 * @param {{action?:string,op?:string,cmd?:string,message?:string,msg?:string}|null|undefined} opts
 * @param {string|Error|null|undefined} code
 */
function emptyStashPlanErrorResult(opts, code) {
  const o = opts || {};
  let c = "BAD_STASH_ACTION";
  if (code && typeof code === "object" && code.code) c = String(code.code);
  else if (code != null && code !== "") c = String(code);
  if (!STASH_PLAN_ERROR_HINTS[c]) c = "BAD_STASH_ACTION";
  return {
    ok: false,
    code: 1,
    stdout: "",
    stderr: c,
    timedOut: false,
    canceled: false,
    action: String(o.action || o.op || o.cmd || ""),
    message: String(o.message || o.msg || "").trim().slice(0, 200),
    includeUntracked: false,
    keepIndex: false,
    stagedOnly: false,
    restoreIndex: false,
    branch: null,
    ref: null,
    entries: [],
    count: 0,
    error: c,
    hint: STASH_PLAN_ERROR_HINTS[c] || STASH_PLAN_ERROR_HINTS.BAD_STASH_ACTION
  };
}

/**
 * Dry-run command shape for a resolved stash plan (no git exec).
 * branch → single `stash branch` args; rename → rev-parse / store / drop steps.
 * @param {{action?:string,message?:string,ref?:string|null,branch?:string|null,restoreIndex?:boolean,includeUntracked?:boolean,keepIndex?:boolean,stagedOnly?:boolean}|null|undefined} plan
 */
function describeGitStashCommandPlan(plan) {
  const p = plan || {};
  const act = String(p.action || "list");
  if (act === "rename") {
    const dropRef = stashRefAfterStore(p.ref);
    return {
      kind: "steps",
      action: "rename",
      dropRef,
      steps: [
        { purpose: "resolve-sha", cmd: "rev-parse " + p.ref },
        { purpose: "store-new", cmd: "stash store -m " + JSON.stringify(p.message || "") + " <sha>" },
        { purpose: "drop-shifted-original", cmd: "stash drop " + dropRef, dropRef }
      ]
    };
  }
  return {
    kind: "args",
    action: act,
    args: buildGitStashArgs(p)
  };
}

/**
 * Agent / workspace terminal formatter for gitStash IPC payloads.
 * Mirrored in ORACLE.html (renderer cannot require Node libs).
 * @param {{ok?:boolean,error?:string|null,code?:number|null,timedOut?:boolean,canceled?:boolean,action?:string,ref?:string|null,branch?:string|null,restoreIndex?:boolean,message?:string,hint?:string|null,entries?:Array<{ref?:string,subject?:string,short?:string}>,diff?:string,stdout?:string,stderr?:string}|null|undefined} r
 */
function formatGitStashResult(r) {
  const result = r || {};
  if (
    result.error &&
    result.ok == null &&
    result.code == null &&
    result.timedOut == null &&
    result.canceled == null &&
    !result.stderr &&
    !result.stdout &&
    !(result.entries || []).length
  ) {
    return "gitStash error: " + result.error;
  }
  const code = result.error || (result.timedOut ? "TIMEOUT" : (result.canceled ? "CANCELED" : null));
  const act = result.action || "stash";
  const head = "gitStash " + act + (result.ok ? " OK" : (" FAIL" + (code ? " [" + code + "]" : "")));
  const parts = [head + " (exit " + (result.code != null ? result.code : "?") + ")"];
  if (result.ref) parts.push("ref: " + result.ref);
  if (result.branch) parts.push("branch: " + result.branch);
  if (result.restoreIndex) parts.push("restoreIndex: --index");
  if (result.message && (act === "rename" || act === "push" || act === "branch")) {
    parts.push("message: " + String(result.message).slice(0, 120));
  }
  if (result.hint) parts.push("hint: " + result.hint);
  if ((result.entries || []).length) {
    (result.entries || []).slice(0, 20).forEach((e) => {
      parts.push("- " + (e.ref || "?") + " " + (e.subject || e.short || ""));
    });
  } else if (result.diff) {
    parts.push(String(result.diff).slice(0, 4000));
  } else if (result.stdout && act !== "list") {
    parts.push(String(result.stdout).slice(0, 2000));
  }
  if (result.stderr && result.stderr !== "NOTHING_TO_STASH" && result.stderr !== "NO_STASH") {
    parts.push("[stderr]\n" + String(result.stderr).slice(0, 1000));
  }
  return parts.join("\n");
}

/**
 * Lightweight agent dry-run for stash branch/rename (plan → command shape → sample agent line).
 * Does not exec git; used by checks and docs of IPC/agent payload shapes.
 * @param {{action?:string,op?:string,cmd?:string,message?:string,msg?:string,branch?:string,name?:string,branchName?:string,ref?:string|number,stash?:string|number,index?:string|number,restoreIndex?:boolean,withIndex?:boolean,indexRestore?:boolean}|null|undefined} opts
 * @param {{simulate?:'ok'|'branch-exists'|'no-stash'|null, stdout?:string, stderr?:string, code?:number}|null|undefined} [exec]
 */
function simulateAgentGitStashDryRun(opts, exec) {
  let plan;
  try {
    plan = resolveGitStashPlan(opts);
  } catch (e) {
    const errPayload = emptyStashPlanErrorResult(opts, e);
    return {
      ok: false,
      dryRun: true,
      planError: true,
      plan: null,
      command: null,
      result: errPayload,
      agentLine: formatGitStashResult(errPayload)
    };
  }
  const command = describeGitStashCommandPlan(plan);
  const mode = exec && exec.simulate ? String(exec.simulate) : "ok";
  let fake;
  if (mode === "branch-exists") {
    fake = {
      code: typeof exec.code === "number" ? exec.code : 128,
      stdout: String(exec.stdout || ""),
      stderr: String(exec.stderr || ("fatal: A branch named '" + (plan.branch || "x") + "' already exists.")),
      timedOut: false,
      canceled: false
    };
  } else if (mode === "no-stash") {
    fake = {
      code: typeof exec.code === "number" ? exec.code : 1,
      stdout: String(exec.stdout || ""),
      stderr: String(exec.stderr || "No stash entries found."),
      timedOut: false,
      canceled: false
    };
  } else {
    fake = {
      code: typeof (exec && exec.code) === "number" ? exec.code : 0,
      stdout: String((exec && exec.stdout) || (plan.action === "branch"
        ? ("Switched to a new branch '" + plan.branch + "'\n")
        : (plan.action === "rename" ? ("Dropped " + stashRefAfterStore(plan.ref) + " (wip)\n") : "OK\n"))),
      stderr: String((exec && exec.stderr) || ""),
      timedOut: false,
      canceled: false
    };
  }
  const result = summarizeGitStashResult(fake, plan, []);
  if (plan.action === "rename" && result.ok) {
    result.droppedRef = command.dropRef;
  }
  return {
    ok: !!result.ok,
    dryRun: true,
    planError: false,
    plan,
    command,
    result,
    agentLine: formatGitStashResult(result)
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
  if (/already exists|a branch named|cannot lock ref|destination path/i.test(low)) {
    return {
      error: "BRANCH_EXISTS",
      hint: "La rama ya existe (o el ref choca). Elige otro nombre para gitStash action:branch."
    };
  }
  if (/conflict|merge conflict|could not restore|unmerged|index is dirty|conflicts in index/i.test(low)) {
    return {
      error: "CONFLICT",
      hint: "Conflicto al pop/apply/branch" + ((plan && plan.restoreIndex) ? " (--index)" : "") + ". Resuelve a mano; el stash puede haberse conservado (sin drop)."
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
 * Truncate a stash show (-p) diff for IPC / UI / terminal display.
 * @param {string} text
 * @param {number} [maxLen=40000]
 * @returns {{text:string,truncated:boolean,length:number}}
 */
function truncateStashDiff(text, maxLen) {
  const max = Math.max(200, Number(maxLen) || 40000);
  const s = String(text || "");
  if (s.length <= max) {
    return { text: s, truncated: false, length: s.length };
  }
  return {
    text: s.slice(0, max) + "\n… [truncated " + s.length + " bytes]",
    truncated: true,
    length: s.length
  };
}

/**
 * Normalize git stash exec result for IPC / agent / MCP.
 * @param {{code?:number,stdout?:string,stderr?:string,timedOut?:boolean,canceled?:boolean}} r
 * @param {{action?:string,message?:string,includeUntracked?:boolean,keepIndex?:boolean,stagedOnly?:boolean,restoreIndex?:boolean,branch?:string|null,ref?:string|null}|null} plan
 * @param {Array<{ref:string,short?:string,date?:string,subject?:string}>|null} entries
 */
function summarizeGitStashResult(r, plan, entries) {
  const p = plan || {
    action: "list", message: "", includeUntracked: false, keepIndex: false, stagedOnly: false,
    restoreIndex: false, branch: null, ref: null
  };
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
    restoreIndex: !!p.restoreIndex,
    branch: p.branch || null,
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
      if (p.keepIndex) hint = (p.includeUntracked ? "Stash push OK (untracked + keep-index)." : "Stash push OK (--keep-index; index intacto).");
      if (p.stagedOnly) hint = "Stash push OK (solo staged).";
    } else if (p.action === "pop") {
      hint = p.restoreIndex
        ? "Stash pop --index OK (staged/unstaged restaurados; entrada eliminada)."
        : "Stash pop OK (aplicado y eliminado del stack).";
    } else if (p.action === "apply") {
      hint = p.restoreIndex
        ? "Stash apply --index OK (staged/unstaged restaurados; conservado en el stack)."
        : "Stash apply OK (conservado en el stack).";
    } else if (p.action === "drop") hint = "Stash drop OK (entrada eliminada).";
    else if (p.action === "branch") {
      hint = "Stash branch OK — checkout en '" + (p.branch || "?") + "' con cambios del stash (entrada droppeada). Sin push remoto.";
    } else if (p.action === "rename") {
      hint = "Stash rename OK — mensaje actualizado a '" + (p.message || "").slice(0, 80) + "' (store + drop del original).";
    }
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
  parseBranchStatusLine,
  assessAmendSafety,
  summarizeGitStatus,
  formatAmendSafetyChip,
  emptyAmendPublishedResult,
  parsePorcelainLine,
  summarizePorcelainFiles,
  resolveGitCommitPlan,
  classifyGitCommitFailure,
  emptyStagedCommitResult,
  emptyAmendNoopResult,
  summarizeGitCommitResult,
  sanitizeStashRef,
  stashRefAfterStore,
  buildGitStashArgs,
  resolveGitStashPlan,
  parseStashList,
  emptyStashNothingResult,
  emptyStashPlanErrorResult,
  describeGitStashCommandPlan,
  formatGitStashResult,
  simulateAgentGitStashDryRun,
  classifyGitStashFailure,
  truncateStashDiff,
  summarizeGitStashResult,
  STASH_PLAN_ERROR_HINTS
};
