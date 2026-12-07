const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const keyword = document.getElementById("keyword");
const place = document.getElementById("place");
const searchButton = document.getElementById("searchButton");
const emptyState = document.getElementById("emptyState");
const resultCount = document.getElementById("resultCount");
const jobList = document.getElementById("jobList");

// The public listing is intentionally empty until verified job records are connected.
const jobs = [];

function renderJobs() {
  const term = (keyword?.value || "").trim().toLocaleLowerCase("de");
  const location = (place?.value || "").trim().toLocaleLowerCase("de");
  const filtered = jobs.filter(job => {
    const text = [job.title, job.company, job.description, job.location, ...(job.tags || [])].join(" ").toLocaleLowerCase("de");
    return (!term || text.includes(term)) && (!location || (job.location || "").toLocaleLowerCase("de").includes(location));
  });
  resultCount.textContent = filtered.length === 1 ? "1 Stellenangebot" : filtered.length + " Stellenangebote";
  emptyState.hidden = filtered.length > 0;
  jobList.replaceChildren();
  for (const job of filtered) {
    const article = document.createElement("article");
    article.className = "job-card";
    const title = document.createElement("h3");
    title.textContent = job.title;
    const meta = document.createElement("p");
    meta.className = "job-meta";
    meta.textContent = [job.company, job.location, job.type].filter(Boolean).join(" · ");
    article.append(title, meta);
    jobList.append(article);
  }
}
searchButton?.addEventListener("click", renderJobs);
keyword?.addEventListener("keydown", event => { if (event.key === "Enter") renderJobs(); });
place?.addEventListener("keydown", event => { if (event.key === "Enter") renderJobs(); });
renderJobs();
