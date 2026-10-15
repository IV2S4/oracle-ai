#!/usr/bin/env node
/**
 * Unit smoke tests for lib/web-helpers.js (no Electron / no network).
 */
const assert = require("assert");
const {
  stripHtml,
  isHttpUrl,
  requireHttpUrl,
  isValidGithubRepo,
  requireGithubRepo,
  normalizeGithubSearchKind,
  unwrapDuckDuckGoUrl,
  parseDdgHtmlResults,
  parseDdgLiteResults,
  parseBingResults,
  summarizeWebFetchSuccess,
  summarizeWebFetchPlain,
  summarizeWebFetchError,
  classifyMediaContentType,
  mediaBytesTooSmall,
  summarizeMediaBinarySuccess,
  parseDataUrl,
  extensionForMime,
  sanitizeDownloadFilename,
  resolveMediaSaveSource,
  mapGithubSearchResults,
  mapNpmSearchResults,
  clampGithubListMax,
  mapGithubIssues,
  mapGithubPulls,
  clampWebTimeoutMs,
  makeWebTimeoutError,
  makeWebCanceledError,
  isWebTimeoutError,
  isWebCanceledError,
  classifyWebFetchFailure,
  createCancellableTimedFetchText,
  createCancellableTimedFetchJson,
  createCancellableTimedFetchBinary,
  createCancellableTimedFetchHttp,
  summarizeApiSearchFailure,
  summarizeMediaFetchFailure,
  normalizeHttpMethod,
  buildHttpRequestInit,
  headersToPlainObject,
  summarizeHttpRequestSuccess,
  summarizeHttpRequestFailure,
  runWebSearchCascade,
  MEDIA_MIN_IMAGE_BYTES,
  MEDIA_MIN_SAVE_BYTES,
  WEB_SEARCH_ENGINE_TIMEOUT_MS,
  WEB_FETCH_TIMEOUT_MS,
  WEB_API_TIMEOUT_MS,
  WEB_MEDIA_TIMEOUT_MS,
  WEB_MEDIA_TIMEOUT_MAX_MS,
  WEB_HTTP_TIMEOUT_MS,
  WEB_HTTP_TIMEOUT_MAX_MS,
  WEB_HTTP_TEXT_LIMIT
} = require("../lib/web-helpers.js");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    console.log("ok -", name);
  } catch (e) {
    failed += 1;
    console.error("FAIL -", name + ":", e && e.message ? e.message : e);
  }
}

check("stripHtml removes tags and entities", () => {
  assert.strictEqual(stripHtml("<b>Hi&nbsp;&amp; bye</b>"), "Hi & bye");
  assert.strictEqual(stripHtml("<script>evil()</script>ok"), "ok");
});

check("isHttpUrl / requireHttpUrl", () => {
  assert.strictEqual(isHttpUrl("https://example.com"), true);
  assert.strictEqual(isHttpUrl("ftp://x"), false);
  assert.strictEqual(requireHttpUrl("http://a"), "http://a");
  let threw = false;
  try {
    requireHttpUrl("javascript:alert(1)");
  } catch (e) {
    threw = e.message === "BAD_URL";
  }
  assert.strictEqual(threw, true);
});

check("github repo validation", () => {
  assert.strictEqual(isValidGithubRepo("owner/repo"), true);
  assert.strictEqual(isValidGithubRepo("../etc"), false);
  assert.strictEqual(requireGithubRepo("a/b"), "a/b");
  let threw = false;
  try {
    requireGithubRepo("not-a-repo");
  } catch (e) {
    threw = e.message === "BAD_REPO";
  }
  assert.strictEqual(threw, true);
});

check("normalizeGithubSearchKind", () => {
  assert.strictEqual(normalizeGithubSearchKind("code"), "code");
  assert.strictEqual(normalizeGithubSearchKind("CODE"), "code");
  assert.strictEqual(normalizeGithubSearchKind("repositories"), "repositories");
  assert.strictEqual(normalizeGithubSearchKind(""), "repositories");
});

check("unwrapDuckDuckGoUrl decodes uddg", () => {
  const wrapped =
    "/l/?kh=-1&uddg=" + encodeURIComponent("https://example.com/path?q=1");
  assert.strictEqual(unwrapDuckDuckGoUrl(wrapped), "https://example.com/path?q=1");
  assert.strictEqual(unwrapDuckDuckGoUrl("https://direct.test"), "https://direct.test");
});

