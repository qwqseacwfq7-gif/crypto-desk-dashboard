import { test } from "node:test";
import assert from "node:assert/strict";
import { latestNews } from "../lib/crypto-news.mjs";

const now = Date.parse("2026-12-31T00:00:00Z");
const fmt = timestamp => new Date(timestamp).toUTCString();
const req = () => new Request("https://dashboard.test/api/crypto-news");
const item = (url,title,time=now-30000) =>
  `<item><title>${title}</title><link>${url}</link><pubDate>${fmt(time)}</pubDate></item>`;
const rss = content => new Response(`<rss version="2.0"><channel>${content}</channel></rss>`);

test("latest BTC and Fed items; source failure, dedup and freshness", async () => {
  const res = await latestNews(req(), async raw => {
    const host = new URL(raw).hostname;
    if (host.includes("coindesk")) return rss(
      item("https://www.coindesk.com/markets/bitcoin?utm_source=rss","<![CDATA[Bitcoin &amp; ETF flows]]>",now-5000) +
      item("https://www.coindesk.com/markets/ethereum","Ethereum only") +
      item("https://www.coindesk.com/markets/btc-old","BTC from last month",now-86400000*10) +
      item("https://example.com/btc","Bitcoin invalid source"));
    if (host.includes("theblock")) return rss(item("https://www.theblock.co/news/bitcoin","Bitcoin &amp; ETF flows"));
    if (host.includes("cointelegraph")) return new Response(null, {status: 503});
    return rss(item("https://www.federalreserve.gov/newsevents/pressreleases/monetary.htm","Minutes"));
  }, now);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("vercel-cdn-cache-control"), /s-maxage=30/);
  const data = await res.json();
  assert.deepEqual(data.failedSources, ["Cointelegraph"]);
  assert.deepEqual(data.items.map(x=>[x.title,x.kind]), [["Bitcoin & ETF flows","bitcoin"],["Minutes","macro"]]);
  assert.equal(data.items[0].url, "https://www.coindesk.com/markets/bitcoin");
});

test("missing feeds return retryable 503; user-supplied queries rejected", async () => {
  const res = await latestNews(req(), async () => new Response("<html>Access denied</html>"), now);
  assert.equal(res.status, 503);
  const bad = await latestNews(new Request(req().url+"?source=untrusted"), () => assert.fail("no fetch"), now);
  assert.equal(bad.status, 400);
});

test("same-source redirects work; outside redirects are not followed", async () => {
  const res = await latestNews(req(), async raw => {
    const url = new URL(raw);
    assert.notEqual(url.hostname, "other.test");
    if(url.hostname.includes("coindesk") && url.pathname !== "/moved.xml")
      return new Response(null, {status: 301, headers: { location: "/moved.xml" }});
    if(url.hostname.includes("coindesk")) return rss(item("https://coindesk.com/story/btc","BTC market"));
    if(url.hostname.includes("theblock")) return new Response(null, {status: 302, headers: {location: "https://other.test/"}});
    return rss("");
  }, now);
  const data = await res.json();
  assert.equal(data.items.length, 1);
  assert.deepEqual(data.failedSources, ["The Block"]);
});
