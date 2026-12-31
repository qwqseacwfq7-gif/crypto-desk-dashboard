// Copy to app/api/crypto-news/route.js (or src/app/api/crypto-news/route.js).
import { latestNews } from "../../../lib/crypto-news.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request) { return latestNews(request); }
