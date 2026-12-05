import {landingGuide} from "../../lib/landing-guide.mjs";

export const dynamic = "force-static";

export function GET() {
  return new Response(landingGuide(),{headers:{"Content-Type":"text/plain; charset=utf-8"}});
}
