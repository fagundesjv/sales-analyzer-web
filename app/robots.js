import {publicSite} from "../lib/landing-seo.mjs";

export const dynamic = "force-static";

export default function robots() {
  return {
    rules: {userAgent: "*", disallow: ["/api/", "/dashboard", "/equipe", "/criar-conta", "/portal/"]},
    sitemap: publicSite + "/sitemap.xml",
  };
}
