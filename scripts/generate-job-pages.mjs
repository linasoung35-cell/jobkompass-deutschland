import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { mkdir, writeFile, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";

initializeApp({ credential: applicationDefault(), projectId: "jobkompass-deutschland" });
const db = getFirestore();
const baseUrl = "https://jobkompass-deutschland.web.app";
const jobsSnap = await db.collection("jobs").where("status", "==", "published").get();
const outDir = join(process.cwd(), "stellenangebot");
await mkdir(outDir, { recursive: true });

for (const name of await readdir(outDir)) {
  if (/^[A-Za-z0-9_-]+\.html$/.test(name)) await unlink(join(outDir, name));
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[ch]));
const isoDate = value => value?.toDate ? value.toDate().toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
const schemaText = value => JSON.stringify(value).replace(/</g, "\\u003c");

for (const snap of jobsSnap.docs) {
  const job = snap.data();
  const id = snap.id;
  const url = `${baseUrl}/stellenangebot/${encodeURIComponent(id)}`;
  const title = job.title || "Stellenangebot";
  const description = String(job.description || title);
  const shortDescription = description.replace(/\\s+/g, " ").trim().slice(0, 155);
  const paragraphs = description.split(/\\n{2,}/).map(p => p.trim()).filter(Boolean);
  const meta = [job.company, job.location, job.type, job.workMode].filter(Boolean).map(esc).join(" · ");
  const posted = isoDate(job.createdAt);
  const structured = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title,
    description,
    datePosted: posted,
    employmentType: job.type || "OTHER",
    hiringOrganization: { "@type": "Organization", name: job.company || "Nicht angegeben" },
    applicantLocationRequirements: { "@type": "Country", name: "Deutschland" },
    url
  };
  if (/homeoffice|remote/i.test(job.workMode || "")) structured.jobLocationType = "TELECOMMUTE";
  const html = `<!doctype html>
<html lang="de"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} – JobKompass Deutschland</title>
<meta name="description" content="${esc(shortDescription)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${esc(url)}">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../style.css?v=20261211-2">
<meta property="og:type" content="article"><meta property="og:site_name" content="JobKompass Deutschland">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(shortDescription)}"><meta property="og:url" content="${esc(url)}">
<script type="application/ld+json" id="jobStructuredData">${schemaText(structured)}</script>
</head><body>
<header class="site-header"><a class="brand" href="../" aria-label="JobKompass Deutschland Startseite"><span class="brand-mark" aria-hidden="true">JK</span><span>JobKompass <strong>Deutschland</strong></span></a><nav aria-label="Hauptnavigation"><a href="../#stellenangebote">Alle Stellenangebote</a></nav></header>
<main class="content-section" style="max-width:900px;margin:48px auto;padding:24px">
<p class="eyebrow">JOBKOMPASS DEUTSCHLAND</p><p><a href="../#stellenangebote">← Zurück zu allen Stellenangeboten</a></p>
<article id="jobContent"><h1>${esc(title)}</h1>
${meta ? `<p class="job-meta">${meta}</p>` : ""}
${job.salary ? `<p class="job-salary">${esc(job.salary)}</p>` : ""}
<p class="job-date">Veröffentlicht am ${esc(new Intl.DateTimeFormat("de-DE").format(new Date(posted + "T12:00:00Z")))}</p>
<h2>Aufgaben und Stellenbeschreibung</h2>
${(paragraphs.length ? paragraphs : [description]).map(p => `<p>${esc(p).replace(/\\n/g, "<br>")}</p>`).join("\\n")}
</article>
<section id="applySection" hidden style="margin-top:32px"><h2>Jetzt bewerben</h2><form id="applicationForm" class="submission-form">
<label for="applicantName">Ihr Name *</label><input id="applicantName" maxlength="160" required>
<label for="applicantEmail">Ihre E-Mail-Adresse *</label><input id="applicantEmail" type="email" maxlength="254" required>
<label for="applicantMessage">Ihre Nachricht / Bewerbung *</label><textarea id="applicantMessage" rows="6" maxlength="5000" required></textarea>
<label class="consent"><input id="applicantConsent" type="checkbox" required> Ich bin damit einverstanden, dass meine Angaben zur Bearbeitung der Bewerbung gespeichert und übermittelt werden.</label>
<button id="sendApplication" class="primary-button" type="submit">Bewerbung senden</button><p id="applicationStatus" class="notice" role="status" aria-live="polite"></p>
</form></section></main>
<footer class="site-footer"><a class="brand brand-footer" href="../"><span class="brand-mark">JK</span><span>JobKompass <strong>Deutschland</strong></span></a><p>© ${new Date().getFullYear()} JobKompass Deutschland</p></footer>
<script type="module" src="../stellenangebot.js?v=20261211-2"></script>
</body></html>`;
  await writeFile(join(outDir, `${id}.html`), html, "utf8");
}

const urls = [`${baseUrl}/`, ...jobsSnap.docs.map(s => `${baseUrl}/stellenangebot/${encodeURIComponent(s.id)}`)];
const xml = `<?xml version="1.0" encoding="UTF-8"?>\\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\\n${urls.map((url, i) => `  <url><loc>${url}</loc>${i ? "<changefreq>weekly</changefreq><priority>0.8</priority>" : "<changefreq>weekly</changefreq><priority>1.0</priority>"}</url>`).join("\\n")}\\n</urlset>\\n`;
await writeFile(join(process.cwd(), "sitemap.xml"), xml, "utf8");
console.log(`Generated ${jobsSnap.size} indexable job pages and sitemap URLs.`);
