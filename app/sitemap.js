import {landingUrl} from "../lib/landing-seo.mjs";

export const dynamic = "force-static";

export default function sitemap() {
  return [{url: landingUrl}];
}
