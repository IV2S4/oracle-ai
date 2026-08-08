/**
 * Pure local-model preference helpers (no Electron).
 * Preferred dropdown choice persists across Ollama/LM Studio model-card presets
 * and survives temporary gaps in the installed-model probe list.
 * After PREFERRED_MISSING_MAX_STREAK consecutive non-empty probes that omit the
 * preferred model, soft-expire it so settings stop showing a stale amber hint.
 */

/** Consecutive successful probes that omit the preferred model before clearing it. */
const PREFERRED_MISSING_MAX_STREAK = 3;

/**
 * @param {{preferred?:string, cardDefault?:string, available?:string[], fallback?:string, keepMissingPreferred?:boolean}} opts
 * @returns {{model:string, source:"preferred"|"preferred-missing"|"card"|"available"|"fallback"}}
 */
function resolvePreferredModel(opts = {}) {
  const avail = Array.isArray(opts.available)
    ? opts.available.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
  const pref = String(opts.preferred || "").trim();
  const card = String(opts.cardDefault || "").trim();
  const fb = String(opts.fallback || "").trim();
  const keepMissing = !!opts.keepMissingPreferred;

  function accept(name, source) {
    if (!name) return null;
    if (!avail.length || avail.indexOf(name) >= 0) return { model: name, source };
    if (keepMissing && source === "preferred") {
      return { model: name, source: "preferred-missing" };
    }
    return null;
  }

  return (
    accept(pref, "preferred") ||
    accept(card, "card") ||
    (avail[0] ? { model: avail[0], source: "available" } : null) ||
    { model: fb || card || pref || "", source: "fallback" }
  );
}

/**
 * Keep an existing preferred model when switching model cards.
 * Seed from the card preset only when preference is empty.
 * Never clobber a non-empty preference just because it is missing from this probe.
 * @param {{preferred?:string, cardModel?:string, available?:string[]}} opts
 * @returns {string}
 */
function nextPreferredAfterCardSelect(opts = {}) {
  const pref = String(opts.preferred || "").trim();
  const card = String(opts.cardModel || "").trim();
  const avail = Array.isArray(opts.available)
    ? opts.available.map((x) => String(x || "").trim()).filter(Boolean)
    : [];

  if (pref) return pref;
  if (card) return card;
  return avail[0] || "";
}

function normalizeMaxMissStreak(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return PREFERRED_MISSING_MAX_STREAK;
  return Math.floor(n);
}

function normalizeMissStreak(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.floor(n);
}

/**
 * Soften probe updates: keep preferred even when temporarily absent from the installed list.
 * Only seed when preference is empty. Never clobber a non-empty preference on a partial probe.
 * After `maxMissStreak` consecutive non-empty probes that omit preferred, expire it and seed
 * from available[0]. Empty available lists do not increment the streak (mid-reload / offline list).
 * @param {{preferred?:string, available?:string[], missStreak?:number, maxMissStreak?:number}} opts
 * @returns {{
 *   preferred:string, missing:boolean, seeded:boolean, expired:boolean,
 *   missStreak:number, maxMissStreak:number, expiredPreferred:string
 * }}
 */
