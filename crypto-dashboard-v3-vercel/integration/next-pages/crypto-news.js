// Copy to pages/api/crypto-news.js (or src/pages/api/crypto-news.js).
import { latestNews } from "../../lib/crypto-news.mjs";
export default async function handler(req, res) {
  const url = new URL(req.url, "https://dashboard.invalid");
  const result = await latestNews(new Request(url, { method: req.method }));
  for (const [key, value] of result.headers) res.setHeader(key, value);
  res.status(result.status).send(await result.text());
}
