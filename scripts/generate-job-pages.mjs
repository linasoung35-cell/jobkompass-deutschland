import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { GoogleAuth } from "google-auth-library";
import { join } from "node:path";

const baseUrl = "https://jobkompass-deutschland.web.app";

// Use Firestore's HTTPS REST API rather than its gRPC transport. GitHub Actions
// provides short-lived Workload Identity Federation credentials; REST handles
// those credentials reliably in this build environment.
const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const authClient = await auth.getClient();
const firestoreResponse = await authClient.request({
  url: "https://firestore.googleapis.com/v1/projects/jobkompass-deutschland/databases/(default)/documents:runQuery",
  method: "POST",
  data: {
      structuredQuery: {
        from: [{ collectionId: "jobs" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "status" },
            op: "EQUAL",
            value: { stringValue: "published" }
          }
        }
      }
    }
  });
const firestoreRows = firestoreResponse.data;
const decodeFields = fields => Object.fromEntries(
  Object.entries(fields).map(([key, value]) => [key, decodeValue(value)])
);
const decodeValue = value => {
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return value.doubleValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("timestampValue" in value) {
    const date = new Date(value.timestampValue);
    return { toDate: () => date, toMillis: () => date.getTime() };
  }
  if ("mapValue" in value) return decodeFields(value.mapValue.fields || {});
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeValue);
  return null;
};
const docs = firestoreRows
  .filter(row => row.document)
  .map(row => {
    const parts = row.document.name.split("/");
    return { id: parts[parts.length - 1], data: () => decodeFields(row.document.fields || {}) };
  });
const jobsSnap = { docs, size: docs.length };
const outDir = join(process.cwd(), "stellenangebot");
await mkdir(outDir, { recursive: true });
const template = await readFile(join(process.cwd(), "stellenangebot.html"), "utf8");

const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const isoDate = value => {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null;
};
const dateLabel = value => new Intl.DateTimeFormat("de-DE", { dateStyle: "long" }).format(new Date(value + "T12:00:00Z"));
const employmentType = value => {
  const type = String(value || "").toLowerCase();
  if (/vollzeit|full.?time/.test(type)) return "FULL_TIME";
  if (/teilzeit|part.?time/.test(type)) return "PART_TIME";
  if (/befrist|temporary/.test(type)) return "TEMPORARY";
  if (/vertrag|freelance|contract/.test(type)) return "CONTRACTOR";
  if (/praktik|intern/.test(type)) return "INTERN";
  if (/minijob|geringfügig|per.?diem/.test(type)) return "OTHER";
  return "OTHER";
};
const orderedJobs = [...jobsSnap.docs].sort((a, b) => (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0));
const urls = [baseUrl + "/"];
const staticJobLinks = [];

