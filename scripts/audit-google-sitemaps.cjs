const { GoogleAuth } = require("google-auth-library");

const targets = [
  "https://stellenradar-deutschland.pages.dev/",
  "https://lina-online-shop-stellenportal.pages.dev/",
  "https://jobradar-deutschland.pages.dev/",
  "https://homeworld-jobs.pages.dev/",
  "https://homeoffice-teilzeit.pages.dev/",
  "https://jobkompass-deutschland.web.app/"
];

async function main() {
  const auth = new GoogleAuth({
    scopes: [
      "https://www.googleapis.com/auth/webmasters.readonly",
      "https://www.googleapis.com/auth/cloud-platform"
    ]
  });
  const client = await auth.getClient();
  const request = async (url) => {
    const response = await client.request({ url, method: "GET" });
    return response.data || {};
  };

  console.log("READ-ONLY Google Search Console sitemap audit");
  console.log("Targets:", targets.length);
  const sitesData = await request("https://www.googleapis.com/webmasters/v3/sites");
  const sites = sitesData.siteEntry || [];
  console.log("Search Console properties accessible to this GitHub service account:", sites.length);

  for (const target of targets) {
    const property = sites.find(item =>
      String(item.siteUrl || "").replace(/\/+$/, "") === target.replace(/\/+$/, "")
    );
    console.log("\nPROPERTY:", target);
    if (!property) {
      console.log("ACCESS: NOT LISTED for this service account (no sitemap status can be read).");
      continue;
    }
    console.log("ACCESS:", property.permissionLevel || "listed");
    try {
      const endpoint = "https://www.googleapis.com/webmasters/v3/sites/" +
        encodeURIComponent(property.siteUrl) + "/sitemaps";
      const data = await request(endpoint);
      const sitemaps = data.sitemap || [];
      console.log("SITEMAP_COUNT:", sitemaps.length);
      const expectedPath = target + "sitemap.xml";
      const sitemap = sitemaps.find(item => item.path === expectedPath) ||
        sitemaps.find(item => String(item.path || "").endsWith("/sitemap.xml"));
      if (!sitemap) {
        console.log("SITEMAP_XML: NOT LISTED in Search Console.");
        for (const item of sitemaps) console.log("OTHER_SITEMAP:", JSON.stringify(item));
        continue;
      }
      console.log("SITEMAP_XML:", JSON.stringify({
        path: sitemap.path,
        lastSubmitted: sitemap.lastSubmitted || null,
        isPending: sitemap.isPending ?? null,
        isSitemapsIndex: sitemap.isSitemapsIndex ?? null,
        lastDownloaded: sitemap.lastDownloaded || null,
        warnings: sitemap.warnings ?? null,
        errors: sitemap.errors ?? null,
        contents: (sitemap.contents || []).map(content => ({
          type: content.type,
          submitted: content.submitted,
          indexed: content.indexed
        }))
      }));
    } catch (error) {
      console.log("SITEMAP_READ_ERROR:", error.response?.status || "", error.message);
    }
  }
}

main().catch(error => {
  console.error("AUDIT_FAILED:", error.response?.status || "", error.message);
  process.exit(1);
});