function nextPreferredAfterProbe(opts = {}) {
  const pref = String(opts.preferred || "").trim();
  const avail = Array.isArray(opts.available)
    ? opts.available.map((x) => String(x || "").trim()).filter(Boolean)
    : [];
  const maxMiss = normalizeMaxMissStreak(opts.maxMissStreak);
  let streak = normalizeMissStreak(opts.missStreak);

  if (!pref) {
    return {
      preferred: avail[0] || "",
      missing: false,
      seeded: !!avail[0],
      expired: false,
      missStreak: 0,
      maxMissStreak: maxMiss,
      expiredPreferred: ""
    };
  }

  // Empty list: freeze streak (unknown / mid-reload) — do not treat as missing.
  if (!avail.length) {
    return {
      preferred: pref,
      missing: false,
      seeded: false,
      expired: false,
      missStreak: streak,
      maxMissStreak: maxMiss,
      expiredPreferred: ""
    };
  }

  if (avail.indexOf(pref) >= 0) {
    return {
      preferred: pref,
      missing: false,
      seeded: false,
      expired: false,
      missStreak: 0,
      maxMissStreak: maxMiss,
      expiredPreferred: ""
    };
  }

  streak += 1;
  if (streak >= maxMiss) {
    return {
      preferred: avail[0],
      missing: false,
      seeded: true,
      expired: true,
      missStreak: 0,
      maxMissStreak: maxMiss,
      expiredPreferred: pref
    };
  }

  return {
    preferred: pref,
    missing: true,
    seeded: false,
    expired: false,
    missStreak: streak,
    maxMissStreak: maxMiss,
    expiredPreferred: ""
  };
}

/**
 * Structured hint for settings UI after a probe.
 * @param {{missing?:boolean, expired?:boolean, missStreak?:number, maxMissStreak?:number, expiredPreferred?:string, preferred?:string}} opts
 * @returns {{kind:"ok"|"missing"|"expired", remaining:number, missStreak:number, maxMissStreak:number, expiredPreferred:string, preferred:string}}
 */
function describePreferredMissingState(opts = {}) {
  const maxMiss = normalizeMaxMissStreak(opts.maxMissStreak);
  const streak = normalizeMissStreak(opts.missStreak);
  const preferred = String(opts.preferred || "").trim();
  const expiredPreferred = String(opts.expiredPreferred || "").trim();
  if (opts.expired) {
    return {
      kind: "expired",
      remaining: 0,
      missStreak: 0,
      maxMissStreak: maxMiss,
      expiredPreferred,
      preferred
    };
  }
  if (opts.missing) {
    return {
      kind: "missing",
      remaining: Math.max(0, maxMiss - streak),
      missStreak: streak,
      maxMissStreak: maxMiss,
      expiredPreferred: "",
      preferred
    };
  }
  return {
    kind: "ok",
    remaining: 0,
    missStreak: 0,
    maxMissStreak: maxMiss,
    expiredPreferred: "",
    preferred
  };
}

/**
 * One-line summary for agent prompts / settings.
 * Surfaces preferred-missing when the stored choice is temporarily absent.
 * @param {{
 *   ollamaPreferred?:string, ollamaReady?:boolean, ollamaModels?:string[], ollamaCard?:string,
 *   lmPreferred?:string, lmReady?:boolean, lmModels?:string[], lmCard?:string,
 *   activeProvider?:string
 * }} opts
 */
function describeLocalModelSelection(opts = {}) {
  const o = resolvePreferredModel({
    preferred: opts.ollamaPreferred,
    cardDefault: opts.ollamaCard,
    available: opts.ollamaModels,
    fallback: "llama3.2",
    keepMissingPreferred: true
  });
  const l = resolvePreferredModel({
    preferred: opts.lmPreferred,
    cardDefault: opts.lmCard,
    available: opts.lmModels,
    fallback: "local-model",
    keepMissingPreferred: true
  });
  const oState = opts.ollamaReady ? "ready" : "offline";
  const lState = opts.lmReady ? "ready" : "offline";
  const active = String(opts.activeProvider || "").toLowerCase();
  const parts = [
    "ollama:" + (o.model || "?") + " (" + oState + ", source=" + o.source + ")",
    "lmstudio:" + (l.model || "?") + " (" + lState + ", source=" + l.source + ")"
  ];
  if (active === "ollama" || active === "lmstudio") {
    parts.push("activeProvider=" + active);
  }
  return parts.join(" · ");
}

module.exports = {
  PREFERRED_MISSING_MAX_STREAK,
  resolvePreferredModel,
  nextPreferredAfterCardSelect,
  nextPreferredAfterProbe,
  describePreferredMissingState,
  describeLocalModelSelection
};
