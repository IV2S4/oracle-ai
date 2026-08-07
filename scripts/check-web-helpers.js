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
  MEDIA_MIN_IMAGE_BYTES,
  MEDIA_MIN_SAVE_BYTES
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

if (failed) {
  console.error("web-helpers check FAILED (" + failed + ")");
  process.exit(1);
}
console.log("web-helpers OK");