check("parseDdgHtmlResults", () => {
  const html =
    '<a class="result__a" href="/l/?uddg=' +
    encodeURIComponent("https://a.example/x") +
    '">Alpha <b>Title</b></a>' +
    '<a class="result__a" href="https://b.example">Beta</a>';
  const r = parseDdgHtmlResults(html, { limit: 8 });
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].url, "https://a.example/x");
  assert.strictEqual(r[0].title, "Alpha Title");
  assert.strictEqual(r[1].title, "Beta");
});

check("parseDdgLiteResults requires http urls", () => {
  const html =
    '<a href="/relative" class="result-link">Skip</a>' +
    '<a href="https://ok.example" class="result-link">Keep</a>';
  const r = parseDdgLiteResults(html);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].url, "https://ok.example");
});

check("parseBingResults extracts snippet", () => {
  const html =
    '<li class="b_algo"><h2><a href="https://bing.example">Bing <em>Hit</em></a></h2>' +
    "<p>Snippet body here</p></li>";
  const r = parseBingResults(html);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].title, "Bing Hit");
  assert.match(r[0].snippet, /Snippet body/);
});

check("summarizeWebFetchSuccess strips + truncates", () => {
  const r = summarizeWebFetchSuccess({
    url: "https://x",
    status: 200,
    html: "<p>" + "z".repeat(50) + "</p>",
    limit: 20
  });
  assert.strictEqual(r.url, "https://x");
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.text.length, 20);
});

check("summarizeWebFetchPlain ok and http error", () => {
  const ok = summarizeWebFetchPlain({ status: 200, text: "hello" });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.text, "hello");
  const bad = summarizeWebFetchPlain({ status: 404, text: "missing" });
  assert.strictEqual(bad.ok, false);
  assert.strictEqual(bad.error, "HTTP_404");
});

check("summarizeWebFetchError", () => {
  const r = summarizeWebFetchError(new Error("boom"), "https://x");
  assert.strictEqual(r.url, "https://x");
  assert.strictEqual(r.error, "boom");
});

check("classifyMediaContentType", () => {
  assert.strictEqual(classifyMediaContentType("image/png").ok, true);
  assert.strictEqual(classifyMediaContentType("image/png").mime, "image/png");
  assert.strictEqual(classifyMediaContentType("application/octet-stream").ok, true);
  const low = classifyMediaContentType("text/html", "low balance please upgrade");
  assert.strictEqual(low.ok, false);
  assert.strictEqual(low.error, "LOW_BALANCE");
  const notImg = classifyMediaContentType("text/html", "hello");
  assert.strictEqual(notImg.ok, false);
  assert.match(notImg.error, /^NOT_IMAGE:/);
});

check("mediaBytesTooSmall", () => {
  assert.strictEqual(mediaBytesTooSmall(10, MEDIA_MIN_IMAGE_BYTES), true);
  assert.strictEqual(mediaBytesTooSmall(MEDIA_MIN_IMAGE_BYTES, MEDIA_MIN_IMAGE_BYTES), false);
  assert.strictEqual(mediaBytesTooSmall(MEDIA_MIN_SAVE_BYTES - 1, MEDIA_MIN_SAVE_BYTES), true);
});

