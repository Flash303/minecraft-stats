import type { Route } from "./+types/sitemap";
import { fetchServers } from "@/core/lib/api";
import { APP_URL } from "@/core/lib/config";
import { RANKINGS, rankingPath } from "@/core/lib/rankings";
import { LANGUAGES, LANGUAGE_PARAM } from "@/core/lib/accept-language";

// hreflang alternates of a localized page: one URL per language (`?lang=xx`)
// plus x-default (language negotiated from cookie / Accept-Language).
// Server pages expose the same alternates in their <head>.
function alternates(path: string): string {
  const links = LANGUAGES.map(
    (lang) => `
    <xhtml:link rel="alternate" hreflang="${lang}" href="${APP_URL}${path}?${LANGUAGE_PARAM}=${lang}"/>`
  ).join("");
  return `${links}
    <xhtml:link rel="alternate" hreflang="x-default" href="${APP_URL}${path}"/>`;
}

// Every language variant is listed as its own <url> (Google requires each
// URL of an hreflang cluster to carry the full set of alternates).
function localizedEntries(path: string, changefreq: string, priority: string): string {
  const locs = [`${APP_URL}${path}`, ...LANGUAGES.map((lang) => `${APP_URL}${path}?${LANGUAGE_PARAM}=${lang}`)];
  return locs.map((loc) => `
  <url>
    <loc>${loc}</loc>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>${alternates(path)}
  </url>`).join("");
}

export async function loader({ request }: Route.LoaderArgs) {
  const forwardedFor = request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip");
  // If the API is unavailable, serve a minimal sitemap instead of a 500
  const servers = await fetchServers(undefined, false, forwardedFor).catch(() => []);
  
  // One <url> per server, not one per language: 21x the entries would make a
  // ~30 MB sitemap. The variants carry the full hreflang set in their <head>.
  const urls = servers.map(server => `
  <url>
    <loc>${APP_URL}/server/${server.id}</loc>
    <changefreq>hourly</changefreq>
    <priority>0.8</priority>${alternates(`/server/${server.id}`)}
  </url>`).join('');

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${localizedEntries("/", "hourly", "1.0")}${RANKINGS.map((ranking) => localizedEntries(rankingPath(ranking), "hourly", "0.9")).join("")}${localizedEntries("/compare", "daily", "0.9")}${localizedEntries("/mcp", "monthly", "0.6")}
  <url>
    <loc>${APP_URL}/terms</loc>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>${APP_URL}/privacy</loc>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>${APP_URL}/legal</loc>
    <changefreq>yearly</changefreq>
    <priority>0.3</priority>
  </url>
  ${urls}
</urlset>`;

  return new Response(sitemap, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