for (const snap of orderedJobs) {
  const job = snap.data();
  const id = snap.id;
  const url = baseUrl + "/stellenangebot/" + encodeURIComponent(id);
  const title = job.title || "Stellenangebot";
  const employer = /lina online shop/i.test(String(job.company || "")) ? "JobKompass Deutschland" : String(job.company || "JobKompass Deutschland");
  const description = String(job.description || title);
  const summary = description.replace(/\s+/g, " ").trim().slice(0, 155);
  const seoTitleBase = title.length > 27 ? title.slice(0, 27).replace(/\s+\S*$/, "").trim() + "…" : title;
  const seoTitle = seoTitleBase + " · " + id.slice(-4);
  const datePosted = isoDate(job.createdAt);
  const meta = [employer, job.location, job.type, job.workMode].filter(Boolean).map(esc).join(" · ");
  const paragraphs = description.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  const content = "<h1>" + esc(title) + "</h1>" +
    (meta ? '<p class="job-meta">' + meta + "</p>" : "") +
    (job.salary ? '<p class="job-salary">' + esc(job.salary) + "</p>" : "") +
    (datePosted ? '<p class="job-date">Veröffentlicht am ' + esc(dateLabel(datePosted)) + "</p>" : "") +
    "<h2>Aufgaben und Stellenbeschreibung</h2>" +
    paragraphs.map(p => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join("\n");
  const structured = {
    "@context": "https://schema.org", "@type": "JobPosting",
    title, description, ...(datePosted ? { datePosted } : {}), url,
    employmentType: employmentType(job.type),
    hiringOrganization: { "@type": "Organization", name: employer },
    applicantLocationRequirements: { "@type": "Country", name: "Deutschland" }
  };
  if (/homeoffice|remote/i.test(job.workMode || "")) structured.jobLocationType = "TELECOMMUTE";
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, "<title>" + esc(seoTitle) + " – JobKompass Deutschland</title>");
  html = html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(summary) + '">');
  html = html.replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + url + '">');
  html = html.replace(/<meta property="og:type" content="article">/, '<meta property="og:type" content="article">\n  <meta property="og:title" content="' + esc(title) + '">\n  <meta property="og:description" content="' + esc(summary) + '">\n  <meta property="og:url" content="' + url + '">');
  html = html.replace(/<script type="application\/ld\+json" id="jobStructuredData">[\s\S]*?<\/script>/, '<script type="application/ld+json" id="jobStructuredData">' + JSON.stringify(structured).replace(/</g, "\\u003c") + "</script>");
  html = html.replace(/<div id="jobContent" aria-live="polite">[\s\S]*?<\/div>/, '<div id="jobContent" aria-live="polite">' + content + "</div>");
  await writeFile(join(outDir, id + ".html"), html, "utf8");
  urls.push(url);
  const link = "./stellenangebot/" + encodeURIComponent(id);
  staticJobLinks.push('<article class="job-card seo-job-link"><h3><a href="' + esc(link) + '">' + esc(title) + '</a></h3>' +
    (meta ? '<p class="job-meta">' + meta + "</p>" : "") +
    '<p><a class="text-button" href="' + esc(link) + '">Stellenangebot öffnen</a></p></article>');
}

for (const name of await readdir(outDir)) {
  if (/^[A-Za-z0-9_-]+\.html$/.test(name) && !jobsSnap.docs.some(doc => doc.id + ".html" === name)) await unlink(join(outDir, name));
}
const indexPath = join(process.cwd(), "index.html");
let indexHtml = await readFile(indexPath, "utf8");
const marker = /<!-- SEO_JOB_LINKS_START -->[\s\S]*?<!-- SEO_JOB_LINKS_END -->/;
if (!marker.test(indexHtml)) throw new Error("Static job-link markers are missing from index.html");
indexHtml = indexHtml.replace(marker, "<!-- SEO_JOB_LINKS_START -->\n        " + staticJobLinks.join("\n        ") + "\n        <!-- SEO_JOB_LINKS_END -->");
await writeFile(indexPath, indexHtml, "utf8");

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((url, i) => {
    const job = i ? orderedJobs[i - 1].data() : null;
    const lastmod = isoDate(job?.refreshedAt || job?.createdAt);
    return "  <url><loc>" + url + "</loc>" + (lastmod ? "<lastmod>" + lastmod + "</lastmod>" : "") + "<changefreq>weekly</changefreq><priority>" + (i ? "0.8" : "1.0") + "</priority></url>";
  }).join("\n") +
  "\n</urlset>\n";
if ((xml.match(/<loc>/g) || []).length !== jobsSnap.size + 1) throw new Error("Sitemap URL count does not match published jobs");
for (const snap of orderedJobs) {
  const page = await readFile(join(outDir, snap.id + ".html"), "utf8");
  const expectedCanonical = baseUrl + "/stellenangebot/" + encodeURIComponent(snap.id);
  if (!page.includes('rel="canonical" href="' + expectedCanonical + '"') || !page.includes('"@type":"JobPosting"')) {
    throw new Error("Generated job page is missing canonical or JobPosting data: " + snap.id);
  }
}
await writeFile(join(process.cwd(), "sitemap.xml"), xml, "utf8");
console.log("Generated " + jobsSnap.size + " static job pages, homepage links, and a validated sitemap.");