check("summarizeMediaBinarySuccess", () => {
  const r = summarizeMediaBinarySuccess({ mime: "image/jpeg; charset=binary", base64: "abc", bytes: 3 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.dataUrl, "data:image/jpeg;base64,abc");
  assert.strictEqual(r.bytes, 3);
});

check("parseDataUrl", () => {
  const p = parseDataUrl("data:image/webp;base64,qqq");
  assert.strictEqual(p.mime, "image/webp");
  assert.strictEqual(p.base64, "qqq");
  assert.strictEqual(parseDataUrl("data:broken"), null);
  assert.strictEqual(parseDataUrl("https://x"), null);
});

check("extensionForMime + sanitizeDownloadFilename", () => {
  assert.strictEqual(extensionForMime("image/jpeg"), "jpg");
  assert.strictEqual(extensionForMime("video/webm"), "webm");
  assert.strictEqual(extensionForMime("video/ogg"), "mp4");
  assert.strictEqual(sanitizeDownloadFilename('bad<>:"/name', "png"), "bad_____name.png");
  assert.strictEqual(sanitizeDownloadFilename("shot.png", "jpg"), "shot.png");
});

check("resolveMediaSaveSource", () => {
  assert.strictEqual(resolveMediaSaveSource({}).kind, "empty");
  assert.strictEqual(resolveMediaSaveSource({ dataUrl: "data:broken" }).kind, "bad_data");
  const d = resolveMediaSaveSource({ dataUrl: "data:image/png;base64,aa", filename: "x.png" });
  assert.strictEqual(d.kind, "data");
  assert.strictEqual(d.mime, "image/png");
  const h = resolveMediaSaveSource({ url: "https://cdn.example/a.png" });
  assert.strictEqual(h.kind, "http");
  assert.strictEqual(h.url, "https://cdn.example/a.png");
});

check("mapGithubSearchResults repositories + code", () => {
  const repos = mapGithubSearchResults(
    {
      items: [
        {
          full_name: "o/r",
          html_url: "https://github.com/o/r",
          stargazers_count: 9,
          description: "d",
          language: "JS",
          updated_at: "t",
          license: { spdx_id: "MIT" }
        }
      ]
    },
    "repositories",
    "q"
  );
  assert.strictEqual(repos.results[0].name, "o/r");
  assert.strictEqual(repos.results[0].stars, 9);
  const code = mapGithubSearchResults(
    {
      items: [
        {
          name: "f.js",
          path: "src/f.js",
          repository: { full_name: "o/r" },
          html_url: "https://github.com/o/r/blob/main/src/f.js",
          text_matches: [{ fragment: "hello" }]
        }
      ]
    },
    "code",
    "q"
  );
  assert.strictEqual(code.kind, "code");
  assert.strictEqual(code.results[0].repo, "o/r");
  assert.strictEqual(code.results[0].snippet, "hello");
});

check("mapNpmSearchResults", () => {
  const r = mapNpmSearchResults(
    {
      objects: [
        {
          package: {
            name: "left-pad",
            version: "1.0.0",
            description: "pad",
            links: { npm: "https://www.npmjs.com/package/left-pad" }
          },
          score: { final: 0.9 }
        }
      ]
    },
    "pad"
  );
  assert.strictEqual(r.results[0].name, "left-pad");
  assert.strictEqual(r.results[0].score, 0.9);
});

check("clampGithubListMax", () => {
  assert.strictEqual(clampGithubListMax(undefined, 10, 30), 10);
  assert.strictEqual(clampGithubListMax(100, 10, 30), 30);
  assert.strictEqual(clampGithubListMax(5, 10, 30), 5);
});

check("mapGithubIssues filters PRs", () => {
  const r = mapGithubIssues([
    { number: 1, title: "bug", state: "open", html_url: "u", user: { login: "a" }, labels: [{ name: "x" }], body: "b" },
    { number: 2, title: "pr", pull_request: {}, html_url: "u2" }
  ]);
  assert.strictEqual(r.issues.length, 1);
  assert.strictEqual(r.issues[0].number, 1);
  assert.strictEqual(r.issues[0].labels, "x");
});

check("mapGithubPulls", () => {
  const r = mapGithubPulls([
    {
      number: 3,
      title: "feat",
      state: "open",
      html_url: "u",
      user: { login: "b" },
      head: { ref: "feat" },
      base: { ref: "main" },
      body: "x"
    }
  ]);
  assert.strictEqual(r.pulls[0].head, "feat");
  assert.strictEqual(r.pulls[0].base, "main");
});

check("clampWebTimeoutMs + classify cancel/timeout", () => {
  assert.strictEqual(clampWebTimeoutMs(0, 8000, 30000), 8000);
  assert.strictEqual(clampWebTimeoutMs(99999, 8000, 30000), 30000);
  assert.strictEqual(clampWebTimeoutMs(1200, WEB_SEARCH_ENGINE_TIMEOUT_MS, 30000), 1200);
  assert.ok(WEB_FETCH_TIMEOUT_MS >= 1000);
  assert.ok(WEB_API_TIMEOUT_MS >= 1000);
  assert.ok(WEB_MEDIA_TIMEOUT_MS >= WEB_FETCH_TIMEOUT_MS);
  assert.ok(WEB_MEDIA_TIMEOUT_MAX_MS >= WEB_MEDIA_TIMEOUT_MS);
  assert.ok(WEB_HTTP_TIMEOUT_MS >= WEB_API_TIMEOUT_MS);
  assert.ok(WEB_HTTP_TIMEOUT_MAX_MS >= WEB_HTTP_TIMEOUT_MS);
  assert.ok(WEB_HTTP_TEXT_LIMIT >= 1000);
  const to = makeWebTimeoutError();
  const ca = makeWebCanceledError();
  assert.strictEqual(isWebTimeoutError(to), true);
  assert.strictEqual(isWebCanceledError(ca), true);
  assert.strictEqual(classifyWebFetchFailure(to).code, "TIMEOUT");
  assert.strictEqual(classifyWebFetchFailure(ca).canceled, true);
  const shaped = summarizeWebFetchError(to, "https://x");
  assert.strictEqual(shaped.timedOut, true);
  assert.strictEqual(shaped.code, "TIMEOUT");
  const apiFail = summarizeApiSearchFailure(ca, { query: "react", kind: "repositories" });
  assert.strictEqual(apiFail.canceled, true);
  assert.strictEqual(apiFail.code, "CANCELED");
  assert.strictEqual(apiFail.kind, "repositories");
  assert.strictEqual(apiFail.query, "react");
  assert.deepStrictEqual(apiFail.results, []);
  const npmFail = summarizeApiSearchFailure(to, { query: "lodash" });
  assert.strictEqual(npmFail.timedOut, true);
  assert.strictEqual(npmFail.query, "lodash");
  assert.strictEqual(npmFail.kind, undefined);
});

(async () => {
  await checkAsync("createCancellableTimedFetchText timeout", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      },
      cancelAll() {
        for (const c of Array.from(this.active)) {
          try { c.abort(); } catch (_) {}
        }
        this.active.clear();
        return { ok: true, aborted: 0 };
      }
    };
    const fetchText = createCancellableTimedFetchText({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          const t = setTimeout(() => reject(new Error("should-have-timed-out")), 5000);
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              clearTimeout(t);
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 30,
      maxTimeoutMs: 1000
    });
    let err = null;
    try {
      await fetchText("https://example.invalid", {}, 40);
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "TIMEOUT");
    assert.strictEqual(isWebTimeoutError(err), true);
  });

  await checkAsync("createCancellableTimedFetchText cancel via registry", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      },
      cancelAll() {
        let n = 0;
        for (const c of Array.from(this.active)) {
          try { c.abort(); n += 1; } catch (_) {}
        }
        this.active.clear();
        return { ok: true, aborted: n };
      }
    };
    const fetchText = createCancellableTimedFetchText({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 5000,
      maxTimeoutMs: 10000
    });
    const pending = fetchText("https://example.invalid", {});
    setTimeout(() => registry.cancelAll(), 20);
    let err = null;
    try {
      await pending;
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "CANCELED");
    assert.strictEqual(isWebCanceledError(err), true);
  });

  await checkAsync("createCancellableTimedFetchJson timeout + success", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      }
    };
    const fetchJson = createCancellableTimedFetchJson({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          const t = setTimeout(() => reject(new Error("should-have-timed-out")), 5000);
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              clearTimeout(t);
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 30,
      maxTimeoutMs: 1000
    });
    let err = null;
    try {
      await fetchJson("https://api.github.com/search", {}, 40);
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "TIMEOUT");

    const okFetch = createCancellableTimedFetchJson({
      registry,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ total_count: 1, items: [{ full_name: "a/b" }] })
      }),
      defaultTimeoutMs: 2000,
      maxTimeoutMs: 5000
    });
    const ok = await okFetch("https://api.github.com/search");
    assert.strictEqual(ok.ok, true);
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.data.total_count, 1);
  });

  await checkAsync("createCancellableTimedFetchJson cancel via registry", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      },
      cancelAll() {
        let n = 0;
        for (const c of Array.from(this.active)) {
          try { c.abort(); n += 1; } catch (_) {}
        }
        this.active.clear();
        return { ok: true, aborted: n };
      }
    };
    const fetchJson = createCancellableTimedFetchJson({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 5000,
      maxTimeoutMs: 10000
    });
    const pending = fetchJson("https://registry.npmjs.org/-/v1/search");
    setTimeout(() => registry.cancelAll(), 20);
    let err = null;
    try {
      await pending;
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "CANCELED");
    assert.strictEqual(isWebCanceledError(err), true);
  });

  await checkAsync("createCancellableTimedFetchBinary timeout + success", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      }
    };
    const fetchBin = createCancellableTimedFetchBinary({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          const t = setTimeout(() => reject(new Error("should-have-timed-out")), 5000);
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              clearTimeout(t);
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 30,
      maxTimeoutMs: 1000
    });
    let err = null;
    try {
      await fetchBin("https://cdn.example/a.png", {}, 40);
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "TIMEOUT");

    const okFetch = createCancellableTimedFetchBinary({
      registry,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => "image/png" },
        arrayBuffer: async () => Uint8Array.from([1, 2, 3, 4]).buffer
      }),
      defaultTimeoutMs: 2000,
      maxTimeoutMs: 5000
    });
    const ok = await okFetch("https://cdn.example/a.png");
    assert.strictEqual(ok.ok, true);
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.contentType, "image/png");
    assert.strictEqual(ok.buffer.length, 4);
    assert.strictEqual(ok.buffer[0], 1);
  });

  check("normalizeHttpMethod / buildHttpRequestInit / summarizeHttpRequest*", () => {
    assert.strictEqual(normalizeHttpMethod("post"), "POST");
    assert.strictEqual(normalizeHttpMethod(""), "GET");
    assert.strictEqual(normalizeHttpMethod(null), "GET");
    const getInit = buildHttpRequestInit({ method: "get" }, { userAgent: "ORACLE-Test/1" });
    assert.strictEqual(getInit.method, "GET");
    assert.strictEqual(getInit.redirect, "follow");
    assert.strictEqual(getInit.headers["user-agent"], "ORACLE-Test/1");
    assert.strictEqual(getInit.body, undefined);
    const postInit = buildHttpRequestInit({ method: "POST", body: { a: 1 }, headers: { Accept: "application/json" } });
    assert.strictEqual(postInit.method, "POST");
    assert.strictEqual(postInit.body, JSON.stringify({ a: 1 }));
    assert.strictEqual(postInit.headers["content-type"], "application/json");
    assert.strictEqual(postInit.headers.Accept, "application/json");
    const plain = headersToPlainObject({ "content-type": "text/plain", "x-a": "1" });
    assert.strictEqual(plain["content-type"], "text/plain");
    const shaped = summarizeHttpRequestSuccess({
      ok: false,
      status: 404,
      headers: { get: () => null, entries: () => [["content-type", "text/html"]] },
      text: "x".repeat(WEB_HTTP_TEXT_LIMIT + 20)
    });
    assert.strictEqual(shaped.ok, false);
    assert.strictEqual(shaped.status, 404);
    assert.strictEqual(shaped.headers["content-type"], "text/html");
    assert.strictEqual(shaped.text.length, WEB_HTTP_TEXT_LIMIT);
    const fail = summarizeHttpRequestFailure(makeWebCanceledError());
    assert.strictEqual(fail.ok, false);
    assert.strictEqual(fail.canceled, true);
    assert.strictEqual(fail.code, "CANCELED");
    const to = summarizeHttpRequestFailure(makeWebTimeoutError());
    assert.strictEqual(to.timedOut, true);
    assert.strictEqual(to.code, "TIMEOUT");
  });

  await checkAsync("createCancellableTimedFetchHttp timeout + success", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      }
    };
    const fetchHttp = createCancellableTimedFetchHttp({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          const t = setTimeout(() => reject(new Error("should-have-timed-out")), 5000);
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              clearTimeout(t);
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 30,
      maxTimeoutMs: 1000
    });
    let err = null;
    try {
      await fetchHttp("https://api.example/slow", { method: "GET" }, 40);
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "TIMEOUT");

    const okFetch = createCancellableTimedFetchHttp({
      registry,
      fetchImpl: async (_url, opts) => {
        assert.strictEqual(opts.method, "POST");
        assert.strictEqual(opts.body, "{\"q\":1}");
        return {
          ok: true,
          status: 201,
          headers: { entries: () => [["content-type", "application/json"]] },
          text: async () => "{\"ok\":true}"
        };
      },
      defaultTimeoutMs: 2000,
      maxTimeoutMs: 5000
    });
    const init = buildHttpRequestInit({ method: "POST", body: { q: 1 } }, { userAgent: "t" });
    const ok = await okFetch("https://api.example/items", init);
    assert.strictEqual(ok.ok, true);
    assert.strictEqual(ok.status, 201);
    assert.strictEqual(ok.text, "{\"ok\":true}");
    const success = summarizeHttpRequestSuccess(ok);
    assert.strictEqual(success.headers["content-type"], "application/json");
  });

  await checkAsync("createCancellableTimedFetchHttp cancel via registry", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      },
      cancelAll() {
        let n = 0;
        for (const c of Array.from(this.active)) {
          try { c.abort(); n += 1; } catch (_) {}
        }
        this.active.clear();
        return { ok: true, aborted: n };
      }
    };
    const fetchHttp = createCancellableTimedFetchHttp({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 5000,
      maxTimeoutMs: 10000
    });
    const pending = fetchHttp("https://api.example/long", { method: "GET" });
    setTimeout(() => registry.cancelAll(), 20);
    let err = null;
    try {
      await pending;
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "CANCELED");
    assert.strictEqual(isWebCanceledError(err), true);
    const shaped = summarizeHttpRequestFailure(err);
    assert.strictEqual(shaped.ok, false);
    assert.strictEqual(shaped.canceled, true);
    assert.strictEqual(shaped.code, "CANCELED");
  });

  await checkAsync("createCancellableTimedFetchBinary cancel via registry", async () => {
    const registry = {
      active: new Set(),
      track() {
        const ctrl = new AbortController();
        this.active.add(ctrl);
        return ctrl;
      },
      release(ctrl) {
        this.active.delete(ctrl);
      },
      cancelAll() {
        let n = 0;
        for (const c of Array.from(this.active)) {
          try { c.abort(); n += 1; } catch (_) {}
        }
        this.active.clear();
        return { ok: true, aborted: n };
      }
    };
    const fetchBin = createCancellableTimedFetchBinary({
      registry,
      fetchImpl: (_url, opts) =>
        new Promise((_resolve, reject) => {
          if (opts && opts.signal) {
            opts.signal.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          }
        }),
      defaultTimeoutMs: 5000,
      maxTimeoutMs: 10000
    });
    const pending = fetchBin("https://cdn.example/big.bin");
    setTimeout(() => registry.cancelAll(), 20);
    let err = null;
    try {
      await pending;
    } catch (e) {
      err = e;
    }
    assert.ok(err);
    assert.strictEqual(err.code, "CANCELED");
    assert.strictEqual(isWebCanceledError(err), true);
    const shaped = summarizeMediaFetchFailure(err);
    assert.strictEqual(shaped.ok, false);
    assert.strictEqual(shaped.canceled, true);
    assert.strictEqual(shaped.code, "CANCELED");
  });

  await checkAsync("runWebSearchCascade continues after timeout, stops on cancel", async () => {
    const empty = await runWebSearchCascade([], "q");
    assert.deepStrictEqual(empty.results, []);
    assert.ok(/sin resultados/i.test(empty.error || ""));

    let calls = 0;
    const timed = await runWebSearchCascade(
      [
        {
          name: "slow",
          run: async () => {
            calls += 1;
            throw makeWebTimeoutError();
          }
        },
        {
          name: "ok",
          run: async () => {
            calls += 1;
            return [{ title: "A", url: "https://a", snippet: "" }];
          }
        }
      ],
      "hello"
    );
    assert.strictEqual(timed.engine, "ok");
    assert.strictEqual(timed.results.length, 1);
    assert.strictEqual(calls, 2);

    calls = 0;
    const canceled = await runWebSearchCascade(
      [
        {
          name: "stop",
          run: async () => {
            calls += 1;
            throw makeWebCanceledError();
          }
        },
        {
          name: "never",
          run: async () => {
            calls += 1;
            return [{ title: "B", url: "https://b", snippet: "" }];
          }
        }
      ],
      "bye"
    );
    assert.strictEqual(canceled.canceled, true);
    assert.strictEqual(canceled.code, "CANCELED");
    assert.strictEqual(canceled.results.length, 0);
    assert.strictEqual(calls, 1);
  });

  if (failed) {
    console.error("web-helpers check FAILED (" + failed + ")");
    process.exit(1);
  }
  console.log("web-helpers OK");
})().catch((e) => {
  console.error("web-helpers check FAILED:", e && e.message ? e.message : e);
  process.exit(1);
});
