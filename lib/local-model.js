/**
 * Pure local-model preference helpers (no Electron).
 * Preferred dropdown choice persists across Ollama/LM Studio model-card presets
 * and survives temporary gaps in the installed-model probe list.
 */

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

/**
 * Soften probe updates: keep preferred even when temporarily absent from the installed list.
 * Only seed when preference is empty. Never clobber a non-empty preference on a partial probe.
 * @param {{preferred?:string, available?:string[]}} opts
 * @returns {{preferred:string, missing:boolean, seeded:boolean}}
 */
function nextPreferredAfterProbe(opts = {}) {
  const pref = String(opts.preferred || "").trim();
  const avail = Array.isArray(opts.available)
    ? opts.available.map((x) => String(x || "").trim()).filter(Boolean)
    : [];

  if (!pref) {
    return { preferred: avail[0] || "", missing: false, seeded: !!avail[0] };
  }
  const missing = avail.length > 0 && avail.indexOf(pref) < 0;
  return { preferred: pref, missing, seeded: false };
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
  resolvePreferredModel,
  nextPreferredAfterCardSelect,
  nextPreferredAfterProbe,
  describeLocalModelSelection
};
