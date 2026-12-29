import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Chats and the API sit behind sign-in, so crawlers would only find redirects and 401s there.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/chat", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
