import { latestNews } from "../lib/crypto-news.mjs";
export function GET(request) { return latestNews(request); }
