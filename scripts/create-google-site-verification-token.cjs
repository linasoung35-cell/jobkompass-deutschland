const fs = require("node:fs");
const { GoogleAuth } = require("google-auth-library");

const SITE = "https://jobkompass-deutschland.web.app/";

async function main() {
  const marker = "google-site-verification-token-name.txt";
  if (fs.existsSync(marker)) {
    const existing = fs.readFileSync(marker, "utf8").trim();
    if (existing && fs.existsSync(existing)) {
      console.log("A Site Verification token file already exists:", existing);
      return;
    }
  }

  const auth = new GoogleAuth({
    scopes: [
      "https://www.googleapis.com/auth/cloud-platform",
      "https://www.googleapis.com/auth/siteverification"
    ]
  });
  const client = await auth.getClient();
  const response = await client.request({
    url: "https://www.googleapis.com/siteVerification/v1/token",
    method: "POST",
    data: {
      site: { type: "SITE", identifier: SITE },
      verificationMethod: "FILE"
    }
  });

  const token = response.data?.token;
  if (response.data?.method !== "FILE" || typeof token !== "string" || !/^google[A-Za-z0-9]+\.html$/.test(token)) {
    throw new Error("Google returned an unexpected FILE verification token.");
  }

  fs.writeFileSync(token, `google-site-verification: ${token}\n`, { flag: "wx" });
  fs.writeFileSync(marker, token + "\n");
  console.log("Created Google Site Verification file:", token);
}
main().catch(error => {
  console.error("Could not create Google Site Verification token:", error.message);
  process.exit(1);
});
