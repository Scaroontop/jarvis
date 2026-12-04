// api/search.js — live web search for the console. No API keys.
// Tries Bing RSS (English-forced) then DuckDuckGo HTML; returns whichever answers first.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function strip(s){
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
async function timedFetch(url, ms, accept){
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, "Accept": accept || "text/html" }, signal: ac.signal, redirect: "follow" });
    return r.ok ? await r.text() : "";
  } catch (e) { return ""; }
  finally { clearTimeout(to); }
}
async function bing(q){
  const xml = await timedFetch("https://www.bing.com/search?q=" + encodeURIComponent(q) + "&format=rss&ensearch=1&mkt=en-US&setlang=en", 6000, "application/xml");
  if (!xml) return [];
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  const out = [];
  for (const it of items){
    const t = (it.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "";
    const l = (it.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || "";
    const d = (it.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || "";
    const url = strip(l);
    if (!/^https?:\/\//.test(url)) continue;
    out.push({ title: strip(t), url: url, snippet: strip(d).slice(0, 300) });
    if (out.length >= 6) break;
  }
  return out;
}
async function ddg(q){
  const html = await timedFetch("https://html.duckduckgo.com/html/?q=" + encodeURIComponent(q), 6000);
  if (!html) return [];
  const links = [...html.matchAll(/<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  const snips = [...html.matchAll(/<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g)];
  const out = [];
  links.forEach((m, i) => {
    let url = m[1];
    const uddg = url.match(/uddg=([^&]+)/);
    if (uddg) url = decodeURIComponent(uddg[1]);
    if (!/^https?:\/\//.test(url)) return;
    out.push({ title: strip(m[2]), url: url, snippet: strip((snips[i] || [])[1] || "").slice(0, 300) });
  });
  return out.slice(0, 6);
}
export default async function handler(req, res) {
  for (const k in CORS) res.setHeader(k, CORS[k]);
  if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
  const q = String((req.query && req.query.q) || "").slice(0, 300).trim();
  if (!q) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: { message: "q required" } }));
    return;
  }
  let results = await bing(q);
  let source = "bing";
  if (!results.length) { results = await ddg(q); source = "duckduckgo"; }
  res.statusCode = results.length ? 200 : 502;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify({ query: q, source: source, results: results }));
}
