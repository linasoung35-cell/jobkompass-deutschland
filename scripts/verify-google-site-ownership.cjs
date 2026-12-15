const fs = require("node:fs");
const { GoogleAuth } = require("google-auth-library");

const SITE = "https://jobkompass-deutschland.web.app/";

async function main() {
  const marker = "google-site-verification-token-name.txt";
  if (!fs.existsSync(marker)) throw new Error("Verification token marker is missing.");
  const tokenFile = fs.readFileSync(marker, "utf8").trim();
  if (!/^google[A-Za-z0-9]+[.]html$/.test(tokenFile) || !fs.existsSync(tokenFile)) {
    throw new Error("Verification token file is missing or has an invalid name.");
  }

  const publicResponse = await fetch(new URL(tokenFile, SITE));
  if (!publicResponse.ok) throw new Error("Google verification file is not publicly reachable: HTTP " + publicResponse.status);
  const publicText = await publicResponse.text();
  if (!publicText.includes("google-site-verification: " + tokenFile)) {
    throw new Error("The publicly served verification file does not contain the expected token.");
  }

  const auth = new GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/siteverification"]
  });
  const client = await auth.getClient();
  const list = await client.request({
    url: "https://www.googleapis.com/siteVerification/v1/webResource",
    method: "GET"
  });
  const items = list.data?.items || [];
  const normalizedSite = SITE.endsWith("/") ? SITE : SITE + "/";
  const existing = items.find(item =>
    item.site?.type === "SITE" &&
    (item.site.identifier === SITE || item.site.identifier === normalizedSite)
  );
  if (existing) {
    console.log("Google already confirms service-account ownership:", existing.site.identifier);
    return;
  }

  const verified = await client.request({
    url: "https://www.googleapis.com/siteVerification/v1/webResource?verificationMethod=FILE",
    method: "POST",
    data: { site: { type: "SITE", identifier: SITE } }
  });
  console.log("Google confirmed service-account ownership:", verified.data?.site?.identifier || SITE);
}
main().catch(error => {
  console.error("Google site ownership verification failed:", error.message);
  process.exit(1);
});
