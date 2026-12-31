// Read a bounded subset of RSS 2.0. No XML entity resolution or untrusted HTML rendering.
const SOURCES = [
  { name: "CoinDesk", kind: "bitcoin", url: "https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml", host: "coindesk.com" },
  { name: "The Block", kind: "bitcoin", url: "https://www.theblock.co/rss.xml", host: "theblock.co" },
  { name: "Cointelegraph", kind: "bitcoin", url: "https://cointelegraph.com/rss", host: "cointelegraph.com" },
  { name: "미 연준", kind: "macro", url: "https://www.federalreserve.gov/feeds/press_monetary.xml", host: "federalreserve.gov" }
];
const DAY = 86400000;
const MAX_BYTES = 2_000_000;
const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decode(text) {
  return text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity) => {
    const key = entity.toLowerCase();
    if (key[0] !== "#") return named[key] ?? match;
    const code = key[1] === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : "\uFFFD";
  });
}
function field(item, tag) {
  const value = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}\\s*>`, "i"))?.[1] ?? "";
  const cdata = value.trim().match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return decode(cdata ? cdata[1] : value).trim();
}
function safeArticle(raw, source) {
  try {
    const url = new URL(raw, source.url);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        ![source.host, `www.${source.host}`].includes(url.hostname) || url.pathname === "/") return null;
    url.hash = ""; url.search = "";
    return url.href;
  } catch { return null; }
}
export function parseFeed(xml, source, now = Date.now()) {
  if (!/<rss(?:\s|>)/i.test(xml) || !/<\/rss\s*>\s*$/i.test(xml) ||
      !/<channel(?:\s|>)/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("unsupported RSS");
  const results = [];
  for (const [,body] of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item\s*>/gi)) {
    const title = field(body, "title").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 280);
    const rawUrl = field(body, "link"), url = rawUrl ? safeArticle(rawUrl, source) : null;
    const date = Date.parse(field(body, "pubDate") || field(body, "dc:date"));
    if (!title || !url || !Number.isFinite(date) || date > now+600_000 || now-date > DAY*(source.kind === "macro" ? 14 : 7)) continue;
    if (source.kind === "bitcoin" && !/\b(?:bitcoin|btc)\b|비트코인/i.test(`${title} ${new URL(url).pathname}`)) continue;
    results.push({ title, url, publishedAt: new Date(date).toISOString(), source: source.name, kind: source.kind });
    if (results.length >= 40) break;
  }
  return results;
}
async function readBounded(response) {
  if (!response.ok || Number(response.headers.get("content-length")) > MAX_BYTES || !response.body) throw new Error("RSS unavailable");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let size = 0, xml = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { void reader.cancel().catch(() => {}); throw new Error("RSS too large"); }
      xml += decoder.decode(value, { stream: true });
    }
    return xml + decoder.decode();
  } finally { reader.releaseLock(); }
}
async function fetchSource(source, fetchFeed) {
  const signal = AbortSignal.timeout(5000);
  let url = new URL(source.url);
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetchFeed(url.href, {
      signal, redirect: "manual", cache: "no-store",
      headers: { "Accept": "application/rss+xml, application/xml;q=0.9, text/xml;q=0.8" }
    });
    if (![301,302,303,307,308].includes(response.status)) return response;
    const next = response.headers.get("location");
    if (response.body) void response.body.cancel().catch(() => {});
    if (!next) throw new Error("RSS redirect missing");
    url = new URL(next, url);
    if (url.protocol !== "https:" || url.username || url.password || url.port ||
        ![source.host, `www.${source.host}`].includes(url.hostname)) throw new Error("RSS redirect not allowed");
  }
  throw new Error("RSS redirects exceeded");
}
export async function latestNews(request, fetchFeed = globalThis.fetch, now = Date.now()) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (request.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers: { ...headers, Allow: "GET" } });
  // Do not treat user parameters as feed URLs or allow them to shard the CDN cache.
  if (new URL(request.url).search) return Response.json({ error: "Unexpected query" }, { status: 400, headers });
  const groups = await Promise.allSettled(SOURCES.map(async source => {
    const response = await fetchSource(source, fetchFeed);
    return parseFeed(await readBounded(response), source, now);
  }));
  const failedSources = SOURCES.filter((_,i) => groups[i].status === "rejected").map(s => s.name);
  if (failedSources.length === SOURCES.length) {
    return Response.json({ error: "All news sources unavailable" }, { status: 503, headers });
  }
  const sorted = groups.flatMap(g => g.status === "fulfilled" ? g.value : []).sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
  const seen = new Set();
  const unique = sorted.filter(item => {
    const title = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (seen.has(title) || seen.has(item.url)) return false;
    seen.add(title); seen.add(item.url); return true;
  });
  const items = [...unique.filter(row => row.kind === "bitcoin").slice(0, 12), ...unique.filter(row => row.kind === "macro").slice(0, 3)]
    .sort((a,b) => b.publishedAt.localeCompare(a.publishedAt));
  return Response.json({ items, checkedAt: new Date(now).toISOString(), failedSources }, {
    headers: { ...headers, "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": `public, s-maxage=${failedSources.length ? 30 : 120}` }
  });
}
