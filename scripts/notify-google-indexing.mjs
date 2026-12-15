// Google Indexing API notification step for published JobPosting pages.
import { readFile } from "node:fs/promises";
import { GoogleAuth } from "google-auth-library";

const siteUrl = "https://jobkompass-deutschland.web.app";
const sitemap = await readFile(new URL("../sitemap.xml", import.meta.url), "utf8");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map(match => match[1].trim())
  .filter(url => url.startsWith(siteUrl + "/stellenangebot/"));

if (!urls.length) throw new Error("No job posting URLs found in sitemap.xml");

const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/indexing"] });
const client = await auth.getClient();
let succeeded = 0;
const failures = [];

for (const url of urls) {
  try {
    const response = await client.request({
      url: "https://indexing.googleapis.com/v3/urlNotifications:publish",
      method: "POST",
      data: { url, type: "URL_UPDATED" }
    });
    if (response.status < 200 || response.status >= 300) {
      throw new Error("Unexpected HTTP status " + response.status);
    }
    succeeded++;
    console.log("Google Indexing API accepted: " + url);
  } catch (error) {
    const detail = error?.response?.data
      ? JSON.stringify(error.response.data)
      : (error?.message || String(error));
    failures.push({ url, detail });
    console.error("Google Indexing API failed for " + url + ": " + detail);
  }
}

console.log("Indexing API notifications accepted: " + succeeded + "/" + urls.length);
if (failures.length) {
  throw new Error(
    failures.length + " notification(s) failed. Check that the Indexing API is enabled " +
    "and the workflow service account is an Owner of the JobKompass Search Console property."
  );
}
