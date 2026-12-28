// One-time re-notification after server-side SEO and canonical updates.
// A specific commit message can trigger a single sitemap resubmission and target URL notification.
// Authentication is keyless: GitHub Actions uses Workload Identity Federation, not service-account keys.
const fs = require("node:fs");
const crypto = require("node:crypto");
const { GoogleAuth } = require("google-auth-library");

const PROJECT = "jobkompass-deutschland";
const BASE = "https://jobkompass-deutschland.web.app";
const STATE_PATH = "indexing-state.json";
const SITEMAP_PATH = "sitemap.xml";
const SITE = `${BASE}/`;

function field(doc, key) {
  const value = doc.fields?.[key];
  if (!value) return undefined;
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.integerValue !== undefined) return value.integerValue;
  if (value.timestampValue !== undefined) return value.timestampValue;
  if (value.booleanValue !== undefined) return value.booleanValue;
  return undefined;
}
function fingerprint(job) {
  const relevant = ["title","company","location","type","workMode","salary","description","applyUrl","status"];
  return crypto.createHash("sha256").update(JSON.stringify(Object.fromEntries(relevant.map(k => [k, job[k] ?? ""])))).digest("hex");
}
function xmlEscape(value) {
  return String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
}
async function main() {
  const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/indexing", "https://www.googleapis.com/auth/siteverification", "https://www.googleapis.com/auth/webmasters"] });
  const client = await auth.getClient();
  const identity = await auth.getCredentials();
  console.log("Authenticated Google service account:", identity.client_email || "(email not exposed by ADC)");
  async function googleFetch(url, options = {}) {
    const response = await client.request({
      url,
      method: options.method || "GET",
      data: options.body,
      headers: options.headers || {}
    });
    return response.data || {};
  }

  const tokenMarker = "google-site-verification-token-name.txt";
  if (fs.existsSync(tokenMarker)) {
    const tokenFile = fs.readFileSync(tokenMarker, "utf8").trim();
    if (!/^google[A-Za-z0-9]+\.html$/.test(tokenFile) || !fs.existsSync(tokenFile)) {
      throw new Error("Google Site Verification token marker or file is missing.");
    }
    const expectedTokenContent = `google-site-verification: ${tokenFile}`;
    const tokenUrl = `${BASE}/${tokenFile}`;
    let tokenPublished = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        const response = await fetch(tokenUrl, { cache: "no-store" });
        if (response.ok && (await response.text()).trim() === expectedTokenContent) {
          tokenPublished = true;
          break;
        }
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    if (!tokenPublished) throw new Error(`Google Site Verification file is not publicly available: ${tokenUrl}`);

    const resources = await googleFetch("https://www.googleapis.com/siteVerification/v1/webResource");
    const existing = (resources.items || []).find(resource =>
      resource.site?.type === "SITE" &&
      String(resource.site?.identifier || "").replace(/\/+$/, "") === BASE
    );
    const serviceAccount = identity.client_email;
    if (existing?.owners?.includes(serviceAccount)) {
      console.log("Google Search Console ownership already verified for:", serviceAccount);
    } else {
      const verified = await googleFetch("https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=FILE", {
        method: "POST",
        body: { site: { type: "SITE", identifier: SITE } }
      });
      if (!verified.owners?.includes(serviceAccount)) {
        throw new Error("Google Site Verification API did not return the indexing service account as a verified owner.");
      }
      console.log("Google Search Console ownership verified for:", serviceAccount);
    }
  } else {
    console.log("No Google Site Verification token marker found; skipping ownership verification.");
  }

  // Ensure the verified service account can actually see the Search Console
  // property. Site Verification ownership alone does not guarantee that the
  // property has been added to this account's Search Console site list.
  try {
    let siteList = await googleFetch("https://www.googleapis.com/webmasters/v3/sites");
    let siteEntry = (siteList.siteEntry || []).find(entry =>
      String(entry.siteUrl || "").replace(/\/+$/, "") === BASE
    );
    if (!siteEntry) {
      console.log("Verified property is not in this account's Search Console site list; adding:", SITE);
      await googleFetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}`, { method: "PUT" });
      siteList = await googleFetch("https://www.googleapis.com/webmasters/v3/sites");
      siteEntry = (siteList.siteEntry || []).find(entry =>
        String(entry.siteUrl || "").replace(/\/+$/, "") === BASE
      );
    }
    console.log("Search Console property access:", JSON.stringify(siteEntry || { siteUrl: SITE, status: "not visible to service account" }));
  } catch (error) {
    const status = error.response?.status || "unknown";
    const detail = error.response?.data?.error?.message || error.message;
    console.error(`Search Console property access check failed (HTTP ${status}): ${detail}`);
  }

  const jobs = [];
  let pageToken = "";
  do {
    const url = new URL(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/jobs`);
    url.searchParams.set("pageSize","1000");
    if (pageToken) url.searchParams.set("pageToken",pageToken);
    const page = await googleFetch(url.toString());
    for (const doc of page.documents || []) {
      const id = doc.name.split("/").pop();
      jobs.push({ id, title: field(doc,"title"), company: field(doc,"company"), location: field(doc,"location"), type: field(doc,"type"), workMode: field(doc,"workMode"), salary: field(doc,"salary"), description: field(doc,"description"), applyUrl: field(doc,"applyUrl"), status: field(doc,"status"), createdAt: field(doc,"createdAt"), refreshedAt: field(doc,"refreshedAt"), updatedAt: field(doc,"updatedAt") });
    }
    pageToken = page.nextPageToken || "";
  } while (pageToken);

  const previous = fs.existsSync(STATE_PATH) ? JSON.parse(fs.readFileSync(STATE_PATH,"utf8")) : {};
  const next = {};
  const published = jobs.filter(j => j.status === "published");
  const targetUrl = (process.env.TARGET_URL || "").trim();
  let targetId = "";
  if (targetUrl) {
    const match = targetUrl.match(/^https:\/\/jobkompass-deutschland\.web\.app\/stellenangebot\/([^/?#]+)\/?$/);
    if (!match) throw new Error("TARGET_URL must be an exact JobKompass listing URL.");
    targetId = decodeURIComponent(match[1]);
    if (!published.some(j => j.id === targetId)) {
      throw new Error("TARGET_URL does not match a currently published JobKompass listing.");
    }
    console.log("Targeted re-notification mode: only", targetUrl);
  }
  const urls = new Set(published.map(j => `${BASE}/stellenangebot/${encodeURIComponent(j.id)}`));
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${BASE}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
    ...published.map(j => {
      const lastmod = j.refreshedAt || j.createdAt;
      return `  <url><loc>${xmlEscape(`${BASE}/stellenangebot/${encodeURIComponent(j.id)}`)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0,10)}</lastmod>` : ""}<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
    }),
    '</urlset>',
    ''
  ].join("\n");
  fs.writeFileSync(SITEMAP_PATH, sitemap);

  // Read Google's actual Search Console sitemap processing state. If the sitemap
  // is missing from this verified property, submit it once through the API.
  const sitemapUrl = `${BASE}/sitemap.xml`;
  const sitemapApiUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/sitemaps/${encodeURIComponent(sitemapUrl)}`;
  try {
    let sitemapStatus;
    let submittedNow = false;
    try {
      sitemapStatus = await googleFetch(sitemapApiUrl);
    } catch (error) {
      if (error.response?.status !== 404) throw error;
      console.log("Search Console has no registered sitemap record; submitting:", sitemapUrl);
      await googleFetch(sitemapApiUrl, { method: "PUT" });
      submittedNow = true;
      sitemapStatus = await googleFetch(sitemapApiUrl);
      console.log("Search Console accepted sitemap submission.");
    }
    const lastSubmittedMs = sitemapStatus.lastSubmitted
      ? Date.parse(sitemapStatus.lastSubmitted)
      : 0;
    const sitemapStalled = sitemapStatus.isPending === true &&
      !sitemapStatus.lastDownloaded &&
      (!Number.isFinite(lastSubmittedMs) || lastSubmittedMs === 0 ||
        Date.now() - lastSubmittedMs >= 7 * 24 * 60 * 60 * 1000);

    if (!submittedNow && (process.env.FORCE_SITEMAP_SUBMIT === "true" || sitemapStalled)) {
      const reason = sitemapStalled
        ? "sitemap is still pending with no recorded download after at least 7 days"
        : "one-time force flag";
      console.log(`Resubmitting Search Console sitemap (${reason}):`, sitemapUrl);
      await googleFetch(sitemapApiUrl, { method: "PUT" });
      sitemapStatus = await googleFetch(sitemapApiUrl);
      console.log("Search Console accepted the refreshed sitemap submission.");
    }
    console.log("Search Console sitemap processing report:", JSON.stringify({
      path: sitemapStatus.path,
      isPending: sitemapStatus.isPending,
      lastSubmitted: sitemapStatus.lastSubmitted,
      lastDownloaded: sitemapStatus.lastDownloaded,
      warnings: sitemapStatus.warnings,
      errors: sitemapStatus.errors,
      contents: sitemapStatus.contents
    }));
  } catch (error) {
    const status = error.response?.status || "unknown";
    const detail = error.response?.data?.error?.message || error.message;
    console.error(`Search Console sitemap API check failed (HTTP ${status}): ${detail}`);
    process.exitCode = 1;
  }

  // Read Google's URL Inspection result for the primary listing so we can
  // distinguish "notification accepted" from "crawled" and "indexed".
  const inspectedUrl = `${BASE}/stellenangebot/1LGNTRyUmpp4NF4aENEg`;
  try {
    const inspection = await googleFetch("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
      method: "POST",
      body: { inspectionUrl: inspectedUrl, siteUrl: SITE, languageCode: "de-DE" }
    });
    const result = inspection.inspectionResult || {};
    const index = result.indexStatusResult || {};
    console.log("Google URL Inspection:", JSON.stringify({
      inspectedUrl,
      verdict: index.verdict,
      coverageState: index.coverageState,
      robotsTxtState: index.robotsTxtState,
      indexingState: index.indexingState,
      pageFetchState: index.pageFetchState,
      lastCrawlTime: index.lastCrawlTime,
      googleCanonical: index.googleCanonical,
      userCanonical: index.userCanonical,
      referringUrls: index.referringUrls,
      sitemap: index.sitemap
    }));
  } catch (error) {
    const status = error.response?.status || "unknown";
    const detail = error.response?.data?.error?.message || error.message;
    console.error(`Google URL Inspection failed (HTTP ${status}): ${detail}`);
    process.exitCode = 1;
  }

  let updated = 0, deleted = 0, unchanged = 0, failed = 0;
  const retryIntervalMs = 24 * 60 * 60 * 1000;
  const now = Date.now();
  for (const job of published) {
    const url = `${BASE}/stellenangebot/${encodeURIComponent(job.id)}`;
    const hash = fingerprint(job);
    if (targetId && job.id !== targetId) {
      next[job.id] = previous[job.id] || { hash, url, active: true };
      unchanged++;
      continue;
    }
    const oldState = previous[job.id];
    const lastNotifiedAt = oldState?.lastNotifiedAt ? Date.parse(oldState.lastNotifiedAt) : 0;
    const retryDue = !Number.isFinite(lastNotifiedAt) || !lastNotifiedAt || now - lastNotifiedAt >= retryIntervalMs;
    const unchangedContent = oldState?.active && oldState.hash === hash;
    if (!targetId && process.env.FORCE_RENOTIFY !== "true" && unchangedContent && !retryDue) {
      next[job.id] = oldState;
      unchanged++;
      continue;
    }
    try {
      await googleFetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, type: "URL_UPDATED" })
      });
      next[job.id] = { hash, url, active: true, lastNotifiedAt: new Date().toISOString() };
      updated++;
      console.log(`Google notified: URL_UPDATED ${url}`);
    } catch (error) {
      console.error(`Google notification failed for ${url}: ${error.message}`);
      console.log("::warning::Google Indexing API notification failed. The URL will be retried during the next scheduled run.");
      failed++;
      if (previous[job.id]) next[job.id] = previous[job.id];
    }
  }
  for (const [id, old] of Object.entries(previous)) {
    if (old.active && !urls.has(old.url)) {
      await googleFetch("https://indexing.googleapis.com/v3/urlNotifications:publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: old.url, type: "URL_DELETED" })
      });
      next[id] = { ...old, active: false };
      deleted++;
      console.log(`Google notified: URL_DELETED ${old.url}`);
    } else if (!next[id] && !old.active) {
      next[id] = old;
    }
  }
  fs.writeFileSync(STATE_PATH, JSON.stringify(next,null,2) + "\n");
  console.log(`Done. Published: ${published.length}; notified updated: ${updated}; notified deleted: ${deleted}; unchanged: ${unchanged}; failed: ${failed}.`);
  if (failed > 0) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exit(1); });
